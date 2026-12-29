using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using BuildTool.Abstractions;
using BuildTool.Commands;
using Xunit;

namespace BuildTool.Tests;

public sealed class PublishModsCommandTests : IDisposable
{
    private static readonly ProcessResult Ok = new(0, "", "", default);

    private readonly string _root = Directory.CreateTempSubdirectory().FullName;
    private readonly FakeProcessRunner _runner = new();

    public void Dispose() => Directory.Delete(_root, recursive: true);

    [Fact]
    public async Task PublishesTheFileOfTheNewestPublishedRelease()
    {
        ModFixture.WriteRegistry(_root, "BetterBestiary", "better-bestiary", "Better Bestiary");
        var stalePath = Path.Combine(StaticMods, "OldMod.dll");
        Directory.CreateDirectory(StaticMods);
        File.WriteAllText(stalePath, "stale-dll");
        // 2.3.10 waits as a draft, and a tag with a suffix or of another mod is no release of this one.
        _runner.Enqueue(Releases(
            ("better-bestiary-v2.3.10", true),
            ("better-bestiary-v2.3.9-rc", false),
            ("better-bestiary-pro-v9.0.0", false),
            ("better-bestiary-v1.9.9", false),
            ("better-bestiary-v2.3.4", false),
            ("better-bestiary-v2.3.3", false)));
        _runner.Enqueue(Download(ModFixture.BuiltMod));
        _runner.Enqueue(Ok);

        Assert.Equal(0, await RunAsync());

        Assert.All(_runner.Calls, call => Assert.Equal("gh", call.Program));
        Assert.Equal(new[] { "release", "download", "better-bestiary-v2.3.4", "--pattern", "BetterBestiary.dll" }, _runner.Calls[1].Arguments.Take(5));
        Assert.Equal(new[] { "release", "verify-asset", "better-bestiary-v2.3.4" }, _runner.Calls[2].Arguments.Take(3));
        Assert.EndsWith(Path.Combine("2.3.4", "BetterBestiary.dll"), _runner.Calls[2].Arguments[3]);

        var publishedDll = Path.Combine(StaticMods, "BetterBestiary.dll");
        Assert.Equal(File.ReadAllBytes(ModFixture.BuiltMod), File.ReadAllBytes(publishedDll));
        Assert.Equal(File.ReadAllBytes(ModFixture.BuiltMod), File.ReadAllBytes(Path.Combine(StaticMods, "2.3.4", "BetterBestiary.dll")));
        Assert.False(File.Exists(stalePath));

        using var manifest = JsonDocument.Parse(File.ReadAllText(Path.Combine(StaticMods, "manifest.json")));
        Assert.Equal(2, manifest.RootElement.GetProperty("schemaVersion").GetInt32());
        var mod = Assert.Single(manifest.RootElement.GetProperty("mods").EnumerateArray());
        Assert.Equal("better-bestiary", mod.GetProperty("id").GetString());
        Assert.Equal("Better Bestiary", mod.GetProperty("name").GetString());
        Assert.Equal("2.3.4", mod.GetProperty("version").GetString());
        Assert.Equal("BetterBestiary.dll", mod.GetProperty("fileName").GetString());
        Assert.Equal("/mods/2.3.4/BetterBestiary.dll", mod.GetProperty("downloadPath").GetString());
        Assert.Equal(new FileInfo(publishedDll).Length, mod.GetProperty("sizeBytes").GetInt64());
        Assert.Matches("^[0-9a-f]{64}$", mod.GetProperty("sha256").GetString());
        Assert.False(mod.TryGetProperty("releases", out _));
    }

    [Fact]
    public async Task KeepsCurrentDownloadsWhenAModHasOnlyADraft()
    {
        var current = WriteCurrentDownload();
        _runner.Enqueue(Releases(("boss-tracker-v2.3.4", true)));

        Assert.NotEqual(0, await RunAsync());

        Assert.Single(_runner.Calls);
        AssertUntouched(current);
    }

    [Fact]
    public async Task KeepsCurrentDownloadsWhenTheFileNamesAnotherVersion()
    {
        var current = WriteCurrentDownload();
        // 2.3.10 is newer than the 2.3.4 the DLL names, although it sorts first as text.
        _runner.Enqueue(Releases(("boss-tracker-v2.3.10", false), ("boss-tracker-v2.3.4", false)));
        _runner.Enqueue(Download(ModFixture.BuiltMod));
        _runner.Enqueue(Ok);

        Assert.NotEqual(0, await RunAsync());

        Assert.Equal("boss-tracker-v2.3.10", _runner.Calls[1].Arguments[2]);
        AssertUntouched(current);
    }

    [Fact]
    public async Task KeepsCurrentDownloadsWhenGitHubDidNotSignTheFile()
    {
        var current = WriteCurrentDownload();
        _runner.Enqueue(Releases(("boss-tracker-v2.3.4", false)));
        _runner.Enqueue(Download(ModFixture.BuiltMod));
        _runner.Enqueue(new ProcessResult(1, "", "no attestations found", default));

        Assert.NotEqual(0, await RunAsync());

        AssertUntouched(current);
    }

    [Fact]
    public async Task KeepsCurrentDownloadsWhenTheFileIsNoMod()
    {
        var current = WriteCurrentDownload();
        var notAnAssembly = Path.Combine(_root, "not-an-assembly.dll");
        File.WriteAllText(notAnAssembly, "not an assembly");
        _runner.Enqueue(Releases(("boss-tracker-v2.3.4", false)));
        _runner.Enqueue(Download(notAnAssembly));
        _runner.Enqueue(Ok);

        Assert.NotEqual(0, await RunAsync());

        AssertUntouched(current);
    }

    [Fact]
    public async Task KeepsCurrentDownloadsWhenTheNewestReleaseHasNoListedChanges()
    {
        var current = WriteCurrentDownload("""[{"version":"2.3.3","changes":["A change."],"date":"2026-01-01"}]""");
        _runner.Enqueue(Releases(("boss-tracker-v2.3.4", false)));

        Assert.NotEqual(0, await RunAsync());

        Assert.Single(_runner.Calls);
        AssertUntouched(current);
    }

    private string StaticMods => Path.Combine(_root, "website", "static", "mods");

    private Task<int> RunAsync() =>
        new PublishModsCommand(_root, _runner).RunAsync(new PublishModsCommand.Settings(), TestContext.Current.CancellationToken);

    private string WriteCurrentDownload(string releasesJson = "null")
    {
        ModFixture.WriteRegistry(_root, "BossTracker", "boss-tracker", "Boss Tracker", releasesJson);
        var path = Path.Combine(StaticMods, "BossTracker.dll");
        Directory.CreateDirectory(StaticMods);
        File.WriteAllText(path, "current-dll");
        return path;
    }

    private void AssertUntouched(string path)
    {
        Assert.Equal("current-dll", File.ReadAllText(path));
        Assert.Empty(Directory.GetDirectories(Path.Combine(_root, "website", "static"), ".mods-*"));
    }

    private static ProcessResult Releases(params (string Tag, bool Draft)[] releases) =>
        new(0, JsonSerializer.Serialize(releases.Select(release => new { tagName = release.Tag, isDraft = release.Draft })), "", default);

    private static Func<ProcessRequest, CancellationToken, Task<ProcessResult>> Download(string file) =>
        (request, _) =>
        {
            File.Copy(file, Path.Combine(request.Arguments[6], request.Arguments[4]));
            return Task.FromResult(Ok);
        };
}
