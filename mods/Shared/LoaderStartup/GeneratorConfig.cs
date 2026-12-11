#nullable enable
using System.IO;
using System.Text.RegularExpressions;

namespace AncientKingdomsMods.Shared.LoaderStartup;

/// <summary>
/// The state MelonLoader's assembly generator keeps in
/// <c>MelonLoader/Dependencies/Il2CppAssemblyGenerator/Config.cfg</c>. It saves the game's hash only after a
/// generation finished, so a hash that differs from the game's means the next start generates.
/// </summary>
internal sealed class GeneratorConfig
{
    private GeneratorConfig(string? gameAssemblyHash, string? unityVersion)
    {
        GameAssemblyHash = gameAssemblyHash;
        UnityVersion = unityVersion;
    }

    /// <summary>The SHA-512 of the <c>GameAssembly.dll</c> the assemblies were generated from, or null.</summary>
    public string? GameAssemblyHash { get; }

    /// <summary>The Unity version, without release type, whose Unity files the generator set up last, or null.</summary>
    public string? UnityVersion { get; }

    public static GeneratorConfig Load(string path) => Parse(File.Exists(path) ? File.ReadAllText(path) : "");

    public static GeneratorConfig Parse(string text) => new(Value(text, "GameAssemblyHash"), Value(text, "UnityVersion"));

    /// <summary>
    /// Empties the saved game hash, so the next start generates again even for the same game build, as it
    /// must after a loader update changed the generator or the runtime it generates for.
    /// </summary>
    public static void ClearGameAssemblyHash(string path)
    {
        if (!File.Exists(path)) return;
        string text = File.ReadAllText(path);
        string cleared = Line("GameAssemblyHash").Replace(text, "GameAssemblyHash = \"\"");
        if (cleared != text) File.WriteAllText(path, cleared);
    }

    private static string? Value(string text, string key)
    {
        var match = Regex.Match(text, $@"^\s*{key}\s*=\s*""(?<value>[^""]*)""\s*$", RegexOptions.Multiline | RegexOptions.CultureInvariant);
        return match.Success && match.Groups["value"].Length > 0 ? match.Groups["value"].Value : null;
    }

    private static Regex Line(string key) => new($@"^\s*{key}\s*=.*$", RegexOptions.Multiline | RegexOptions.CultureInvariant);
}
