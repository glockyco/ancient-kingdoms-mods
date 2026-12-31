using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using AncientKingdomsMods.Shared;
using AncientKingdomsMods.Shared.Updates;
using MelonLoader;
using MelonLoader.Utils;

namespace PocketCompendium.Core.Updates;

/// <summary>What the Updates page's status line says.</summary>
internal enum UpdateStatus
{
    /// <summary>"Don't check for updates", or no answer yet: no line.</summary>
    None,
    Checking,
    UpToDate,
    Out,
    Downloaded,
    CheckFailed,
    InstallFailed,
}

/// <summary>Which card the start screen shows.</summary>
internal enum UpdateCard
{
    None,
    Out,
    Downloaded,
    InstallFailed,
    Updated,
}

/// <summary>
/// Pocket Compendium's side of updates: the player's answer, the check, the click on Install and what
/// the start screen and the Updates page show. The updater plugin, when it ran in this start, has
/// already checked and maybe installed, and leaves its report for this service. Results of background
/// work reach the game's thread through <see cref="Update"/>.
/// </summary>
internal sealed class UpdateService
{
    private const string PluginResource = "PocketCompendium.Updater.Plugin";
    private const string CodeResource = "PocketCompendium.Updater.Code";

    private readonly ConcurrentQueue<Action> _results = new();
    private readonly UpdateFiles _files;
    private readonly UpdateSettings _settings;
    private readonly string _publicKey;
    private readonly ModVersion? _ranBefore;
    private UpdateReport _report;
    private object _seenReport;
    private ModList _list;
    private bool _busy;

    // Cancelled when the answer changes, so a check or download for the old answer stops and its
    // result is dropped instead of contacting the website, staging a file or showing a card.
    private CancellationTokenSource _work = new();
    private int _generation;

    public UpdateService(string version)
    {
        Current = this;
        Running = ModVersion.Parse(version);
        _files = new UpdateFiles(MelonEnvironment.UserDataDirectory, MelonEnvironment.ModsDirectory, MelonEnvironment.PluginsDirectory, MelonEnvironment.MelonLoaderDirectory);
        _publicKey = ListSignature.EmbeddedKey(typeof(UpdateService).Assembly);
        _settings = UpdateSettings.Load(_files.Settings);
        RemoveOldNotice();

        _ranBefore = _settings.LastVersion;
        if (_ranBefore != null && Running > _ranBefore.Value) Card = UpdateCard.Updated;
        if (_settings.LastVersion != Running)
        {
            _settings.LastVersion = Running;
            Save();
        }

        // A newer copy that MelonLoader passed over loads at the next start, and this start checks nothing.
        var waiting = Housekeep();
        if (waiting != null)
        {
            WriteUpdater();
            // The updater's report is applied first, so Update doesn't replace this card with it.
            var report = UpdateHandoff.Read();
            if (report != null) ApplyReport(report);
            Status = UpdateStatus.Downloaded;
            Version = waiting;
            Card = UpdateCard.Downloaded;
            return;
        }
        if (_settings.Answer != null) Begin(atStart: true);
    }

    public static UpdateService Current { get; private set; }

    public ModVersion Running { get; }

    /// <summary>Null until the player answers the first-start question.</summary>
    public UpdateAnswer? Answer => _settings.Answer;

    public UpdateStatus Status { get; private set; }

    /// <summary>The version the status or card is about.</summary>
    public ModVersion? Version { get; private set; }

    public UpdateCard Card { get; private set; }

    /// <summary>Counts changes, so a page can tell that it shows something old.</summary>
    public int Revision { get; private set; }

    /// <summary>Whether a click on Install is running, so the button makes way for a line that says so.</summary>
    public bool Installing => _busy;

    /// <summary>Whether the last click on Install lost the connection, so the button can try again.</summary>
    public bool DownloadFailed { get; private set; }

    /// <summary>The player's answer from the first-start question or the Updates page.</summary>
    public void Choose(UpdateAnswer answer)
    {
        if (_settings.Answer == answer) return;
        _work.Cancel();
        _work = new CancellationTokenSource();
        _generation++;
        UpdateHandoff.StopWork();
        _settings.Answer = answer;
        Save();
        // With the other answers, only a click on Install after the change may leave a file for the next start.
        bool discarded = answer != UpdateAnswer.Install && DiscardDownload();
        if (Card == UpdateCard.Out || discarded && Card != UpdateCard.Updated) Card = UpdateCard.None;
        Status = UpdateStatus.None;
        Changed();
        Begin(atStart: false);
    }

