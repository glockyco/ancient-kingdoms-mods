using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using BuildTool.Abstractions;
using BuildTool.Commands;
using BuildTool.Game;
using BuildTool.References;
using Xunit;

namespace BuildTool.Tests;

public sealed class UpdateReferencesCommandTests : IDisposable
{
    private readonly string _root = Directory.CreateTempSubdirectory().FullName;
    private readonly FakeProcessRunner _runner = new();

    public UpdateReferencesCommandTests()
    {
        Write("repo/mods/A/A.csproj", """<Reference Include="Assembly-CSharp" HintPath="$(GameReferencesPath)Assembly-CSharp.dll" />""");
        Write("repo/mods/Shared/Game.props", """<Reference Include="0Harmony" HintPath="$(GameReferencesPath)0Harmony.dll" />""");
        Write("repo/lib/game/Unused.dll", "old");
        Write("repo/lib/game/README.md", "kept");
        Write("game/GameAssembly.dll", "game code");
        Write("game/MelonLoader/net6/0Harmony.dll", "harmony");
        Write("game/MelonLoader/Il2CppAssemblies/Assembly-CSharp.dll", "game");
        Write("game/ancientkingdoms_Data/globalgamemanagers", Settings("Ancient Kingdoms", "1.0", "0.10.9.5"));
    }

    public void Dispose() => Directory.Delete(_root, recursive: true);

    [Fact]
    public async Task ReplacesEveryReferenceAndRecordsTheGameVersion()
    {
        WriteGeneratedFrom("game code");
        _runner.Enqueue(new ProcessResult(0, "", "", default));
        _runner.Enqueue(Refasm);
        _runner.Enqueue(Refasm);

        Assert.Equal(0, await RunAsync());

        Assert.Equal(
            new[] { "0Harmony.dll", "Assembly-CSharp.dll", "README.md", "game.json" },
            Directory.GetFiles(References).Select(Path.GetFileName).Order(StringComparer.Ordinal));
        Assert.Equal("names of game", File.ReadAllText(Path.Combine(References, "Assembly-CSharp.dll")));
        Assert.Equal("0.10.9.5", GameReferences.Load(References).GameVersion);
        Assert.Single(Directory.GetDirectories(Path.Combine(_root, "repo", "lib")));
    }

    [Fact]
    public async Task RefusesAssembliesGeneratedFromAnotherGameBuild()
    {
        WriteGeneratedFrom("the version before");

        Assert.NotEqual(0, await RunAsync());

        Assert.Empty(_runner.Calls);
        Assert.Equal("old", File.ReadAllText(Path.Combine(References, "Unused.dll")));
    }

    [Theory]
    [InlineData("1.0")]
    [InlineData("0.10.9.5", "0.10.9.4")]
    public void RefusesAGameWithoutOneVersion(params string[] texts)
    {
        Write("game/ancientkingdoms_Data/globalgamemanagers", Settings(texts));
        Assert.Throws<InvalidDataException>(() => GameVersion.Read(Path.Combine(_root, "game")));
    }

    private string References => Path.Combine(_root, "repo", "lib", "game");

    private Task<int> RunAsync() => new UpdateReferencesCommand(Path.Combine(_root, "repo"), _runner).RunAsync(
        new UpdateReferencesCommand.Settings { Game = Path.Combine(_root, "game") }, TestContext.Current.CancellationToken);

    private static Task<ProcessResult> Refasm(ProcessRequest request, System.Threading.CancellationToken _)
    {
        var output = request.Arguments[^2];
        File.WriteAllText(output, "names of " + File.ReadAllText(request.Arguments[^1]));
        return Task.FromResult(new ProcessResult(0, "", "", default));
    }

    private void WriteGeneratedFrom(string gameAssembly) => Write(
        "game/MelonLoader/Dependencies/Il2CppAssemblyGenerator/Config.cfg",
        $"GameAssemblyHash = \"{Convert.ToHexString(SHA512.HashData(Encoding.UTF8.GetBytes(gameAssembly)))}\"");

    private void Write(string path, string text) => Write(path, Encoding.UTF8.GetBytes(text));

    private void Write(string path, byte[] bytes)
    {
        var full = Path.Combine(_root, path);
        Directory.CreateDirectory(Path.GetDirectoryName(full)!);
        File.WriteAllBytes(full, bytes);
    }

    // Unity writes each text after its length and fills it up to four bytes.
    private static byte[] Settings(params string[] texts)
    {
        using var stream = new MemoryStream();
        using var writer = new BinaryWriter(stream);
        foreach (var text in texts)
        {
            writer.Write(text.Length);
            writer.Write(Encoding.ASCII.GetBytes(text));
            while (stream.Length % 4 != 0) writer.Write((byte)0);
        }

        writer.Write(0);
        return stream.ToArray();
    }
}
