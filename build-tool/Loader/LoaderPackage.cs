using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using AncientKingdomsMods.Shared.LoaderStartup;

namespace BuildTool.Loader;

/// <summary>The files a loader zip is made from.</summary>
/// <param name="GamePath">The game install whose MelonLoader loads mods, the source of the loader's files.</param>
/// <param name="RepoRoot">The repository, the source of <c>loader/</c>, the install steps and the hook fix.</param>
/// <param name="Plugin">The built <c>PocketCompendiumUpdater.dll</c>.</param>
/// <param name="UpdateCode">The built <c>PocketCompendium.UpdateCore.dll</c>.</param>
public sealed record LoaderPackageInputs(string GamePath, string RepoRoot, string Plugin, string UpdateCode);

public sealed record LoaderPackageResult(string Path, int Build, long SizeBytes, string Sha256);

/// <summary>
/// Builds the fixed MelonLoader zip that players install. It holds the loader from a game install whose
/// MelonLoader loads mods, without anything derived from the game's code, and adds what the repository
/// keeps for it under <c>loader/</c>: the build's <c>loader.json</c>, the README template and the
/// <c>Source/</c> folder with patches and licences.
/// </summary>
public static class LoaderPackage
{
    // The folders of MelonLoader/ the loader consists of. Logs, Latest.log and Il2CppAssemblies are the
    // install's own.
    private static readonly string[] LoaderFolders = { "Dependencies", "Documentation", "net35", "net472", "net6" };

    private const string GeneratorFolder = "Dependencies/Il2CppAssemblyGenerator/";

    // Entries get one fixed time, so the same inputs make the same zip and the same SHA-256.
    private static readonly DateTimeOffset EntryTime = new(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);

