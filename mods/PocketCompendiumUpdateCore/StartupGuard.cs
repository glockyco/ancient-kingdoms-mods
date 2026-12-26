using System;
using System.IO;
using System.Runtime.InteropServices;
using AncientKingdomsMods.Shared.LoaderStartup;
using AncientKingdomsMods.Shared.Updates;
using MelonLoader;
using MelonLoader.Utils;

namespace PocketCompendium.UpdateCore;

/// <summary>
/// Decides before MelonLoader generates the game's assemblies whether this start loads mods, and turns them
/// off when the loader can't load them, when two starts in a row closed early, or when the player holds
/// Shift. MelonLoader then skips generation and mods, and the game starts as without MelonLoader.
/// </summary>
internal static class StartupGuard
{
    private static readonly System.Reflection.Assembly MelonLoaderAssembly = typeof(MelonBase).Assembly;

    private const int ShiftKey = 0x10;
    private const uint InformationIcon = 0x40;
    private const uint SetForeground = 0x10000;

    private static MelonLogger.Instance _log;
    private static string _statePath;

    /// <param name="restartNeeded">Whether a loader update in this start replaced files MelonLoader had loaded.</param>
    public static void Run(UpdateFiles files, UpdateAnswer? answer, bool restartNeeded, MelonLogger.Instance log)
    {
        _log = log;
        _statePath = Path.Combine(files.Folder, StartupState.FileName);
        var melonLoader = MelonLoaderAssembly.GetName().Version;
        if (!MelonLoaderInternals.Knows(melonLoader))
        {
            log.Msg($"MelonLoader {melonLoader} runs, which the start-up checks don't know. They are off.");
            return;
        }

        string unity = GameFiles.UnityVersion(MelonEnvironment.UnityGameDataDirectory);
        int? metadata = GameFiles.MetadataVersion(Path.Combine(MelonEnvironment.Il2CppDataDirectory, "Metadata", "global-metadata.dat"));
        var build = Build(Path.Combine(files.LoaderFolder, LoaderBuild.FileName));
        var config = GeneratorConfig.Load(files.GeneratorConfig);
        var setup = new Setup(
            MelonUtils.ComputeSimpleSHA512Hash(Path.Combine(MelonEnvironment.GameRootDirectory, "GameAssembly.dll")),
            build.Number,
            GameFiles.ModsFingerprint(MelonEnvironment.ModsDirectory));
        bool supported = build.Supports(metadata, unity) && (config.GameAssemblyHash == setup.Game || UnityFilesReady(config, unity));

        var decision = StartupDecision.Decide(new StartupInput(setup, config.GameAssemblyHash, supported, ShiftHeld(), restartNeeded), StartupState.Load(_statePath));
        if (decision.LoadMods)
        {
            KeepGeneratorOffline();
            NameCpp2IL(files, build);
        }
        else if (!TurnModsOff()) return;
        Save(decision.State);

        log.Msg(decision.Reason switch
        {
            StartupReason.None => $"Loader build {build.Number}, Unity {unity}, metadata {metadata}: mods load.",
            StartupReason.Shift => "Shift is held, so this start runs without mods.",
            StartupReason.Unsupported => $"Loader build {build.Number} can't load mods for Unity {unity} with metadata {metadata}, so this start runs without mods.",
            StartupReason.SafeMode => "Two starts in a row closed before the world, so starts run without mods until the game, the loader or a mod changes.",
            _ => "A loader update replaced files MelonLoader had already loaded, so mods load from the next start.",
        });
        if (decision.ShowDialog)
            MessageBoxW(IntPtr.Zero, StartupDialogs.Text(decision.Reason, answer == UpdateAnswer.Install), StartupDialogs.Title, InformationIcon | SetForeground);

        if (decision.LoadMods)
        {
            MelonEvents.OnSceneWasInitialized.Subscribe((_, scene) => { if (scene == "World") Reached(); });
            MelonEvents.OnApplicationQuit.Subscribe(Reached);
        }
    }

    // A start that reached the world or quit ended well, so its setup's failures are forgotten.
    private static void Reached()
    {
        var state = StartupState.Load(_statePath);
        if (state.Pending == null && state.Failed == null) return;
        Save(StartupDecision.Reached(state));
    }

    private static LoaderBuild Build(string path)
    {
        try
        {
            return LoaderBuild.Load(path);
        }
        catch (Exception e) when (e is FormatException or IOException or UnauthorizedAccessException)
        {
            _log.Warning($"Could not read {path}, so the loader build counts as undeclared: {e.Message}");
            return LoaderBuild.Undeclared;
        }
    }

    /// <summary>
    /// Whether generation will find the Unity files for the game's Unity version. When MelonLoader set up
    /// another version, it needs <c>UnityDependencies_&lt;version&gt;.zip</c>, which the guard builds from
    /// the server build when that ships the same Unity version. The generator runs offline, so nothing
    /// else supplies it.
    /// </summary>
    private static bool UnityFilesReady(GeneratorConfig config, string unity)
    {
        if (unity == null) return false;
        string version = GameFiles.WithoutType(unity);
        string archive = Path.Combine(MelonEnvironment.Il2CppAssemblyGeneratorDirectory, UnityArchive.FileName(version));
        if (config.UnityVersion == version || File.Exists(archive)) return true;

        string serverData = Path.Combine(MelonEnvironment.GameRootDirectory, "server", "server_Data");
        string serverUnity = GameFiles.UnityVersion(serverData);
        if (serverUnity != unity)
        {
            _log.Msg($"MelonLoader has no Unity {version} files, and the game's server folder has Unity {serverUnity ?? "files of no known version"}.");
            return false;
        }
        try
        {
            UnityArchive.Build(Path.Combine(serverData, "Managed"), archive);
            _log.Msg($"Built the Unity {version} files for MelonLoader from the game's server folder.");
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or InvalidDataException)
        {
            _log.Warning($"Could not build the Unity {version} files from the game's server folder: {e.Message}");
            return false;
        }
    }

    // MelonLoader's web API can name another Cpp2IL or a deobfuscation map, and its Unity files would come
    // from GitHub. The loader build carries what this game needs, so generation never asks.
    private static void KeepGeneratorOffline()
    {
        var offline = MelonLoaderInternals.OfflineGeneration(MelonLoaderAssembly);
        if (offline == null)
            _log.Warning("MelonLoader's ForceOfflineGeneration is missing, so the generator may go online.");
        else
            offline.SetValue(LoaderConfig.Current.UnityEngine, true);
    }

    private static void NameCpp2IL(UpdateFiles files, LoaderBuild build)
    {
        if (build.Cpp2IL == null) return;
        try { GeneratorConfig.SetCpp2ILVersion(files.GeneratorConfig, build.Cpp2IL); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            _log.Warning("Could not name the installed Cpp2IL in the generator's Config.cfg: " + e.Message);
        }
    }

    private static bool TurnModsOff()
    {
        var success = MelonLoaderInternals.Success(MelonLoaderAssembly);
        if (success == null)
        {
            _log.Warning("MelonLoader.Core._success is missing, so mods can't be turned off for this start.");
            return false;
        }
        success.SetValue(null, false);
        return true;
    }

    private static void Save(StartupState state)
    {
        try { state.Save(_statePath); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            _log.Warning("Could not save the start-up state: " + e.Message);
        }
    }

    private static bool ShiftHeld() => (GetAsyncKeyState(ShiftKey) & 0x8000) != 0;

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int key);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int MessageBoxW(IntPtr owner, string text, string caption, uint type);
}
