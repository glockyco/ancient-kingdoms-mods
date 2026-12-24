using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using AncientKingdomsMods.Shared.LoaderStartup;
using AncientKingdomsMods.Shared.Updates;
using Xunit;

namespace PocketCompendium.Tests.LoaderStartup;

public sealed class LoaderUpdateTests : IDisposable
{
    private const string Cpp2Il = "MelonLoader/Dependencies/Il2CppAssemblyGenerator/Cpp2IL/Cpp2IL.exe";
    private const string Runtime = "MelonLoader/net6/Il2CppInterop.Runtime.dll";
    private const string Config = "MelonLoader/Dependencies/Il2CppAssemblyGenerator/Config.cfg";

    private readonly string _game = Directory.CreateTempSubdirectory("pc-loader-update-").FullName;
    private readonly UpdateFiles _files;
    private readonly List<string> _helpers = new();

    public LoaderUpdateTests()
    {
        _files = new UpdateFiles(Path.Combine(_game, "UserData"), Path.Combine(_game, "Mods"), Path.Combine(_game, "Plugins"), Path.Combine(_game, "MelonLoader"));
        Put(Cpp2Il, "cpp2il 1");
        Put(Runtime, "runtime 1");
        Put("version.dll", "proxy 1");
        Put(LoaderUpdate.LoaderJson, """{ "build": 1, "metadata": [112], "unity": ["6000.7"] }""");
        Put(Config, "[Il2CppAssemblyGenerator]\nGameAssemblyHash = \"ABC\"\nUnityVersion = \"6000.7.0\"\n");
    }

    public void Dispose() => Directory.Delete(_game, recursive: true);

    private string InGame(string name) => Path.Combine(_game, name.Replace('/', Path.DirectorySeparatorChar));