    /// <exception cref="InvalidDataException">An input is missing or doesn't match the install.</exception>
    public static LoaderPackageResult Build(LoaderPackageInputs inputs, string outputPath)
    {
        string loaderDirectory = Path.Combine(inputs.RepoRoot, "loader");
        string melonLoader = Path.Combine(inputs.GamePath, "MelonLoader");
        byte[] loaderJson = Read(Path.Combine(loaderDirectory, LoaderBuild.FileName));
        var build = LoaderBuild.Parse(loaderJson);
        if (build.Cpp2IL == null)
            throw new InvalidDataException($"loader/{LoaderBuild.FileName} doesn't name its Cpp2IL version, and MelonLoader would replace ours after an update.");
        CheckInstall(inputs.GamePath, build);

        var entries = new SortedDictionary<string, Func<byte[]>>(StringComparer.Ordinal)
        {
            ["version.dll"] = () => Read(Path.Combine(inputs.GamePath, "version.dll")),
            ["MelonLoader/PocketCompendium/" + LoaderBuild.FileName] = () => loaderJson,
            ["MelonLoader/PocketCompendium/PocketCompendium.UpdateCore.dll"] = () => Read(inputs.UpdateCode),
            ["Plugins/PocketCompendiumUpdater.dll"] = () => Read(inputs.Plugin),
            ["Mods/FieldDefaultValueHookFix.dll"] = () => Read(Path.Combine(inputs.RepoRoot, "website", "static", "mods", "FieldDefaultValueHookFix.dll")),
            ["README.txt"] = () => Encoding.UTF8.GetBytes(InstallReadme.Render(
                ReadText(Path.Combine(loaderDirectory, "README.txt")),
                ReadText(Path.Combine(inputs.RepoRoot, "mods", "INSTALL.md")))),
            ["Source/Licenses/ancient-kingdoms-mods-LICENSE.txt"] = () => Read(Path.Combine(inputs.RepoRoot, "LICENSE")),
        };
        foreach (var folder in LoaderFolders)
            foreach (var file in Files(Path.Combine(melonLoader, folder)))
            {
                string name = folder + "/" + Relative(Path.Combine(melonLoader, folder), file);
                if (Derived(name)) continue;
                entries["MelonLoader/" + name] = name == GeneratorFolder + "Config.cfg"
                    ? () => Encoding.UTF8.GetBytes(GeneratorConfig.WithCpp2ILVersion(ResetGeneratorConfig(ReadText(file)), build.Cpp2IL!))
                    : () => Read(file);
            }
        foreach (var file in Files(Path.Combine(loaderDirectory, "Source")))
            entries["Source/" + Relative(Path.Combine(loaderDirectory, "Source"), file)] = () => Read(file);

        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(outputPath))!);
        string part = outputPath + ".part";
        using (var archive = ZipFile.Open(part, ZipArchiveMode.Create))
        {
            foreach (var (name, bytes) in entries)
            {
                var entry = archive.CreateEntry(name, CompressionLevel.Optimal);
                entry.LastWriteTime = EntryTime;
                using var stream = entry.Open();
                stream.Write(bytes());
            }
        }
        File.Move(part, outputPath, overwrite: true);

        using var zip = File.OpenRead(outputPath);
        return new LoaderPackageResult(outputPath, build.Number, zip.Length, Convert.ToHexString(SHA256.HashData(zip)).ToLowerInvariant());
    }

    /// <summary>
    /// The generator's state for a fresh install: no game hash, so the first start generates, no Unity
    /// version, so the update code builds the Unity files from the game's server folder, and no old files.
    /// </summary>
    public static string ResetGeneratorConfig(string config)
    {
        string reset = config;
        foreach (var (key, value) in new[] { ("GameAssemblyHash", "\"\""), ("UnityVersion", "\"\""), ("OldFiles", "[]") })
        {
            var line = new Regex($@"^{key}\s*=.*$", RegexOptions.Multiline | RegexOptions.CultureInvariant);
            if (!line.IsMatch(reset)) throw new InvalidDataException($"The generator's Config.cfg has no {key}.");
            reset = line.Replace(reset, $"{key} = {value}");
        }
        return reset;
    }

    // Files the install derived from the game's code or Unity's assemblies, which the zip leaves out.
    private static bool Derived(string name) =>
        name.StartsWith(GeneratorFolder + "UnityDependencies/", StringComparison.Ordinal)
        || name.StartsWith(GeneratorFolder + "Cpp2IL/cpp2il_out/", StringComparison.Ordinal)
        || Regex.IsMatch(name, "^" + Regex.Escape(GeneratorFolder) + @"UnityDependencies_[^/]+\.zip$");

    // A build that doesn't load mods for the install it is packaged from was never tested.
    private static void CheckInstall(string gamePath, LoaderBuild build)
    {
        string data = Path.Combine(gamePath, "ancientkingdoms_Data");
        int? metadata = GameFiles.MetadataVersion(Path.Combine(data, "il2cpp_data", "Metadata", "global-metadata.dat"));
        string? unity = GameFiles.UnityVersion(data);
        if (!build.Supports(metadata, unity))
            throw new InvalidDataException(
                $"loader/{LoaderBuild.FileName} lists metadata {string.Join(", ", build.Metadata)} and Unity {string.Join(", ", build.Unity)}, "
                + $"and the game install has metadata {metadata?.ToString() ?? "unknown"} and Unity {unity ?? "unknown"}.");

        string melonLoader = Path.Combine(gamePath, "MelonLoader", "net6", "MelonLoader.dll");
        if (!File.Exists(melonLoader))
            throw new InvalidDataException($"The game install has no {melonLoader}.");
        var version = AssemblyName.GetAssemblyName(melonLoader).Version;
        if (version != MelonLoaderInternals.Shipped)
            throw new InvalidDataException($"The game install runs MelonLoader {version}, and the loader build ships {MelonLoaderInternals.Shipped}.");
        CheckInternals(melonLoader);

        // This MelonLoader installs no .NET on Windows and looks in this folder before the system's.
        string dotnet = Path.Combine(gamePath, "MelonLoader", "Dependencies", "dotnet");
        if (!Files(dotnet).Any(file => Path.GetFileName(file) == "hostfxr.dll"))
            throw new InvalidDataException($"{dotnet} holds no .NET runtime.");
    }

    // Reads the shipped MelonLoader.dll as metadata, so none of its code runs.
    private static void CheckInternals(string melonLoader)
    {
        var libraries = Directory.GetFiles(RuntimeEnvironment.GetRuntimeDirectory(), "*.dll")
            .Concat(Directory.GetFiles(Path.GetDirectoryName(melonLoader)!, "*.dll"))
            .DistinctBy(Path.GetFileName);
        using var context = new MetadataLoadContext(new PathAssemblyResolver(libraries));
        var assembly = context.LoadFromAssemblyPath(melonLoader);
        if (MelonLoaderInternals.Success(assembly) == null || MelonLoaderInternals.OfflineGeneration(assembly) == null)
            throw new InvalidDataException($"{melonLoader} no longer has the internals the start-up checks change.");
    }

    private static IEnumerable<string> Files(string directory)
    {
        if (!Directory.Exists(directory))
            throw new InvalidDataException($"{directory} is missing.");
        return Directory.EnumerateFiles(directory, "*", SearchOption.AllDirectories);
    }

    private static string Relative(string root, string file) => Path.GetRelativePath(root, file).Replace('\\', '/');

    private static byte[] Read(string path) =>
        File.Exists(path) ? File.ReadAllBytes(path) : throw new InvalidDataException($"{path} is missing.");

    private static string ReadText(string path) => Encoding.UTF8.GetString(Read(path));
}
