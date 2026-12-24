using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using AncientKingdomsMods.Shared;
using AncientKingdomsMods.Shared.LoaderStartup;
using AncientKingdomsMods.Shared.Updates;
using MelonLoader;
using MelonLoader.Utils;

namespace PocketCompendium.UpdateCore;

/// <summary>
/// The update code the Pocket Compendium Updater plugin loads. <see cref="Start"/> runs as plugins
/// initialize, before MelonLoader generates assemblies: it settles the Mods folder, which installs a
/// download an earlier start left, and with "Install updates for me" starts the check. A newer loader build
/// comes first: the start waits for its download and installs it, so a fixed Cpp2IL applies before this
/// start generates. Then <see cref="StartupGuard"/> decides whether this start loads mods.
/// <see cref="BeforeMods"/> runs just before MelonLoader loads mods, waits for the rest of the check and
/// settles again, so the game loads a new Pocket Compendium in this start. Both waits share one limit,
/// and MelonLoader loads no mod until they return. A start without mods never calls <see cref="BeforeMods"/>.
/// </summary>
public static class Startup
{
    private static readonly TimeSpan MaxWait = TimeSpan.FromSeconds(10);

    private static MelonLogger.Instance _log;
    private static UpdateFiles _files;
    private static UpdateAnswer? _answer;

    // Pocket Compendium cancels it when the player changes the answer while the check still runs.
    private static readonly CancellationTokenSource _work = new();
    private static Task<Checked> _check;
    private static readonly TaskCompletionSource _loaderChecked = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private static DateTime _waitEnds;
    private static bool _updated;
    private static string _failure;

    public static void Start()
    {
        _log = new MelonLogger.Instance("Pocket Compendium Updater");
        _files = new UpdateFiles(MelonEnvironment.UserDataDirectory, MelonEnvironment.ModsDirectory, MelonEnvironment.PluginsDirectory, MelonEnvironment.MelonLoaderDirectory);
        _waitEnds = DateTime.UtcNow + MaxWait;
        _answer = UpdateSettings.Load(_files.Settings).Answer;
        Settle();
        RemoveOldLoaderFiles();
        // A player who deleted Pocket Compendium and left this plugin wants nothing checked or installed.
        bool installs = _failure == null && _files.Copies().Count > 0 && _answer == UpdateAnswer.Install;
        bool restartNeeded = false;
        if (installs)
        {
            UpdateHandoff.ShareWork(_work);
            _check = Task.Run(Check);
            // A download still running may be writing the file an install would read, so it waits.
            if (_loaderChecked.Task.Wait(Remaining()))
                restartNeeded = InstallLoader();
            else
                _log.Msg("The update check is still running. A new MelonLoader it finds installs at the next start.");
        }
        StartupGuard.Run(_files, _answer, restartNeeded, _log);
    }

    public static void BeforeMods()
    {
        if (_files == null) return;
        if (_check != null && !Finished(_check))
        {
            _log.Msg($"The download is still running after {MaxWait.TotalSeconds:0} seconds. It finishes while the game runs and installs at the next start.");
            UpdateHandoff.Publish(UpdateOutcome.Downloading);
            // Pocket Compendium checks by itself for a changed answer, so a stopped check reports nothing.
            _check.ContinueWith(task => { if (!_work.IsCancellationRequested) Publish(task.Result, late: true); }, TaskScheduler.Default);
            return;
        }

        if (_failure == null) Settle();
        Publish(_check?.Result, late: false);
    }

    private static TimeSpan Remaining()
    {
        var left = _waitEnds - DateTime.UtcNow;
        return left > TimeSpan.Zero ? left : TimeSpan.Zero;
    }

