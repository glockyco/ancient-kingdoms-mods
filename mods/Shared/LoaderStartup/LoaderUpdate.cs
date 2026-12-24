#nullable enable
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Text.Json;
using AncientKingdomsMods.Shared.Updates;

namespace AncientKingdomsMods.Shared.LoaderStartup;

/// <summary>One file of a loader build that differs from the installed one.</summary>
/// <param name="Name">The path in the zip and under the game folder, with forward slashes.</param>
/// <param name="Loaded">Whether MelonLoader loaded the file before the updater ran, so it can't be overwritten.</param>
internal sealed record LoaderFile(string Name, string Target, byte[] Bytes, bool Loaded);

/// <summary>What installing a loader build did.</summary>
/// <param name="Written">Files written in place.</param>
/// <param name="Swapped">Loaded files renamed to <c>.old</c> and written anew, which load from the next start.</param>
/// <param name="Deferred">Loaded files that couldn't be renamed, which a helper moves into place once the game closed.</param>
/// <param name="Error">Why the install stopped before every file was in place, or null.</param>
internal sealed record LoaderInstalled(int Build, IReadOnlyList<string> Written, IReadOnlyList<string> Swapped, IReadOnlyList<string> Deferred, string? Error)
{
    /// <summary>Whether the running MelonLoader is older than the files on disk, so this start can't load mods.</summary>
    public bool NeedsRestart => Swapped.Count > 0 || Deferred.Count > 0;
}

/// <summary>
/// Installs a loader build from its verified zip over the installed loader. MelonLoader loads its runtime
/// before plugins, and Windows doesn't let a loaded file be overwritten, but it lets one be renamed. So a
/// loaded file is renamed to <c>.old</c> and written anew, and loads from the next start. Files MelonLoader
/// loads after plugins, the assembly generator and Cpp2IL among them, are written in place and apply in
/// this start. When a rename fails, a detached <c>cmd.exe</c> moves the rest into place once the game has
/// closed. <c>loader.json</c> is written last, so the installed build number never runs ahead of its files.
/// </summary>
internal static class LoaderUpdate
{
    public const string LoaderJson = "MelonLoader/PocketCompendium/" + LoaderBuild.FileName;

    // The generator keeps its state here, and the zip's copy is the reset one for a fresh install.
    private const string GeneratorConfigEntry = "MelonLoader/Dependencies/Il2CppAssemblyGenerator/Config.cfg";

    // Loaded after plugins or never loaded by MelonLoader at all.
    private static readonly string[] LaterPrefixes =
    {
        "MelonLoader/Dependencies/Il2CppAssemblyGenerator/",
        "MelonLoader/PocketCompendium/",
        "Mods/",
    };

    public static bool LoadedBeforeUpdater(string name) =>
        !LaterPrefixes.Any(prefix => name.StartsWith(prefix, StringComparison.Ordinal));

    // The zip's README.txt and Source/ are for the player who extracts it, who copies only the loader
    // into the game folder, so an update leaves them out too.
    private static bool Installed(string name) =>
        !name.EndsWith("/", StringComparison.Ordinal) && name != GeneratorConfigEntry
        && name != "README.txt" && !name.StartsWith("Source/", StringComparison.Ordinal);

    /// <summary>Whether a changed file makes the generated assemblies stale, so the next generation runs again.</summary>
    public static bool ChangesGeneration(string name) =>
        name.StartsWith("MelonLoader/", StringComparison.Ordinal) && !name.StartsWith("MelonLoader/PocketCompendium/", StringComparison.Ordinal);

