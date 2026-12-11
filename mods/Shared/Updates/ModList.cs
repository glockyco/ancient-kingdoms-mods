// Oblivious, because Pocket Compendium's game references hide the compiler's nullable attributes.
#nullable disable
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace AncientKingdomsMods.Shared.Updates;

/// <summary>One release of a mod and the changes it brings, as the website's mod list names them.</summary>
internal sealed class Release
{
    public Release(ModVersion version, IReadOnlyList<string> changes)
    {
        Version = version;
        Changes = changes;
    }

    public ModVersion Version { get; }
    public IReadOnlyList<string> Changes { get; }
}

/// <summary>A mod the website publishes.</summary>
internal sealed class ListedMod
{
    public ListedMod(string id, ModVersion version, string downloadPath, long sizeBytes, string sha256, IReadOnlyList<Release> releases)
    {
        Id = id;
        Version = version;
        DownloadPath = downloadPath;
        SizeBytes = sizeBytes;
        Sha256 = sha256;
        Releases = releases;
    }

    public string Id { get; }
    public ModVersion Version { get; }
    public string DownloadPath { get; }
    public long SizeBytes { get; }
    public string Sha256 { get; }
    public IReadOnlyList<Release> Releases { get; }
}

/// <summary>
/// The fixed MelonLoader build the website publishes, a zip whose files replace the installed loader's.
/// Its address is absolute, because the zip is too large for the website and lives in a GitHub release.
/// </summary>
internal sealed class ListedLoader
{
    public ListedLoader(int build, string downloadAddress, long sizeBytes, string sha256, IReadOnlyList<int> metadata, IReadOnlyList<string> unity)
    {
        Build = build;
        DownloadAddress = downloadAddress;
        SizeBytes = sizeBytes;
        Sha256 = sha256;
        Metadata = metadata;
        Unity = unity;
    }

    public int Build { get; }
    public string DownloadAddress { get; }
    public long SizeBytes { get; }
    public string Sha256 { get; }

    /// <summary>The IL2CPP metadata versions the build loads mods for.</summary>
    public IReadOnlyList<int> Metadata { get; }

    /// <summary>The Unity versions, as <c>major.minor</c>, the build loads mods for.</summary>
    public IReadOnlyList<string> Unity { get; }
}

/// <summary>
/// The website's <c>/mods/manifest.json</c>, which <c>build-tool publish-mods</c> writes. Parse it only after
/// <see cref="ListSignature"/> has verified the bytes.
/// </summary>
internal sealed class ModList
{
    public const string PocketCompendiumId = "pocket-compendium";
    public const string LoaderId = "melonloader";

    private ModList(IReadOnlyList<ListedMod> mods, ListedLoader loader)
    {
        Mods = mods;
        Loader = loader;
    }

    /// <summary>
    /// Every entry, the loader's too. The loader's entry keeps the fields every mod has, because Pocket
    /// Compendium 1.6.4 and older read them from every entry and reject a list that lacks one.
    /// </summary>
    public IReadOnlyList<ListedMod> Mods { get; }

    /// <summary>The published loader build, or null when the list names none.</summary>
    public ListedLoader Loader { get; }

    public ListedMod Find(string id) => Mods.FirstOrDefault(mod => mod.Id == id);

    /// <exception cref="FormatException">The bytes are not a mod list.</exception>
    public static ModList Parse(byte[] json)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            var mods = new List<ListedMod>();
            ListedLoader loader = null;
            foreach (var mod in document.RootElement.GetProperty("mods").EnumerateArray())
            {
                var releases = new List<Release>();
                if (mod.TryGetProperty("releases", out var listed))
                    foreach (var release in listed.EnumerateArray())
                        releases.Add(new Release(
                            ModVersion.Parse(release.GetProperty("version").GetString()),
                            release.GetProperty("changes").EnumerateArray().Select(change => change.GetString() ?? "").ToArray()));
                var entry = new ListedMod(
                    mod.GetProperty("id").GetString() ?? "",
                    ModVersion.Parse(mod.GetProperty("version").GetString()),
                    mod.GetProperty("downloadPath").GetString() ?? "",
                    mod.GetProperty("sizeBytes").GetInt64(),
                    mod.GetProperty("sha256").GetString() ?? "",
                    releases);
                mods.Add(entry);
                if (entry.Id == LoaderId) loader = ParseLoader(mod, entry);
            }
            return new ModList(mods, loader);
        }
        catch (Exception e) when (e is JsonException or KeyNotFoundException or InvalidOperationException)
        {
            throw new FormatException("The mod list has an unexpected shape: " + e.Message, e);
        }
    }

    // The loader's own fields. Its address must be absolute HTTPS, because the zip lives off the website.
    private static ListedLoader ParseLoader(JsonElement mod, ListedMod entry)
    {
        if (!Uri.TryCreate(entry.DownloadPath, UriKind.Absolute, out var address) || !Secure(address))
            throw new FormatException($"The loader's address \"{entry.DownloadPath}\" is not an absolute HTTPS address.");
        return new ListedLoader(
            mod.GetProperty("build").GetInt32(),
            entry.DownloadPath,
            entry.SizeBytes,
            entry.Sha256,
            mod.GetProperty("metadata").EnumerateArray().Select(version => version.GetInt32()).ToArray(),
            mod.GetProperty("unity").EnumerateArray().Select(version => version.GetString() ?? "").ToArray());
    }

#if UPDATE_TEST
    // A test build, which also verifies with a test key, downloads from a local test site.
    private static bool Secure(Uri address) => address.Scheme == Uri.UriSchemeHttps || address.IsLoopback;
#else
    private static bool Secure(Uri address) => address.Scheme == Uri.UriSchemeHttps;
#endif
}