    public void DismissCard()
    {
        Card = UpdateCard.None;
        Changed();
    }

    /// <summary>What changed, for the card or, with no line limit, the Updates page.</summary>
    public IReadOnlyList<string> Changes(int maxLines)
    {
        var releases = _list?.Find(ModList.PocketCompendiumId)?.Releases;
        if (releases == null) return Array.Empty<string>();
        return Card == UpdateCard.Updated && Status != UpdateStatus.Out && _ranBefore != null
            ? ChangeLines.Between(releases, _ranBefore.Value, Running, maxLines)
            : Version != null ? ChangeLines.Between(releases, Running, Version.Value, maxLines) : Array.Empty<string>();
    }

    /// <summary>The click on Install: download the offered version for the next start.</summary>
    public void Install()
    {
        var offered = _list?.Find(ModList.PocketCompendiumId);
        if (_busy || offered == null || offered.Version <= Running) return;
        var answer = _settings.Answer;
        _busy = true;
        Changed();
        Run(async token =>
        {
            try
            {
                using var client = new UpdateClient(answer, UpdateSite.Address, _publicKey);
                await Staging.DownloadAsync(client, offered, _files, token).ConfigureAwait(false);
                WriteUpdater();
                Log.Msg($"Downloaded Pocket Compendium {offered.Version}. It loads the next time the game starts.");
                return () => Show(UpdateStatus.Downloaded, offered.Version, UpdateCard.Downloaded);
            }
            catch (UpdateException e) when (e.InnerException != null)
            {
                // The download failed, so the offer stays. FetchFileAsync keeps the connection's error.
                Log.Warning("Could not download the new Pocket Compendium: " + e.Message);
                return () => Show(UpdateStatus.Out, offered.Version, UpdateCard.Out, downloadFailed: true);
            }
            catch (UpdateException e)
            {
                // A file that differs from the signed list is never offered as a download.
                Log.Warning("Could not download the new Pocket Compendium: " + e.Message);
                return () => Show(UpdateStatus.CheckFailed, null, UpdateCard.None);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                Log.Warning("Could not keep the new Pocket Compendium: " + e.Message);
                return () => Show(UpdateStatus.InstallFailed, offered.Version, UpdateCard.InstallFailed);
            }
        }, () =>
        {
            _busy = false;
            Changed();
        });
    }

    /// <summary>Applies results of background work, and the updater's later reports, on the game's thread.</summary>
    public void Update()
    {
        while (_results.TryDequeue(out var apply)) apply();

        // A download that outlasted the wait finishes while the game runs and reports again.
        // Runs on every frame, so a report is read only when the updater published another one.
        var published = UpdateHandoff.Published;
        if (ReferenceEquals(published, _seenReport)) return;
        _seenReport = published;
        var report = UpdateHandoff.Read();
        if (report != null && (!ReferenceEquals(report.List, _report?.List) || report.Outcome != _report?.Outcome))
            ApplyReport(report);
    }