    /// <summary>The zip's files that differ from those under the game folder, with <c>loader.json</c> last.</summary>
    /// <exception cref="InvalidDataException">The zip is damaged or names a path outside the game folder.</exception>
    public static IReadOnlyList<LoaderFile> Changes(byte[] zip, string gameFolder)
    {
        string root = Path.GetFullPath(gameFolder) + Path.DirectorySeparatorChar;
        var changes = new List<LoaderFile>();
        using var archive = new ZipArchive(new MemoryStream(zip), ZipArchiveMode.Read);
        foreach (var entry in archive.Entries)
        {
            if (!Installed(entry.FullName)) continue;
            string target = Path.GetFullPath(Path.Combine(root, entry.FullName));
            if (!target.StartsWith(root, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException($"The loader build names a file outside the game folder: {entry.FullName}");
            byte[] bytes;
            using (var stream = entry.Open())
            using (var memory = new MemoryStream())
            {
                stream.CopyTo(memory);
                bytes = memory.ToArray();
            }
            if (File.Exists(target) && File.ReadAllBytes(target).AsSpan().SequenceEqual(bytes)) continue;
            changes.Add(new LoaderFile(entry.FullName, target, bytes, LoadedBeforeUpdater(entry.FullName)));
        }
        return changes.OrderBy(change => change.Name == LoaderJson).ToList();
    }

    /// <summary>
    /// Writes the changes. Files loaded before the updater go first, so that the build number in
    /// <c>loader.json</c> is written only once every other file is in place, or handed to the helper with
    /// the files it waits for. A write that fails stops the install with the files written so far, and
    /// a loaded file whose new copy couldn't be written gets its old copy back, so MelonLoader always
    /// finds every file. The next start installs the rest, because <c>loader.json</c> still names the old build.
    /// </summary>
    /// <param name="startHelper">Starts the helper script at the given path, detached from the game.</param>
    public static LoaderInstalled Install(int build, IReadOnlyList<LoaderFile> changes, UpdateFiles files, Action<string> startHelper)
    {
        var written = new List<string>();
        var swapped = new List<string>();
        var deferred = new List<(string Staged, LoaderFile File)>();
        var old = new List<string>();
        string? error = null;

        try
        {
            Directory.CreateDirectory(files.LoaderUpdates);
            foreach (var change in changes.Where(change => change.Loaded).Concat(changes.Where(change => !change.Loaded)))
            {
                if (deferred.Count > 0 && (change.Loaded || change.Name == LoaderJson))
                    deferred.Add((Stage(files, change), change));
                else if (!change.Loaded)
                {
                    UpdateFiles.WriteAtomically(change.Target, change.Bytes);
                    written.Add(change.Name);
                }
                else if (!Renamed(change.Target, old))
                    deferred.Add((Stage(files, change), change));
                else
                {
                    Swap(change);
                    swapped.Add(change.Name);
                }
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            error = e.Message;
        }

        try
        {
            if (old.Count > 0)
                File.AppendAllLines(files.LoaderOldFiles, old);
            if (deferred.Count > 0)
            {
                File.WriteAllText(files.LoaderHelper, HelperScript(files.LoaderUpdates, deferred.Select(item => (item.Staged, item.File.Target)).ToList()), Encoding.ASCII);
                startHelper(files.LoaderHelper);
            }
            if (written.Concat(swapped).Concat(deferred.Select(item => item.File.Name)).Any(ChangesGeneration))
                GeneratorConfig.ClearGameAssemblyHash(files.GeneratorConfig);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            error ??= e.Message;
        }

        return new LoaderInstalled(build, written, swapped, deferred.Select(item => item.File.Name).ToList(), error);
    }

    // A loaded file moves aside, which Windows allows while the game holds it. False when it is held anyway.
    private static bool Renamed(string target, List<string> old)
    {
        if (!File.Exists(target)) return true;
        try
        {
            File.Move(target, target + ".old", overwrite: true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return false;
        }
        old.Add(target + ".old");
        return true;
    }

    private static void Swap(LoaderFile change)
    {
        try
        {
            UpdateFiles.WriteAtomically(change.Target, change.Bytes);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            if (File.Exists(change.Target + ".old")) File.Move(change.Target + ".old", change.Target, overwrite: true);
            throw;
        }
    }

    /// <summary>The build number of the waiting download, without reading or verifying the zip, or null.</summary>
    public static int? StagedBuild(UpdateFiles files)
    {
        try
        {
            return File.Exists(files.StagedLoader) && File.Exists(files.StagedLoaderInfo)
                ? JsonSerializer.Deserialize<StagedInfo>(File.ReadAllBytes(files.StagedLoaderInfo))?.Build
                : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
        {
            return null;
        }
    }

    /// <summary>Keeps a verified download until a start installs it before generation.</summary>
    public static void StageDownload(UpdateFiles files, int build, byte[] zip, string sha256)
    {
        UpdateFiles.WriteAtomically(files.StagedLoader, zip);
        UpdateFiles.WriteAtomically(files.StagedLoaderInfo, JsonSerializer.SerializeToUtf8Bytes(new StagedInfo { Build = build, Sha256 = sha256.ToLowerInvariant() }));
    }

    /// <summary>
    /// The waiting download when it still matches the SHA-256 the signed list named, or null. A damaged
    /// download is thrown away, and the next check downloads it again.
    /// </summary>
    public static (int Build, byte[] Zip)? StagedDownload(UpdateFiles files)
    {
        if (!File.Exists(files.StagedLoader)) return null;
        try
        {
            var info = JsonSerializer.Deserialize<StagedInfo>(File.ReadAllBytes(files.StagedLoaderInfo));
            byte[] zip = File.ReadAllBytes(files.StagedLoader);
            if (info != null && string.Equals(ListSignature.Sha256(zip), info.Sha256, StringComparison.OrdinalIgnoreCase))
                return (info.Build, zip);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException) { }
        DiscardDownload(files);
        return null;
    }

    public static void DiscardDownload(UpdateFiles files)
    {
        if (File.Exists(files.StagedLoader)) File.Delete(files.StagedLoader);
        if (File.Exists(files.StagedLoaderInfo)) File.Delete(files.StagedLoaderInfo);
    }

    /// <summary>Deletes the <c>.old</c> files an earlier install left, now that no game holds them.</summary>
    public static void RemoveOld(UpdateFiles files)
    {
        if (!File.Exists(files.LoaderOldFiles)) return;
        var kept = new List<string>();
        foreach (var path in File.ReadAllLines(files.LoaderOldFiles).Where(line => line.Length > 0).Distinct())
        {
            try { if (File.Exists(path)) File.Delete(path); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { kept.Add(path); }
        }
        if (kept.Count == 0) File.Delete(files.LoaderOldFiles);
        else File.WriteAllLines(files.LoaderOldFiles, kept);
    }

    /// <summary>Starts the helper script detached, so it keeps running after the game closes, which it waits for.</summary>
    public static void StartHelper(string script)
    {
        using var helper = Process.Start(new ProcessStartInfo("cmd.exe", "/c " + Path.GetFileName(script))
        {
            WorkingDirectory = Path.GetDirectoryName(script)!,
            UseShellExecute = false,
            CreateNoWindow = true,
        });
    }

    private static string Stage(UpdateFiles files, LoaderFile change)
    {
        string staged = Path.Combine(files.LoaderPending, change.Name.Replace('/', Path.DirectorySeparatorChar));
        UpdateFiles.WriteAtomically(staged, change.Bytes);
        return staged;
    }

    private sealed class StagedInfo
    {
        public int Build { get; set; }
        public string Sha256 { get; set; } = "";
    }

    /// <summary>
    /// A script that waits until each loaded file can be renamed, which Windows allows only once the game
    /// has closed, then moves the staged file into place. It gives up after about 16 hours, so a file that
    /// stays locked for another reason doesn't keep it running. It names files relative to its own folder,
    /// where <see cref="StartHelper"/> starts it, because cmd.exe misreads a game folder whose name has letters
    /// outside ASCII, a percent sign or a caret. CrossOver's also misreads the folder in %~dp0.
    /// </summary>
    /// <param name="folder">The folder the script is written to.</param>
    public static string HelperScript(string folder, IReadOnlyList<(string Staged, string Target)> moves)
    {
        var script = new StringBuilder();
        script.Append("@echo off\r\n");
        script.Append("rem Puts a fixed MelonLoader's files in place once the game has closed. Written by Pocket Compendium's updater.\r\n");
        foreach (var (staged, target) in moves)
            script.Append($"call :place \"{Path.GetRelativePath(folder, staged)}\" \"{Path.GetRelativePath(folder, target)}\" || exit /b 1\r\n");
        script.Append("del \"%~nx0\" & exit /b 0\r\n");
        script.Append(":place\r\n");
        script.Append("set tries=0\r\n");
        script.Append(":again\r\n");
        script.Append("if exist %2 move /Y %2 \"%~2.old\" >NUL 2>&1 || goto later\r\n");
        script.Append("move /Y %1 %2 >NUL 2>&1 && if exist \"%~2.old\" del \"%~2.old\" >NUL 2>&1\r\n");
        script.Append("if exist %1 goto later\r\n");
        script.Append("exit /b 0\r\n");
        script.Append(":later\r\n");
        script.Append("set /a tries+=1\r\n");
        script.Append("if %tries% GEQ 28800 exit /b 1\r\n");
        script.Append("ping -n 3 127.0.0.1 >NUL\r\n");
        script.Append("goto again\r\n");
        return script.ToString();
    }
}
