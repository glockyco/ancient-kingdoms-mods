using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using AncientKingdomsMods.Shared.LoaderStartup;
using Xunit;

namespace PocketCompendium.Tests.LoaderStartup;

public sealed class LoaderFilesTests : IDisposable
{
    private readonly string _root = Directory.CreateTempSubdirectory("pc-loader-").FullName;

    public void Dispose() => Directory.Delete(_root, recursive: true);

    private string Write(string name, byte[] bytes)
    {
        string path = Path.Combine(_root, name);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllBytes(path, bytes);
        return path;
    }

    [Fact]
    public void A_build_supports_its_listed_metadata_and_unity_minor_versions()
    {
        var build = LoaderBuild.Parse(Encoding.UTF8.GetBytes("""{ "build": 4, "metadata": [112], "unity": ["6000.7"] }"""));

        Assert.True(build.Supports(112, "6000.7.0f1"));
        Assert.True(build.Supports(112, "6000.7.12f1"));
        Assert.False(build.Supports(113, "6000.7.0f1"));
        Assert.False(build.Supports(112, "6000.70.0f1"));
        Assert.False(build.Supports(null, "6000.7.0f1"));
    }

    [Fact]
    public void A_missing_file_is_the_undeclared_build_for_unity_6000_7_only()
    {
        var build = LoaderBuild.Load(Path.Combine(_root, LoaderBuild.FileName));

        Assert.Equal(0, build.Number);
        Assert.True(build.Supports(112, "6000.7.0f1"));
        Assert.False(build.Supports(113, "6000.8.0f1"));
    }

    [Theory]
    [InlineData("""{ "build": 0, "metadata": [112], "unity": ["6000.7"] }""")]
    [InlineData("""{ "build": 4, "metadata": [112], "unity": ["6000.7.0"] }""")]
    [InlineData("""{ "build": 4, "unity": ["6000.7"] }""")]
    [InlineData("not json")]
    public void A_malformed_build_is_rejected(string json) =>
        Assert.Throws<FormatException>(() => LoaderBuild.Parse(Encoding.UTF8.GetBytes(json)));

    [Fact]
    public void The_metadata_version_follows_the_magic_number()
    {
        string metadata = Write("global-metadata.dat", new byte[] { 0xAF, 0x1B, 0xB1, 0xFA, 0x70, 0, 0, 0, 1, 2, 3 });
        string other = Write("other.dat", new byte[] { 1, 2, 3, 4, 0x70, 0, 0, 0 });

        Assert.Equal(112, GameFiles.MetadataVersion(metadata));
        Assert.Null(GameFiles.MetadataVersion(other));
    }

    [Fact]
    public void The_unity_version_comes_from_globalgamemanagers()
    {
        var header = new byte[48];
        Encoding.ASCII.GetBytes("6000.7.0f1\0").CopyTo(header, 20);
        Write(Path.Combine("Game_Data", "globalgamemanagers"), header);

        Assert.Equal("6000.7.0f1", GameFiles.UnityVersion(Path.Combine(_root, "Game_Data")));
        Assert.Equal("6000.7.0", GameFiles.WithoutType("6000.7.0f1"));
        Assert.Null(GameFiles.UnityVersion(Path.Combine(_root, "Missing_Data")));
    }

    [Fact]
    public void The_mods_fingerprint_changes_when_a_mod_changes()
    {
        string mod = Write(Path.Combine("Mods", "PocketCompendium.dll"), new byte[] { 1 });
        string before = GameFiles.ModsFingerprint(Path.Combine(_root, "Mods"));
        File.WriteAllBytes(mod, new byte[] { 1, 2 });

        Assert.NotEqual(before, GameFiles.ModsFingerprint(Path.Combine(_root, "Mods")));
    }

    [Fact]
    public void The_generator_config_names_the_last_generated_game_and_unity_version()
    {
        var config = GeneratorConfig.Parse("[Il2CppAssemblyGenerator]\nGameAssemblyHash = \"ABC\"\nUnityVersion = \"6000.7.0\"\nOldFiles = []\n");
        var fresh = GeneratorConfig.Parse("[Il2CppAssemblyGenerator]\nGameAssemblyHash = \"\"\n");

        Assert.Equal("ABC", config.GameAssemblyHash);
        Assert.Equal("6000.7.0", config.UnityVersion);
        Assert.Null(fresh.GameAssemblyHash);
        Assert.Null(fresh.UnityVersion);
    }

