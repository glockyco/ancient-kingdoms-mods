using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Reflection.Emit;
using System.Text;
using BuildTool.Loader;
using Xunit;

namespace BuildTool.Tests;

public sealed class LoaderPackageTests : IDisposable
{
    private readonly string _root = Directory.CreateTempSubdirectory("loader-package-").FullName;
    private readonly string _game;
    private readonly string _repo;
    private readonly string _output;

    public LoaderPackageTests()
    {
        _game = Path.Combine(_root, "Game");
        _repo = Path.Combine(_root, "Repo");
        _output = Path.Combine(_root, "out", "loader.zip");

        Write(_game, "version.dll", "proxy");
        Write(_game, "ancientkingdoms_Data/il2cpp_data/Metadata/global-metadata.dat", new byte[] { 0xAF, 0x1B, 0xB1, 0xFA, 0x70, 0, 0, 0 });
        var header = new byte[48];
        Encoding.ASCII.GetBytes("6000.7.0f1\0").CopyTo(header, 20);
        Write(_game, "ancientkingdoms_Data/globalgamemanagers", header);
        Write(_game, "MelonLoader/net6/MelonLoader.dll", Assembly("MelonLoader", new Version(0, 7, 3, 0)));
        Write(_game, "MelonLoader/net35/MelonLoader.dll", "net35");
        Write(_game, "MelonLoader/net472/MelonLoader.dll", "net472");
        Write(_game, "MelonLoader/Documentation/LICENSE.md", "licence");
        Write(_game, "MelonLoader/Dependencies/Il2CppAssemblyGenerator/Config.cfg",
            "[Il2CppAssemblyGenerator]\nGameAssemblyHash = \"ABC\"\nUnityVersion = \"6000.7.0\"\nDumperVersion = \"2022.1.0-pre-release.21\"\nOldFiles = [ \"Assembly-CSharp.dll\" ]\n");
        Write(_game, "MelonLoader/Dependencies/Il2CppAssemblyGenerator/Cpp2IL/Cpp2IL.exe", "cpp2il");
        Write(_game, "MelonLoader/Dependencies/Il2CppAssemblyGenerator/Cpp2IL/cpp2il_out/Assembly-CSharp.dll", "derived");
        Write(_game, "MelonLoader/Dependencies/Il2CppAssemblyGenerator/UnityDependencies/UnityEngine.dll", "unity");
        Write(_game, "MelonLoader/Dependencies/Il2CppAssemblyGenerator/UnityDependencies_6000.7.0.zip", "unity");
        Write(_game, "MelonLoader/Il2CppAssemblies/Assembly-CSharp.dll", "derived");
        Write(_game, "MelonLoader/Latest.log", "log");

        Write(_repo, "loader/loader.json", """{ "build": 2, "metadata": [112], "unity": ["6000.7"] }""");
        Write(_repo, "loader/README.txt", "Fixed MelonLoader\n\n{install}\n\nSee Source/README.txt.\n");
        Write(_repo, "loader/Source/README.txt", "sources");
        Write(_repo, "loader/Source/Cpp2IL-patches/0001.patch", "patch");
        Write(_repo, "mods/INSTALL.md", "## Get the Files\n\nDownload the zip.\n");
        Write(_repo, "website/static/mods/FieldDefaultValueHookFix.dll", "fix");
        Write(_repo, "LICENSE", "MIT");
        Write(_root, "PocketCompendiumUpdater.dll", "plugin");
        Write(_root, "PocketCompendium.UpdateCore.dll", "code");
    }

    public void Dispose() => Directory.Delete(_root, recursive: true);

    private LoaderPackageInputs Inputs => new(_game, _repo, Path.Combine(_root, "PocketCompendiumUpdater.dll"), Path.Combine(_root, "PocketCompendium.UpdateCore.dll"));

    private static void Write(string root, string name, string text) => Write(root, name, Encoding.UTF8.GetBytes(text));

    private static void Write(string root, string name, byte[] bytes)
    {
        string path = Path.Combine(root, name);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllBytes(path, bytes);
    }

    private static byte[] Assembly(string name, Version version)
    {
        var builder = new PersistedAssemblyBuilder(new AssemblyName(name) { Version = version }, typeof(object).Assembly);
        builder.DefineDynamicModule(name);
        using var stream = new MemoryStream();
        builder.Save(stream);
        return stream.ToArray();
    }

    private static string Text(ZipArchive zip, string name)
    {
        using var reader = new StreamReader(zip.GetEntry(name)!.Open());
        return reader.ReadToEnd();
    }

