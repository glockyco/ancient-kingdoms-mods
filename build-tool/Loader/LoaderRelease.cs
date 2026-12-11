using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace BuildTool.Loader;

/// <summary>
/// The published loader zip, in <c>loader/release.json</c>: where its GitHub release serves it and what the
/// signed mod list says about it. <c>package-loader --release</c> writes it from the zip it built, and
/// <c>publish-mods</c> lists it, so the website's install guide and the update code name the same file.
/// </summary>
public sealed record LoaderRelease(int Build, string Version, string Url, long SizeBytes, string Sha256, IReadOnlyList<int> Metadata, IReadOnlyList<string> Unity)
{
    public const string FileName = "release.json";

    // Release assets of this repository, which is where the zip is published.
    private const string Releases = "https://github.com/glockyco/ancient-kingdoms-mods/releases/download/";

    private static readonly JsonSerializerOptions Json = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase, WriteIndented = true };

    public static LoaderRelease Of(LoaderPackageResult package, string melonLoaderVersion, IReadOnlyList<int> metadata, IReadOnlyList<string> unity, string tag) =>
        new(package.Build, melonLoaderVersion, Releases + Uri.EscapeDataString(tag) + "/" + Uri.EscapeDataString(Path.GetFileName(package.Path)),
            package.SizeBytes, package.Sha256, metadata, unity);

    /// <summary>The release in the file, or null when the repository names none.</summary>
    /// <exception cref="InvalidDataException">The file doesn't describe a release.</exception>
    public static LoaderRelease? Load(string path)
    {
        if (!File.Exists(path)) return null;
        LoaderRelease? release;
        try
        {
            release = JsonSerializer.Deserialize<LoaderRelease>(File.ReadAllText(path), Json);
        }
        catch (JsonException e)
        {
            throw new InvalidDataException($"{path} is not a loader release: {e.Message}", e);
        }
        if (release == null) throw new InvalidDataException($"{path} is empty.");
        release.Validate(path);
        return release;
    }

    public void Save(string path)
    {
        Validate(path);
        File.WriteAllText(path, JsonSerializer.Serialize(this, Json) + Environment.NewLine);
    }

    private void Validate(string path)
    {
        string? problem =
            Build < 0 ? "a negative build number"
            : !Regex.IsMatch(Version ?? "", @"\A\d+\.\d+\.\d+\z") ? $"the MelonLoader version \"{Version}\", which isn't major.minor.patch"
            : !(Url ?? "").StartsWith(Releases, StringComparison.Ordinal) ? $"the address \"{Url}\", which isn't a release of this repository"
            : SizeBytes <= 0 ? "no size"
            : !Regex.IsMatch(Sha256 ?? "", @"\A[0-9a-f]{64}\z") ? "a SHA-256 that isn't 64 lowercase hex digits"
            : Metadata is not { Count: > 0 } ? "no metadata versions"
            : Unity is not { Count: > 0 } || Unity.Any(version => !Regex.IsMatch(version ?? "", @"\A\d+\.\d+\z")) ? "no Unity versions as major.minor"
            : null;
        if (problem != null) throw new InvalidDataException($"{path} names {problem}.");
    }
}
