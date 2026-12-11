// Oblivious, because Pocket Compendium's game references hide the compiler's nullable attributes.
#nullable disable
using System;
using System.Collections.Immutable;
using System.IO;
using System.Reflection;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;

namespace AncientKingdomsMods.Shared.Updates;

/// <summary>
/// Chooses between the copies of the update code. Pocket Compendium writes one into
/// <c>UserData/PocketCompendium/Updates</c>, and the MelonLoader zip carries one in
/// <c>MelonLoader/PocketCompendium</c>. The one with the higher assembly version runs. The updater plugin
/// compiles this file too, so both choose the same way.
/// </summary>
internal static class UpdateCodeCopies
{
    public const string FileName = "PocketCompendium.UpdateCore.dll";

    /// <summary>The copy with the higher version, the first on a tie, or null when neither is readable.</summary>
    public static string Newer(string first, string second)
    {
        var firstVersion = VersionOf(first);
        var secondVersion = VersionOf(second);
        if (secondVersion != null && (firstVersion == null || secondVersion > firstVersion)) return second;
        return firstVersion != null ? first : null;
    }

    /// <summary>Whether a version is higher than that of every copy that exists and is readable.</summary>
    public static bool IsNewer(Version version, params string[] copies)
    {
        foreach (var copy in copies)
        {
            var installed = VersionOf(copy);
            if (installed != null && version <= installed) return false;
        }
        return true;
    }

    /// <summary>
    /// The assembly version in the file's metadata, read without loading it, or null when the file is
    /// missing or not an assembly.
    /// </summary>
    public static Version VersionOf(string path)
    {
        if (!File.Exists(path)) return null;
        try
        {
            return AssemblyName.GetAssemblyName(path).Version;
        }
        catch (Exception e) when (e is BadImageFormatException or IOException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    /// <summary>The assembly version of update code Pocket Compendium carries as a resource.</summary>
    /// <exception cref="BadImageFormatException">The bytes are not an assembly.</exception>
    public static Version VersionOf(byte[] assembly)
    {
        using var reader = new PEReader(ImmutableArray.Create(assembly));
        if (!reader.HasMetadata) throw new BadImageFormatException("The update code is not an assembly.");
        return reader.GetMetadataReader().GetAssemblyDefinition().Version;
    }
}
