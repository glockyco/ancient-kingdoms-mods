using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using BuildTool.Abstractions;
using BuildTool.Commands;
using BuildTool.References;
using Xunit;

namespace BuildTool.Tests;

public sealed class BuildReleaseCommandTests : IDisposable
{
    private readonly string _root = Directory.CreateTempSubdirectory().FullName;
    private readonly FakeProcessRunner _runner = new();

    public BuildReleaseCommandTests()
    {
        ModFixture.WriteRegistry(_root, "BossTracker", "boss-tracker", "Boss Tracker", """
            [
              {"version":"2.3.5","changes":["Later."],"date":"2026-01-03"},
              {"version":"2.3.4","changes":["One.","Two."],"date":"2026-01-02"},
              {"version":"2.3.3","changes":["Older."],"date":"2026-01-01"}
            ]
            """);
        var references = GameReferences.DirectoryIn(_root);
        Directory.CreateDirectory(references);
        new GameReferences("0.1.2.3", "").Save(references);
        _runner.Enqueue((_, _) =>
        {
            var output = Path.Combine(_root, "mods", "BossTracker", "bin", "Release", "net6.0");
            Directory.CreateDirectory(output);
            File.Copy(ModFixture.BuiltMod, Path.Combine(output, "BossTracker.dll"));
            return Task.FromResult(new ProcessResult(0, "", "", default));
        });
    }

    public void Dispose() => Directory.Delete(_root, recursive: true);

    [Fact]
    public async Task WritesTheDllWithOnlyTheNotesOfItsVersion()
    {
        Assert.Equal(0, await RunAsync("boss-tracker-v2.3.4"));

        Assert.Equal(File.ReadAllBytes(ModFixture.BuiltMod), File.ReadAllBytes(Path.Combine(Output, "BossTracker.dll")));
        Assert.Equal("Boss Tracker 2.3.4", File.ReadAllText(Path.Combine(Output, BuildReleaseCommand.TitleFile)));
        var notes = File.ReadAllText(Path.Combine(Output, BuildReleaseCommand.NotesFile));
        Assert.StartsWith("- One.\n- Two.\n\nBuilt for game version 0.1.2.3.", notes);
        Assert.Contains("-p:ContinuousIntegrationBuild=true", _runner.Calls.Single().Arguments);
    }

    [Theory]
    [InlineData("boss-tracker-v2.3.5")] // the DLL names 2.3.4
    [InlineData("boss-tracker-v2.4.0")] // no changes listed
    [InlineData("boss-tracker-2.3.4")]
    [InlineData("other-mod-v2.3.4")]
    public async Task RefusesATagThatDoesNotFitTheMod(string tag)
    {
        Assert.NotEqual(0, await RunAsync(tag));
        Assert.False(Directory.Exists(Output));
    }

    private string Output => Path.Combine(_root, "out");

    private Task<int> RunAsync(string tag) =>
        new BuildReleaseCommand(_root, _runner).RunAsync(
            new BuildReleaseCommand.Settings { Tag = tag, Output = Output }, TestContext.Current.CancellationToken);
}
