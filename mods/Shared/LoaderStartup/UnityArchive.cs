#nullable enable
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text.RegularExpressions;

namespace AncientKingdomsMods.Shared.LoaderStartup;

/// <summary>
/// MelonLoader's Unity dependency archive: the Unity engine assemblies for the game's Unity version, which
/// it downloads from LavaGang's MelonLoader.UnityDependencies releases into
/// <c>Il2CppAssemblyGenerator/UnityDependencies_&lt;version&gt;.zip</c> and skips downloading when that file
/// exists. The game's server build ships the same Unity version as a Mono build, whose
/// <c>server/server_Data/Managed</c> folder holds these assemblies.
/// </summary>
internal static class UnityArchive
{
    // The engine's assemblies, the same kinds of file every MelonLoader.UnityDependencies release holds.
    // UnityEngine.UI.dll is a package the game compiles into its own assemblies, not part of the engine.
    private static readonly Regex EngineAssembly = new(@"^(UnityEngine|UnityEngine\..+Module|Unity\.Scripting)\.dll$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    /// <param name="unityVersion">The version without release type, such as 6000.7.0.</param>
    public static string FileName(string unityVersion) => $"UnityDependencies_{unityVersion}.zip";

    // The engine assemblies in a Managed folder, sorted by name.
    private static IReadOnlyList<string> EngineAssemblies(string managedDirectory) =>
        Directory.EnumerateFiles(managedDirectory, "*.dll")
            .Where(path => EngineAssembly.IsMatch(Path.GetFileName(path)))
            .OrderBy(path => Path.GetFileName(path), StringComparer.OrdinalIgnoreCase)
            .ToList();

    /// <summary>
    /// Writes the archive from a Managed folder, with the assemblies at its root as in a release. It is written
    /// beside its path first, so MelonLoader never finds half an archive.
    /// </summary>
    /// <exception cref="InvalidDataException">The folder holds no engine assemblies.</exception>
    public static void Build(string managedDirectory, string archivePath)
    {
        var assemblies = EngineAssemblies(managedDirectory);
        if (!assemblies.Any(path => string.Equals(Path.GetFileName(path), "UnityEngine.CoreModule.dll", StringComparison.OrdinalIgnoreCase)))
            throw new InvalidDataException($"{managedDirectory} holds no UnityEngine.CoreModule.dll.");

        // An interrupted build leaves its part file, and ZipFile creates no archive over an existing file.
        string part = archivePath + ".part";
        File.Delete(part);
        using (var archive = ZipFile.Open(part, ZipArchiveMode.Create))
        {
            foreach (var assembly in assemblies)
                archive.CreateEntryFromFile(assembly, Path.GetFileName(assembly), CompressionLevel.Optimal);
        }
        File.Move(part, archivePath, overwrite: true);
    }
}