    [Fact]
    public void The_zip_holds_the_loader_and_the_updater_without_derived_files()
    {
        var package = LoaderPackage.Build(Inputs, _output);

        using var zip = ZipFile.OpenRead(_output);
        var names = zip.Entries.Select(entry => entry.FullName).ToArray();
        Assert.Equal(new[]
        {
            "MelonLoader/Dependencies/Il2CppAssemblyGenerator/Config.cfg",
            "MelonLoader/Dependencies/Il2CppAssemblyGenerator/Cpp2IL/Cpp2IL.exe",
            "MelonLoader/Documentation/LICENSE.md",
            "MelonLoader/PocketCompendium/PocketCompendium.UpdateCore.dll",
            "MelonLoader/PocketCompendium/loader.json",
            "MelonLoader/net35/MelonLoader.dll",
            "MelonLoader/net472/MelonLoader.dll",
            "MelonLoader/net6/MelonLoader.dll",
            "Mods/FieldDefaultValueHookFix.dll",
            "Plugins/PocketCompendiumUpdater.dll",
            "README.txt",
            "Source/Cpp2IL-patches/0001.patch",
            "Source/Licenses/ancient-kingdoms-mods-LICENSE.txt",
            "Source/README.txt",
            "version.dll",
        }, names);
        Assert.Equal(2, package.Build);
        Assert.Contains("GameAssemblyHash = \"\"", Text(zip, "MelonLoader/Dependencies/Il2CppAssemblyGenerator/Config.cfg"));
        Assert.Contains("1. Get the Files", Text(zip, "README.txt"));
    }

    [Fact]
    public void The_same_inputs_make_the_same_zip()
    {
        string first = LoaderPackage.Build(Inputs, _output).Sha256;
        string second = LoaderPackage.Build(Inputs, _output).Sha256;

        Assert.Equal(first, second);
    }

    [Fact]
    public void A_build_that_does_not_list_the_install_is_refused()
    {
        Write(_repo, "loader/loader.json", """{ "build": 2, "metadata": [113], "unity": ["6000.8"] }""");

        var refusal = Assert.Throws<InvalidDataException>(() => LoaderPackage.Build(Inputs, _output));
        Assert.Contains("metadata 112", refusal.Message);
        Assert.False(File.Exists(_output));
    }

    [Fact]
    public void Another_melonloader_is_refused()
    {
        Write(_game, "MelonLoader/net6/MelonLoader.dll", Assembly("MelonLoader", new Version(0, 7, 4, 0)));

        Assert.Throws<InvalidDataException>(() => LoaderPackage.Build(Inputs, _output));
    }

    [Fact]
    public void The_generator_config_is_reset_for_a_fresh_install()
    {
        string reset = LoaderPackage.ResetGeneratorConfig(
            "[Il2CppAssemblyGenerator]\nGameAssemblyHash = \"ABC\"\nUnityVersion = \"6000.7.0\"\nDumperVersion = \"2022.1.0-pre-release.21\"\nOldFiles = [ \"a.dll\", \"b.dll\" ]\n");

        Assert.Equal(
            "[Il2CppAssemblyGenerator]\nGameAssemblyHash = \"\"\nUnityVersion = \"\"\nDumperVersion = \"2022.1.0-pre-release.21\"\nOldFiles = []\n",
            reset);
    }

    [Fact]
    public void The_readme_numbers_the_steps_and_wraps_lists_and_notes()
    {
        string readme = InstallReadme.Render(
            "Title\n\n{install}\n\nEnd.\n",
            "## Open the Game Folder\n\nClose the game.\n\n- the MelonLoader folder\n- version.dll\n\n- Mac with CrossOver: in CrossOver, click Open C: Drive on the game's bottle, then open Program Files (x86), Steam, steamapps, common, Ancient Kingdoms.\n- Steam Deck: set `version=n,b`.\n\n## Start\n\nStart it.\n\n---\n\nDon't run the installer.\n");

        Assert.Equal(string.Join("\r\n",
            "Title",
            "",
            "1. Open the Game Folder",
            "",
            "   Close the game.",
            "",
            "   - the MelonLoader folder",
            "",
            "   - version.dll",
            "",
            "   - Mac with CrossOver: in CrossOver, click Open C: Drive on the game's",
            "     bottle, then open Program Files (x86), Steam, steamapps, common, Ancient",
            "     Kingdoms.",
            "",
            "   - Steam Deck: set version=n,b.",
            "",
            "2. Start",
            "",
            "   Start it.",
            "",
            "Don't run the installer.",
            "",
            "End.",
            ""), readme);
    }
}
