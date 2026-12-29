using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using BuildTool.Commands;
using BuildTool.Loader;
using BuildTool.Mods;
using Xunit;

namespace BuildTool.Tests;

public sealed class LoaderReleaseTests : IDisposable
{
    private readonly string _root = Directory.CreateTempSubdirectory("loader-release-").FullName;

    public void Dispose() => Directory.Delete(_root, recursive: true);

    private static LoaderRelease Release() => LoaderRelease.Of(
        new LoaderPackageResult("/out/AncientKingdoms-MelonLoader-Unity6000.7.zip", 2, 40, new string('a', 64)),
        "0.7.3", new[] { 112 }, new[] { "6000.7" }, "melonloader-build-2");

    [Fact]
    public void A_release_points_at_its_asset_and_survives_a_save()
    {
        var release = Release();
        string path = Path.Combine(_root, LoaderRelease.FileName);

        release.Save(path);
        var loaded = LoaderRelease.Load(path)!;

        Assert.Equal("https://github.com/glockyco/ancient-kingdoms-mods/releases/download/melonloader-build-2/AncientKingdoms-MelonLoader-Unity6000.7.zip", loaded.Url);
        Assert.Equal(release.Build, loaded.Build);
        Assert.Equal(release.Metadata, loaded.Metadata);
        Assert.Equal(release.Unity, loaded.Unity);
        Assert.Null(LoaderRelease.Load(Path.Combine(_root, "missing.json")));
    }

    [Fact]
    public void A_release_elsewhere_or_without_a_hash_is_refused()
    {
        string path = Path.Combine(_root, LoaderRelease.FileName);

        Assert.Throws<InvalidDataException>(() => (Release() with { Url = "https://example.com/loader.zip" }).Save(path));
        Assert.Throws<InvalidDataException>(() => (Release() with { Sha256 = "abc" }).Save(path));
        Assert.Throws<InvalidDataException>(() => (Release() with { Unity = new[] { "6000.7.0" } }).Save(path));
    }

    [Fact]
    public void The_listed_loader_keeps_every_field_older_updaters_read()
    {
        string json = PublishModsCommand.SerializeManifest(new List<PublishModsCommand.PublishedMod> { PublishModsCommand.Listed(Release()) });

        using var manifest = JsonDocument.Parse(json);
        var entry = manifest.RootElement.GetProperty("mods")[0];
        Assert.Equal("melonloader", entry.GetProperty("id").GetString());
        Assert.Equal("0.7.3", entry.GetProperty("version").GetString());
        Assert.Equal(Release().Url, entry.GetProperty("downloadPath").GetString());
        Assert.Equal(40, entry.GetProperty("sizeBytes").GetInt64());
        Assert.Equal(new string('a', 64), entry.GetProperty("sha256").GetString());
        Assert.Equal(2, entry.GetProperty("build").GetInt32());
        Assert.Equal(112, entry.GetProperty("metadata")[0].GetInt32());
        Assert.Equal("6000.7", entry.GetProperty("unity")[0].GetString());
        Assert.False(entry.TryGetProperty("releases", out _));
    }

    [Fact]
    public void A_mod_may_not_take_the_loader_id()
    {
        Assert.Throws<InvalidDataException>(() => ModRegistry.ParseConfig(
            """{ "schemaVersion": 1, "mods": [ { "id": "melonloader", "project": "Loader", "name": "Loader", "description": "Loads." } ] }"""));
    }
}
