#nullable enable
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;

namespace AncientKingdomsMods.Shared.LoaderStartup;

/// <summary>
/// The fixed MelonLoader build an install runs, read from the <c>loader.json</c> the MelonLoader zip
/// carries. It names the IL2CPP metadata versions and the Unity versions, as <c>major.minor</c>, that the
/// build loads mods for, and the version MelonLoader knows its Cpp2IL by.
/// </summary>
internal sealed class LoaderBuild
{
    public const string FileName = "loader.json";

    public LoaderBuild(int number, IReadOnlyList<int> metadata, IReadOnlyList<string> unity, string? cpp2IL = null)
    {
        Number = number;
        Metadata = metadata;
        Unity = unity;
        Cpp2IL = cpp2IL;
    }

    /// <summary>
    /// The zip from before builds declared what they support. It counts as build 0 and loads mods for Unity
    /// 6000.7, the version it was made for, and nothing newer.
    /// </summary>
    public static LoaderBuild Undeclared { get; } = new(0, new[] { 112 }, new[] { "6000.7" });

    public int Number { get; }
    public IReadOnlyList<int> Metadata { get; }
    public IReadOnlyList<string> Unity { get; }

    /// <summary>
    /// The version under which the generator's <c>Config.cfg</c> must list the Cpp2IL the build ships, or
    /// null for a build that doesn't name it. MelonLoader replaces a Cpp2IL listed under another version.
    /// </summary>
    public string? Cpp2IL { get; }

    /// <summary>Whether the build loads mods for the game's metadata version and Unity version, such as 6000.7.0f1.</summary>
    public bool Supports(int? metadataVersion, string? unityVersion) =>
        metadataVersion != null && Metadata.Contains(metadataVersion.Value)
        && unityVersion != null && Unity.Any(minor => unityVersion.StartsWith(minor + ".", StringComparison.Ordinal));

    /// <summary>The build in the file, or <see cref="Undeclared"/> when the file is missing.</summary>
    /// <exception cref="FormatException">The file is not a loader build.</exception>
    /// <exception cref="IOException">The file can't be read.</exception>
    public static LoaderBuild Load(string path) => File.Exists(path) ? Parse(File.ReadAllBytes(path)) : Undeclared;

    /// <exception cref="FormatException">The bytes are not a loader build.</exception>
    public static LoaderBuild Parse(byte[] json)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;
            int number = root.GetProperty("build").GetInt32();
            if (number < 1) throw new FormatException("A loader build number starts at 1.");
            var metadata = root.GetProperty("metadata").EnumerateArray().Select(version => version.GetInt32()).ToArray();
            var unity = root.GetProperty("unity").EnumerateArray().Select(version => version.GetString() ?? "").ToArray();
            if (unity.Any(version => version.Split('.').Length != 2))
                throw new FormatException("Unity versions in a loader build name major.minor, such as 6000.7.");
            string? cpp2IL = root.TryGetProperty("cpp2il", out var named) ? named.GetString() : null;
            return new LoaderBuild(number, metadata, unity, cpp2IL);
        }
        catch (Exception e) when (e is JsonException or KeyNotFoundException or InvalidOperationException)
        {
            throw new FormatException("The loader build has an unexpected shape: " + e.Message, e);
        }
    }
}
