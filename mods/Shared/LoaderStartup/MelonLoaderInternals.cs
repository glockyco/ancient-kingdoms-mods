#nullable enable
using System;
using System.Reflection;

namespace AncientKingdomsMods.Shared.LoaderStartup;

/// <summary>
/// The internals of MelonLoader the start-up checks change, found by name in a loaded
/// <c>MelonLoader.dll</c>. Nothing public can turn generation and mods off for one start or keep the
/// generator offline, so the checks run only on the versions these names were read in.
/// </summary>
internal static class MelonLoaderInternals
{
    /// <summary>The version our loader build ships.</summary>
    public static readonly Version Shipped = new(0, 7, 5, 0);

    // Pocket Compendium brings newer checks to players who still have the loader build before it.
    private static readonly Version Earlier = new(0, 7, 3, 0);

    public static bool Knows(Version? version) => version == Shipped || version == Earlier;

    /// <summary>
    /// <c>MelonLoader.Core._success</c>. <c>Core.Start</c> runs the assembly generator and loads mods only
    /// while it is true, so setting it false before then starts the game without them.
    /// </summary>
    public static FieldInfo? Success(Assembly melonLoader)
    {
        var field = melonLoader.GetType("MelonLoader.Core")?.GetField("_success", BindingFlags.NonPublic | BindingFlags.Static);
        return field?.FieldType.FullName == typeof(bool).FullName ? field : null;
    }

    /// <summary>
    /// <c>LoaderConfig.Current.UnityEngine.ForceOfflineGeneration</c>, whose setter is internal. While it is
    /// true the generator contacts neither MelonLoader's web API nor GitHub.
    /// </summary>
    public static PropertyInfo? OfflineGeneration(Assembly melonLoader)
    {
        var property = melonLoader.GetType("MelonLoader.LoaderConfig+UnityEngineConfig")?.GetProperty("ForceOfflineGeneration", BindingFlags.Public | BindingFlags.Instance);
        return property is { } found && found.PropertyType.FullName == typeof(bool).FullName && found.GetSetMethod(nonPublic: true) != null ? found : null;
    }
}
