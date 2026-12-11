using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using AncientKingdomsMods.Shared.LoaderStartup;
using Xunit;

namespace PocketCompendium.Tests.LoaderStartup;

/// <summary>
/// Reads the MelonLoader 0.7.3 package's net6 <c>MelonLoader.dll</c>, the file the loader zip ships, as
/// metadata, so the test needs no game install and runs none of MelonLoader's code.
/// </summary>
public sealed class MelonLoaderInternalsTests : IDisposable
{
    private readonly MetadataLoadContext _context;
    private readonly Assembly _melonLoader;

    public MelonLoaderInternalsTests()
    {
        string melonLoader = Path.Combine(AppContext.BaseDirectory, "MelonLoader-0.7.3", "MelonLoader.dll");
        var runtime = Directory.GetFiles(RuntimeEnvironment.GetRuntimeDirectory(), "*.dll");
        _context = new MetadataLoadContext(new PathAssemblyResolver(runtime.Append(melonLoader)));
        _melonLoader = _context.LoadFromAssemblyPath(melonLoader);
    }

    public void Dispose() => _context.Dispose();

    [Fact]
    public void The_pinned_version_is_the_shipped_melonloader()
    {
        Assert.Equal(MelonLoaderInternals.Pinned, _melonLoader.GetName().Version);
    }

    [Fact]
    public void Its_success_flag_and_offline_setting_are_found()
    {
        Assert.NotNull(MelonLoaderInternals.Success(_melonLoader));
        Assert.NotNull(MelonLoaderInternals.OfflineGeneration(_melonLoader));
    }
}