    // The report always goes out, so Pocket Compendium can tell that the updater ran in this start.
    private static void Publish(Checked check, bool late)
    {
        var list = check?.List;
        if (_failure != null)
            UpdateHandoff.Publish(UpdateOutcome.InstallFailed, list, check?.Version, _failure);
        else if (late && check?.Outcome == UpdateOutcome.Downloaded)
            UpdateHandoff.Publish(UpdateOutcome.Downloaded, list, check.Version);
        else if (_updated)
            UpdateHandoff.Publish(UpdateOutcome.Installed, list, Installed()?.ToString());
        else if (check != null && check.Outcome != UpdateOutcome.Downloaded)
            UpdateHandoff.Publish(check.Outcome, list, check.Version, check.Reason);
        else
            UpdateHandoff.Publish(UpdateOutcome.UpToDate, list);
    }

    private static void Settle()
    {
        try
        {
            var settled = Staging.Settle(_files, _answer, VersionOf);
            if (settled.Discarded != null) _log.Warning("Threw away the waiting download: " + settled.Discarded + ".");
            if (settled.Updated)
            {
                _updated = true;
                string from = settled.Replaced?.ToString() ?? "a copy without a readable version";
                _log.Msg($"Installed Pocket Compendium {settled.Installed} in place of {from}.");
            }
            foreach (var removed in settled.Removed)
                _log.Msg($"Removed the extra copy {removed} from the Mods folder.");
            foreach (var leftover in settled.Leftovers)
                _log.Warning($"Could not remove the extra copy {leftover} from the Mods folder.");
        }
        catch (UpdateException e)
        {
            _failure = e.Message;
            _log.Warning("Could not install the new Pocket Compendium: " + e.Message);
        }
    }

    // A check that throws counts as finished, and its result says why.
    private static bool Finished(Task<Checked> check)
    {
        try { return check.Wait(Remaining()); }
        catch (AggregateException) { return true; }
    }

    /// <summary>
    /// Installs a verified loader build an earlier check left, when it is newer than the installed one.
    /// Returns whether it replaced files MelonLoader already loaded, so this start must run without mods.
    /// </summary>
    private static bool InstallLoader()
    {
        try
        {
            var staged = LoaderUpdate.StagedDownload(_files);
            if (staged is not { } download) return false;
            int installed = InstalledLoader();
            if (download.Build <= installed)
            {
                LoaderUpdate.DiscardDownload(_files);
                return false;
            }

            var changes = LoaderUpdate.Changes(download.Zip, _files.GameFolder);
            var result = LoaderUpdate.Install(download.Build, changes, _files, StartHelper);
            if (result.Error != null)
            {
                _log.Warning($"Could not install MelonLoader build {download.Build}: {result.Error}. The next start tries again.");
                return result.NeedsRestart;
            }
            LoaderUpdate.DiscardDownload(_files);
            _log.Msg($"Installed MelonLoader build {download.Build} in place of build {installed}: {result.Written.Count} files now, "
                + $"{result.Swapped.Count} from the next start, {result.Deferred.Count} once the game has closed.");
            return result.NeedsRestart;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or InvalidDataException)
        {
            _log.Warning("Could not install the downloaded MelonLoader: " + e.Message);
            return false;
        }
    }

    private static int InstalledLoader()
    {
        try { return LoaderBuild.Load(Path.Combine(_files.LoaderFolder, LoaderBuild.FileName)).Number; }
        catch (Exception e) when (e is FormatException or IOException or UnauthorizedAccessException) { return LoaderBuild.Undeclared.Number; }
    }

    // Detached, so it keeps running after the game closes, which it waits for.
    private static void StartHelper(string script)
    {
        using var helper = Process.Start(new ProcessStartInfo("cmd.exe", $"/c \"\"{script}\"\"") { UseShellExecute = false, CreateNoWindow = true });
    }

    private static void RemoveOldLoaderFiles()
    {
        try { LoaderUpdate.RemoveOld(_files); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            _log.Warning("Could not remove the files a MelonLoader update replaced: " + e.Message);
        }
    }

