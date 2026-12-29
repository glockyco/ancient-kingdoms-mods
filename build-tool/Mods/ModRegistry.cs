using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.RegularExpressions;
using AncientKingdomsMods.Shared;

namespace BuildTool.Mods;

/// <summary>
/// The mods the website offers and what changed in each version, from <c>website/mod-downloads.json</c>.
/// A release is a tag named after the mod's id and its version, such as pocket-compendium-v1.0.1.
/// </summary>
internal static partial class ModRegistry
{
    // The loader's id in the mod list, which the update code looks for.
    public const string LoaderId = "melonloader";

    private const int SchemaVersion = 1;

    public static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true,
    };

    public static string PathIn(string repoRoot) => Path.Combine(repoRoot, "website", "mod-downloads.json");

    public static DownloadConfig Load(string repoRoot)
    {
        var path = PathIn(repoRoot);
        if (!File.Exists(path))
            throw new InvalidDataException($"Configuration file not found at {path}.");

        return ParseConfig(File.ReadAllText(path));
    }

    public static DownloadConfig ParseConfig(string json)
    {
        var config = JsonSerializer.Deserialize<DownloadConfig>(json, JsonOptions)
            ?? throw new InvalidDataException("Configuration is empty.");
        ValidateConfig(config);
        return config;
    }

    /// <summary>The version a tag of this mod names, or null for a tag of something else.</summary>
    public static Version? VersionOf(DownloadMod mod, string tag) =>
        tag.StartsWith($"{mod.Id}-v", StringComparison.Ordinal)
        && ReleaseVersionPattern().IsMatch(tag[(mod.Id.Length + 2)..])
        && Version.TryParse(tag[(mod.Id.Length + 2)..], out var version)
            ? version
            : null;

    public static List<RegistryRelease>? SelectReleases(DownloadMod mod, string publishedVersion)
    {
        if (mod.Releases is null)
            return null;

        var version = ParseReleaseVersion(publishedVersion);
        if (!mod.Releases.Any(release => release.Version == publishedVersion))
            throw new InvalidDataException(
                $"Mod '{mod.Id}' has no release changes for version {publishedVersion}. Add it to website/mod-downloads.json.");

        return mod.Releases.Where(release => ParseReleaseVersion(release.Version) <= version).ToList();
    }

    /// <summary>The version a player sees in game, which the DLL itself names.</summary>
    public static string ReadVersion(string path)
    {
        var fileName = Path.GetFileName(path);
        try
        {
            return MelonInfoReader.Version(path)
                ?? throw new InvalidDataException($"{fileName} names no version in a MelonInfo attribute.");
        }
        catch (BadImageFormatException ex)
        {
            throw new InvalidDataException($"{fileName} is not a .NET assembly: {ex.Message}");
        }
    }

    private static void ValidateConfig(DownloadConfig config)
    {
        if (config.SchemaVersion != SchemaVersion)
            throw new InvalidDataException($"Unsupported schemaVersion {config.SchemaVersion}.");
        if (config.Mods is not { Count: > 0 })
            throw new InvalidDataException("At least one mod must be configured.");

        var ids = new HashSet<string>(StringComparer.Ordinal);
        var projects = new HashSet<string>(StringComparer.Ordinal);
        foreach (var mod in config.Mods)
        {
            if (!DownloadIdPattern().IsMatch(mod.Id))
                throw new InvalidDataException($"Mod id '{mod.Id}' must use lowercase letters, digits, and single hyphens.");
            if (string.IsNullOrWhiteSpace(mod.Project) ||
                mod.Project is "." or ".." ||
                mod.Project.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
                mod.Project.Contains('/') ||
                mod.Project.Contains('\\'))
                throw new InvalidDataException($"Project '{mod.Project}' is not a valid project name.");
            if (string.IsNullOrWhiteSpace(mod.Name))
                throw new InvalidDataException($"Mod '{mod.Id}' needs a name.");
            if (string.IsNullOrWhiteSpace(mod.Description))
                throw new InvalidDataException($"Mod '{mod.Id}' needs a description.");
            if (mod.Id == LoaderId)
                throw new InvalidDataException($"Mod id '{LoaderId}' belongs to the loader, which loader/release.json describes.");
            if (!ids.Add(mod.Id))
                throw new InvalidDataException($"Duplicate mod id '{mod.Id}'.");
            if (!projects.Add(mod.Project))
                throw new InvalidDataException($"Duplicate project '{mod.Project}'.");
            if (mod.Releases is not null)
            {
                Version? previous = null;
                DateOnly? previousDate = null;
                foreach (var release in mod.Releases)
                {
                    if (release is null)
                        throw new InvalidDataException($"Mod '{mod.Id}' has a null release.");
                    var version = ParseReleaseVersion(release.Version);
                    if (previous is not null && version >= previous)
                        throw new InvalidDataException($"Mod '{mod.Id}' releases must have unique versions in descending order.");
                    if (release.Changes is not { Count: > 0 } || release.Changes.Any(string.IsNullOrWhiteSpace))
                        throw new InvalidDataException($"Mod '{mod.Id}' release {release.Version} needs at least one non-blank change.");
                    // The website's changelog shows the date, so a newer release can't be dated before an older one.
                    if (release.Date is null || !DateOnly.TryParseExact(release.Date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
                        throw new InvalidDataException($"Mod '{mod.Id}' release {release.Version} needs a date as YYYY-MM-DD.");
                    if (previousDate is not null && date > previousDate)
                        throw new InvalidDataException($"Mod '{mod.Id}' release {release.Version} is dated after the newer release above it.");
                    previous = version;
                    previousDate = date;
                }
            }
        }
    }

    private static Version ParseReleaseVersion(string version)
    {
        if (version is null || !ReleaseVersionPattern().IsMatch(version) || !Version.TryParse(version, out var parsed))
            throw new InvalidDataException($"Release version '{version}' must be major.minor.patch.");
        return parsed;
    }

    [GeneratedRegex("^[a-z0-9]+(?:-[a-z0-9]+)*$", RegexOptions.CultureInvariant)]
    private static partial Regex DownloadIdPattern();

    [GeneratedRegex(@"\A(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\z", RegexOptions.CultureInvariant)]
    private static partial Regex ReleaseVersionPattern();
}

internal sealed record DownloadConfig(int SchemaVersion, List<DownloadMod> Mods);

internal sealed record DownloadMod(
    string Id,
    string Project,
    string Name,
    string Description,
    List<RegistryRelease>? Releases = null);

internal sealed record RegistryRelease(string Version, List<string> Changes, string? Date = null);