    private void Put(string name, string text)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(InGame(name))!);
        File.WriteAllText(InGame(name), text);
    }

    private string Read(string name) => File.ReadAllText(InGame(name));

    private static byte[] Zip(params (string Name, string Text)[] files)
    {
        using var memory = new MemoryStream();
        using (var archive = new ZipArchive(memory, ZipArchiveMode.Create, leaveOpen: true))
            foreach (var (name, text) in files)
            {
                using var stream = archive.CreateEntry(name).Open();
                stream.Write(Encoding.UTF8.GetBytes(text));
            }
        return memory.ToArray();
    }

    private static byte[] Build2(string cpp2il = "cpp2il 2", string runtime = "runtime 1") => Zip(
        ("version.dll", "proxy 1"),
        (Runtime, runtime),
        (Cpp2Il, cpp2il),
        (Config, "[Il2CppAssemblyGenerator]\nGameAssemblyHash = \"\"\n"),
        (LoaderUpdate.LoaderJson, """{ "build": 2, "metadata": [112, 113], "unity": ["6000.7", "6000.8"] }"""),
        ("README.txt", "read me"));

    private LoaderInstalled Install(byte[] zip) =>
        LoaderUpdate.Install(2, LoaderUpdate.Changes(zip, _game), _files, _helpers.Add);

    [Fact]
    public void Only_loader_files_that_differ_change_and_the_generator_state_stays()
    {
        var changes = LoaderUpdate.Changes(Build2(), _game);

        Assert.Equal(new[] { Cpp2Il, LoaderUpdate.LoaderJson }, changes.Select(change => change.Name));
        Assert.All(changes, change => Assert.False(change.Loaded));
    }

    [Fact]
    public void A_cpp2il_fix_applies_in_this_start_and_regenerates()
    {
        var installed = Install(Build2());

        Assert.False(installed.NeedsRestart);
        Assert.Equal("cpp2il 2", Read(Cpp2Il));
        Assert.Equal(2, LoaderBuild.Load(InGame(LoaderUpdate.LoaderJson)).Number);
        Assert.Null(GeneratorConfig.Load(_files.GeneratorConfig).GameAssemblyHash);
        Assert.Equal("6000.7.0", GeneratorConfig.Load(_files.GeneratorConfig).UnityVersion);
    }

    [Fact]
    public void A_runtime_fix_moves_the_loaded_file_aside_and_needs_a_restart()
    {
        var installed = Install(Build2(runtime: "runtime 2"));

        Assert.True(installed.NeedsRestart);
        Assert.Equal(new[] { Runtime }, installed.Swapped);
        Assert.Equal("runtime 2", Read(Runtime));
        Assert.Equal("runtime 1", Read(Runtime + ".old"));
        Assert.Empty(_helpers);

        LoaderUpdate.RemoveOld(_files);
        Assert.False(File.Exists(InGame(Runtime + ".old")));
        Assert.False(File.Exists(_files.LoaderOldFiles));
    }

    [Fact]
    public void A_loaded_file_that_cant_be_moved_waits_for_the_helper_with_the_build_number()
    {
        // A folder where the old copy would go makes the rename fail, as a held file does on Windows.
        Directory.CreateDirectory(InGame(Runtime + ".old"));

        var installed = Install(Build2(runtime: "runtime 2"));

        Assert.True(installed.NeedsRestart);
        Assert.Equal(new[] { Runtime, LoaderUpdate.LoaderJson }, installed.Deferred);
        Assert.Equal("runtime 1", Read(Runtime));
        Assert.Equal(1, LoaderBuild.Load(InGame(LoaderUpdate.LoaderJson)).Number);
        Assert.Equal("cpp2il 2", Read(Cpp2Il));
        string helper = Assert.Single(_helpers);
        string script = File.ReadAllText(helper);
        string staged = Path.Combine("pending", "MelonLoader", "net6", "Il2CppInterop.Runtime.dll");
        string target = Path.Combine("..", "..", "..", "..", "MelonLoader", "net6", "Il2CppInterop.Runtime.dll");
        Assert.Contains($"call :place \"{staged}\" \"{target}\"", script);
        Assert.DoesNotContain(_game, script);
        Assert.True(script.IndexOf("Il2CppInterop.Runtime.dll", StringComparison.Ordinal) < script.IndexOf(LoaderBuild.FileName, StringComparison.Ordinal));
    }

    [Fact]
    public void A_failed_write_puts_the_loaded_file_back_and_keeps_the_old_build()
    {
        // A folder where the new copy is written first makes the write fail.
        Directory.CreateDirectory(InGame(Runtime + ".part"));

        var installed = Install(Build2(runtime: "runtime 2"));

        Assert.NotNull(installed.Error);
        Assert.False(installed.NeedsRestart);
        Assert.Equal("runtime 1", Read(Runtime));
        Assert.Equal(1, LoaderBuild.Load(InGame(LoaderUpdate.LoaderJson)).Number);
    }

    [Fact]
    public void A_zip_naming_a_file_outside_the_game_folder_is_refused()
    {
        Assert.Throws<InvalidDataException>(() => LoaderUpdate.Changes(Zip(("../outside.dll", "x")), _game));
    }

    [Fact]
    public void A_download_waits_until_it_still_matches_its_hash()
    {
        byte[] zip = Build2();
        LoaderUpdate.StageDownload(_files, 2, zip, ListSignature.Sha256(zip));

        Assert.Equal(2, LoaderUpdate.StagedBuild(_files));
        Assert.Equal(zip, LoaderUpdate.StagedDownload(_files)!.Value.Zip);

        File.WriteAllBytes(_files.StagedLoader, new byte[] { 1, 2, 3 });
        Assert.Null(LoaderUpdate.StagedDownload(_files));
        Assert.False(File.Exists(_files.StagedLoader));
    }

    [Fact]
    public void A_restart_turns_mods_off_with_a_dialog_each_time()
    {
        var setup = new Setup("GAME", 2, "MODS");
        var first = StartupDecision.Decide(new StartupInput(setup, "GAME", Supported: true, ShiftHeld: false, RestartNeeded: true), StartupState.Empty);
        var second = StartupDecision.Decide(new StartupInput(setup, "GAME", Supported: true, ShiftHeld: false, RestartNeeded: true), first.State);

        Assert.Equal(StartupReason.Restart, first.Reason);
        Assert.True(first.ShowDialog);
        Assert.True(second.ShowDialog);
        Assert.Null(first.State.Pending);
        Assert.Equal("Pocket Compendium updated MelonLoader. The game starts without mods this time. Start it again to load them.", StartupDialogs.Text(StartupReason.Restart, installsUpdates: true));
    }
}