    private void Begin(bool atStart)
    {
        if (!_settings.Answer.AllowsContact()) return;
        if (_settings.Answer == UpdateAnswer.Install) WriteUpdater();

        // The updater's report carries the list when it checked this start, and a failed check stays
        // failed until the next start. When it only moved a file a click on Install had staged, the
        // list for the status and the card's lines is still to come.
        var report = UpdateHandoff.Read();
        if (report != null) ApplyReport(report);
        if (atStart && NotInstalled(report)) return;
        // The updater's download still runs, and Update applies its next report. A second download would
        // write the same file.
        if (report?.Outcome == UpdateOutcome.Downloading) return;
        if (report != null && (report.List != null || report.Outcome == UpdateOutcome.CheckFailed)) return;

        Status = UpdateStatus.Checking;
        Changed();
        var answer = _settings.Answer.Value;
        Run(async token =>
        {
            try
            {
                using var client = new UpdateClient(answer, UpdateSite.Address, _publicKey);
                var verified = await client.FetchListAsync(token).ConfigureAwait(false);
                var listed = verified.List.Find(ModList.PocketCompendiumId);
                if (listed == null || listed.Version <= Running)
                    return () => Listed(verified.List, UpdateStatus.UpToDate, null, UpdateCard.None);
                if (answer == UpdateAnswer.Tell)
                    return () => Listed(verified.List, UpdateStatus.Out, listed.Version, UpdateCard.Out);

                // Installing, but the updater didn't run this start: the version loads at the next one.
                try
                {
                    await Staging.DownloadAsync(client, listed, _files, token).ConfigureAwait(false);
                }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException)
                {
                    Log.Warning("Could not keep the new Pocket Compendium: " + e.Message);
                    return () => Listed(verified.List, UpdateStatus.InstallFailed, listed.Version, UpdateCard.InstallFailed);
                }
                Log.Msg($"Downloaded Pocket Compendium {listed.Version}. It loads the next time the game starts.");
                return () => Listed(verified.List, UpdateStatus.Downloaded, listed.Version, UpdateCard.None);
            }
            catch (UpdateException e)
            {
                Log.Msg("Could not check for a new Pocket Compendium: " + e.Message);
                return () => Show(UpdateStatus.CheckFailed, null, UpdateCard.None);
            }
        }, null);
    }

    // MelonLoader loads one copy of Pocket Compendium, the first by name, and passes over the others.
    // Older copies go now, while nothing holds them. A newer one is returned, for the updater to put
    // in place before mods load at the next start. A copy without a readable version stays for it too.
    private ModVersion? Housekeep()
    {
        ModVersion? newer = null;
        IReadOnlyList<string> copies;
        try { copies = _files.Copies(); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }

        foreach (var copy in copies)
        {
            if (!ModVersion.TryParse(MelonInfoReader.TryVersion(copy), out var version)) continue;
            if (version > Running)
            {
                if (newer == null || version > newer.Value) newer = version;
                continue;
            }
            if (version == Running) continue;
            try
            {
                File.Delete(copy);
                Log.Msg($"Removed an older copy of Pocket Compendium, {Path.GetFileName(copy)}.");
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                Log.Warning($"Could not remove the older copy {Path.GetFileName(copy)}: {e.Message}");
            }
        }

        if (newer != null) Log.Warning($"Pocket Compendium {newer} is in the Mods folder, but MelonLoader loaded {Running}. It loads at the next start.");
        return newer;
    }

    // The updater settles the Mods folder before mods load, so a download still waiting when this start
    // begins was not installed, unless it finished after that wait. The card then says so, instead of
    // promising the next start.
    private bool NotInstalled(UpdateReport report)
    {
        if (!Staging.HasStaged(_files) || report?.Outcome is UpdateOutcome.Downloading or UpdateOutcome.Downloaded or UpdateOutcome.InstallFailed)
            return false;
        var staged = StagedVersion();
        if (staged == null || staged.Value <= Running)
        {
            // The player installed this version or a newer one some other way.
            try { Staging.Discard(_files); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
            return false;
        }

        Log.Warning($"Pocket Compendium {staged} was downloaded at an earlier start, but the updater did not install it.");
        Show(UpdateStatus.InstallFailed, staged, UpdateCard.InstallFailed);
        return true;
    }

    // Returns whether a download waited and is gone.
    private bool DiscardDownload()
    {
        if (!Staging.HasStaged(_files)) return false;
        try
        {
            Staging.Discard(_files);
            Log.Msg("The answer about updates changed, so the waiting download was thrown away.");
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            Log.Warning("Could not throw away the waiting download: " + e.Message);
            return false;
        }
    }

    private ModVersion? StagedVersion() =>
        ModVersion.TryParse(MelonInfoReader.TryVersion(_files.Staged), out var version) ? version : null;

    private void ApplyReport(UpdateReport report)
    {
        _report = report;
        if (report.List != null)
        {
            try { _list = ModList.Parse(report.List); }
            catch (FormatException) { _list = null; }
        }
        ModVersion? version = ModVersion.TryParse(report.Version, out var parsed) ? parsed : null;
        var listed = _list?.Find(ModList.PocketCompendiumId);
        switch (report.Outcome)
        {
            case UpdateOutcome.UpToDate:
            case UpdateOutcome.Installed:
                Show(UpdateStatus.UpToDate, null, Card == UpdateCard.Updated ? UpdateCard.Updated : UpdateCard.None);
                break;
            case UpdateOutcome.Downloading:
                Show(UpdateStatus.Checking, version, Card);
                break;
            case UpdateOutcome.Downloaded:
                Show(UpdateStatus.Downloaded, version ?? listed?.Version, Card);
                break;
            case UpdateOutcome.CheckFailed:
                Show(UpdateStatus.CheckFailed, null, Card);
                break;
            case UpdateOutcome.InstallFailed:
                // An install the player counts on that didn't happen gets its card, with the website as the way out.
                Show(UpdateStatus.InstallFailed, version ?? StagedVersion() ?? listed?.Version, UpdateCard.InstallFailed);
                break;
        }
    }

    private void Listed(ModList list, UpdateStatus status, ModVersion? version, UpdateCard card)
    {
        _list = list;
        Show(status, version, Card == UpdateCard.Updated && card == UpdateCard.None ? UpdateCard.Updated : card);
    }

    private void Show(UpdateStatus status, ModVersion? version, UpdateCard card, bool downloadFailed = false)
    {
        // A result for an answer the player has since changed to "Don't check" stays unseen.
        if (!_settings.Answer.AllowsContact()) return;
        Status = status;
        Version = version;
        Card = card;
        DownloadFailed = downloadFailed;
        Changed();
    }

    private void Changed() => Revision++;

    private void Run(Func<CancellationToken, Task<Action>> work, Action always) => _ = RunAsync(work, always, _generation, _work.Token);

    // A result from before the answer changed is dropped. The click's busy flag clears either way.
    private async Task RunAsync(Func<CancellationToken, Task<Action>> work, Action always, int generation, CancellationToken token)
    {
        await Task.Yield();
        Action apply;
        try
        {
            apply = await work(token).ConfigureAwait(false);
        }
        catch (OperationCanceledException) when (token.IsCancellationRequested)
        {
            apply = null;
        }
        catch (Exception e)
        {
            Log.Warning("The update check failed: " + e.Message);
            apply = CheckFailed;
        }
        if (always != null) _results.Enqueue(always);
        if (apply != null) _results.Enqueue(() => { if (generation == _generation) apply(); });
    }

    private void CheckFailed() => Show(UpdateStatus.CheckFailed, null, UpdateCard.None);

    /// <summary>
    /// Writes the updater plugin when it is missing, and the update code when this version's copy is newer
    /// than both installed copies, the one written earlier and the one the MelonLoader zip carries. The
    /// plugin's file is locked while the game runs it, so an existing one stays.
    /// </summary>
    private void WriteUpdater()
    {
        try
        {
            if (!File.Exists(_files.Plugin)) UpdateFiles.WriteAtomically(_files.Plugin, Resource(PluginResource));
            byte[] code = Resource(CodeResource);
            if (UpdateCodeCopies.IsNewer(UpdateCodeCopies.VersionOf(code), _files.UpdateCode, _files.LoaderUpdateCode))
                UpdateFiles.WriteAtomically(_files.UpdateCode, code);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            Log.Warning("Could not write the updater: " + e.Message);
        }
    }

    private static byte[] Resource(string name)
    {
        using var stream = typeof(UpdateService).Assembly.GetManifestResourceStream(name)
            ?? throw new InvalidOperationException("Pocket Compendium carries no " + name + ".");
        using var memory = new MemoryStream();
        stream.CopyTo(memory);
        return memory.ToArray();
    }

    private void Save()
    {
        try { _settings.Save(_files.Settings); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            Log.Warning("Could not save the update settings: " + e.Message);
        }
    }

    // 1.0.2 and older kept the checksum they had announced in chat in this category. The chat line is gone.
    private static void RemoveOldNotice()
    {
        string file = Path.Combine(MelonEnvironment.UserDataDirectory, "MelonPreferences.cfg");
        try
        {
            if (!File.Exists(file) || !File.ReadAllText(file).Contains("AnnouncedChecksum")) return;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return;
        }
        // RemoveCategoryFromFile only reaches files other than the default one, while DeleteEntry edits
        // the default file's document.
        MelonPreferences.CreateCategory("PocketCompendium_Updates", null, is_hidden: true, should_save: false).DeleteEntry("AnnouncedChecksum");
        MelonPreferences.Save();
    }
}