    // Runs beside the check for Pocket Compendium, whose small file must not wait for this large one on a
    // slow connection. Never throws, because nothing awaits it.
    private static async Task CheckLoader(ModList list)
    {
        try
        {
            var listed = list.Loader;
            if (listed == null || listed.Build <= InstalledLoader() || LoaderUpdate.StagedBuild(_files) == listed.Build) return;
            using var client = new UpdateClient(UpdateSite.Address, ListSignature.EmbeddedKey(typeof(Startup).Assembly));
            byte[] zip = await client.FetchLoaderAsync(listed, _work.Token).ConfigureAwait(false);
            _work.Token.ThrowIfCancellationRequested();
            LoaderUpdate.StageDownload(_files, listed.Build, zip, listed.Sha256);
            _log.Msg($"Downloaded MelonLoader build {listed.Build}.");
        }
        catch (OperationCanceledException) when (_work.IsCancellationRequested) { }
        catch (UpdateException e)
        {
            _log.Warning("Could not update MelonLoader: " + e.Message);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            _log.Warning("Could not keep the new MelonLoader: " + e.Message);
        }
        catch (Exception e)
        {
            _log.Warning("The MelonLoader check failed: " + e.Message);
        }
        finally
        {
            _loaderChecked.TrySetResult();
        }
    }

    // Never throws: every failure becomes the outcome the report carries. A stopped check has no outcome.
    private static async Task<Checked> Check()
    {
        VerifiedList list = null;
        ListedMod listed = null;
        try
        {
            using var client = new UpdateClient(UpdateSite.Address, ListSignature.EmbeddedKey(typeof(Startup).Assembly));
            try
            {
                list = await client.FetchListAsync(_work.Token).ConfigureAwait(false);
            }
            catch
            {
                _loaderChecked.TrySetResult();
                throw;
            }
            _ = CheckLoader(list.List);
            listed = list.List.Find(ModList.PocketCompendiumId);
            var installed = Installed();
            // A copy without a readable version is broken, and the listed version replaces it.
            if (listed == null || installed != null && listed.Version <= installed.Value)
                return new Checked(UpdateOutcome.UpToDate, list);

            await Staging.DownloadAsync(client, listed, _files, _work.Token).ConfigureAwait(false);
            _log.Msg($"Downloaded Pocket Compendium {listed.Version}.");
            return new Checked(UpdateOutcome.Downloaded, list, listed.Version.ToString());
        }
        catch (OperationCanceledException) when (_work.IsCancellationRequested)
        {
            _log.Msg("The answer about updates changed, so the update check stopped.");
            return null;
        }
        catch (UpdateException e)
        {
            _log.Warning("Could not update Pocket Compendium: " + e.Message);
            return new Checked(UpdateOutcome.CheckFailed, list, reason: e.Message);
        }
        catch (Exception e) when (e is System.IO.IOException or UnauthorizedAccessException)
        {
            _log.Warning("Could not keep the new Pocket Compendium: " + e.Message);
            return new Checked(UpdateOutcome.InstallFailed, list, listed?.Version.ToString(), e.Message);
        }
        catch (Exception e)
        {
            _log.Warning("The update check failed: " + e.Message);
            return new Checked(UpdateOutcome.CheckFailed, list, reason: e.Message);
        }
    }

    private static ModVersion? Installed() => VersionOf(_files.Installed);

    private static ModVersion? VersionOf(string path) =>
        System.IO.File.Exists(path) && ModVersion.TryParse(MelonInfoReader.TryVersion(path), out var version) ? version : null;

    private sealed class Checked
    {
        public Checked(UpdateOutcome outcome, VerifiedList list, string version = null, string reason = null)
        {
            Outcome = outcome;
            List = list;
            Version = version;
            Reason = reason;
        }

        public UpdateOutcome Outcome { get; }
        public VerifiedList List { get; }
        public string Version { get; }
        public string Reason { get; }
    }
}
