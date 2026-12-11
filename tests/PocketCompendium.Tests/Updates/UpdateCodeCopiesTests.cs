using System;
using System.IO;
using System.Reflection;
using System.Reflection.Emit;
using AncientKingdomsMods.Shared.Updates;
using Xunit;

namespace PocketCompendium.Tests.Updates;

public sealed class UpdateCodeCopiesTests : IDisposable
{
    private readonly string _root = Directory.CreateTempSubdirectory("pc-code-").FullName;
    private readonly string _written;
    private readonly string _zip;

    public UpdateCodeCopiesTests()
    {
        _written = Path.Combine(_root, "UserData", UpdateCodeCopies.FileName);
        _zip = Path.Combine(_root, "MelonLoader", UpdateCodeCopies.FileName);
    }

    public void Dispose() => Directory.Delete(_root, recursive: true);

    // A <Version> of 1.2.0 in a project builds the assembly version 1.2.0.0.
    private static byte[] Assembly(string version)
    {
        var builder = new PersistedAssemblyBuilder(new AssemblyName("PocketCompendium.UpdateCore") { Version = Version.Parse(version + ".0") }, typeof(object).Assembly);
        builder.DefineDynamicModule("PocketCompendium.UpdateCore");
        using var stream = new MemoryStream();
        builder.Save(stream);
        return stream.ToArray();
    }

    private static void Put(string path, string version)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllBytes(path, Assembly(version));
    }

    [Fact]
    public void The_plugin_runs_the_copy_with_the_higher_version()
    {
        Put(_written, "1.1.0");
        Put(_zip, "1.2.0");
        Assert.Equal(_zip, UpdateCodeCopies.Newer(_written, _zip));

        Put(_written, "1.3.0");
        Assert.Equal(_written, UpdateCodeCopies.Newer(_written, _zip));
    }

    [Fact]
    public void A_missing_or_unreadable_copy_leaves_the_other()
    {
        Put(_zip, "1.1.0");
        Assert.Equal(_zip, UpdateCodeCopies.Newer(_written, _zip));

        Directory.CreateDirectory(Path.GetDirectoryName(_written)!);
        File.WriteAllText(_written, "not an assembly");
        Assert.Equal(_zip, UpdateCodeCopies.Newer(_written, _zip));

        File.Delete(_zip);
        Assert.Null(UpdateCodeCopies.Newer(_written, _zip));
    }

    [Fact]
    public void Equal_versions_run_the_written_copy()
    {
        Put(_written, "1.1.0");
        Put(_zip, "1.1.0");

        Assert.Equal(_written, UpdateCodeCopies.Newer(_written, _zip));
    }

    [Fact]
    public void Pocket_Compendium_writes_its_copy_only_when_it_is_newer_than_both()
    {
        var carried = UpdateCodeCopies.VersionOf(Assembly("1.2.0"));
        Assert.Equal(new Version(1, 2, 0, 0), carried);
        Assert.True(UpdateCodeCopies.IsNewer(carried, _written, _zip));

        Put(_written, "1.1.0");
        Assert.True(UpdateCodeCopies.IsNewer(carried, _written, _zip));

        Put(_zip, "1.2.0");
        Assert.False(UpdateCodeCopies.IsNewer(carried, _written, _zip));
    }
}