    // A loader update keeps the generator's config, which still lists the Cpp2IL of the build before.
    [Fact]
    public void The_cpp2il_of_the_loader_build_replaces_the_listed_one_and_nothing_else()
    {
        string config = Write("Config.cfg", Encoding.UTF8.GetBytes("[Il2CppAssemblyGenerator]\r\nUnityVersion = \"6000.7.1\"\r\nDumperVersion = \"2022.1.0-pre-release.21\"\r\nDumperSCRSVersion = \"2022.1.0-pre-release.21\"\r\n"));
        var build = LoaderBuild.Parse(Encoding.UTF8.GetBytes("""{ "build": 2, "cpp2il": "2022.1.0-pre-release.22", "metadata": [112], "unity": ["6000.7"] }"""));

        GeneratorConfig.SetCpp2ILVersion(config, build.Cpp2IL!);

        Assert.Equal("[Il2CppAssemblyGenerator]\r\nUnityVersion = \"6000.7.1\"\r\nDumperVersion = \"2022.1.0-pre-release.22\"\r\nDumperSCRSVersion = \"2022.1.0-pre-release.21\"\r\n", File.ReadAllText(config));
    }

    [Fact]
    public void The_unity_archive_holds_the_engine_assemblies_at_its_root()
    {
        foreach (var name in new[] { "UnityEngine.dll", "UnityEngine.CoreModule.dll", "Unity.Scripting.dll", "UnityEngine.UI.dll", "Assembly-CSharp.dll", "Mirror.dll" })
            Write(Path.Combine("Managed", name), new byte[] { 1 });
        string archive = Path.Combine(_root, UnityArchive.FileName("6000.7.0"));

        UnityArchive.Build(Path.Combine(_root, "Managed"), archive);

        using var zip = ZipFile.OpenRead(archive);
        Assert.Equal(new[] { "Unity.Scripting.dll", "UnityEngine.CoreModule.dll", "UnityEngine.dll" }, zip.Entries.Select(entry => entry.FullName).OrderBy(name => name, StringComparer.Ordinal));
        Assert.False(File.Exists(archive + ".part"));
    }

    [Fact]
    public void An_archive_build_replaces_what_an_interrupted_one_left()
    {
        Write(Path.Combine("Managed", "UnityEngine.CoreModule.dll"), new byte[] { 1 });
        string archive = Path.Combine(_root, "archive.zip");
        File.WriteAllText(archive + ".part", "half an archive");

        UnityArchive.Build(Path.Combine(_root, "Managed"), archive);

        using var zip = ZipFile.OpenRead(archive);
        Assert.Equal("UnityEngine.CoreModule.dll", Assert.Single(zip.Entries).FullName);
    }

    [Fact]
    public void A_folder_without_the_core_module_builds_no_archive()
    {
        Write(Path.Combine("Managed", "UnityEngine.dll"), new byte[] { 1 });
        string archive = Path.Combine(_root, "archive.zip");

        Assert.Throws<InvalidDataException>(() => UnityArchive.Build(Path.Combine(_root, "Managed"), archive));
        Assert.False(File.Exists(archive));
    }

    [Fact]
    public void The_state_survives_a_save_and_an_unreadable_file_counts_as_empty()
    {
        var setup = new Setup("GAME", 4, "MODS");
        var state = new StartupState(new PendingStart(setup, true), new FailedStarts(setup, 1, 0), setup, new[] { new ShownDialog("GAME", 4, StartupReason.Unsupported) });
        string path = Path.Combine(_root, StartupState.FileName);

        state.Save(path);
        var loaded = StartupState.Load(path);
        File.WriteAllText(path, "{ broken");

        Assert.Equal(state.Pending, loaded.Pending);
        Assert.Equal(state.Failed, loaded.Failed);
        Assert.Equal(state.SafeMode, loaded.SafeMode);
        Assert.Equal(state.Shown, loaded.Shown);
        Assert.Same(StartupState.Empty, StartupState.Load(path));
    }
}
