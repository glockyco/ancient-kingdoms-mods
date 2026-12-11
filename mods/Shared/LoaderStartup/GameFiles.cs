#nullable enable
using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace AncientKingdomsMods.Shared.LoaderStartup;

/// <summary>Reads what the game's files say about its build without loading them.</summary>
internal static class GameFiles
{
    private const uint MetadataMagic = 0xFAB11BAF;

    // A serialized file's header carries the editor version, such as 6000.7.0f1, ended by a zero byte.
    private static readonly Regex SerializedUnityVersion = new(@"(?<version>\d{4,}\.\d+\.\d+[abfpx]\d+)\0", RegexOptions.CultureInvariant);

    /// <summary>The IL2CPP metadata version in <c>global-metadata.dat</c>, or null when the file isn't metadata.</summary>
    public static int? MetadataVersion(string path)
    {
        var header = new byte[8];
        using (var stream = File.OpenRead(path))
        {
            if (stream.Read(header, 0, header.Length) < header.Length) return null;
        }
        if (BitConverter.ToUInt32(header, 0) != MetadataMagic) return null;
        return BitConverter.ToInt32(header, 4);
    }

    /// <summary>The Unity version a data folder's <c>globalgamemanagers</c> names, such as 6000.7.0f1, or null.</summary>
    public static string? UnityVersion(string dataDirectory)
    {
        string path = Path.Combine(dataDirectory, "globalgamemanagers");
        if (!File.Exists(path)) return null;
        var header = new byte[256];
        int read;
        using (var stream = File.OpenRead(path)) read = stream.Read(header, 0, header.Length);
        var match = SerializedUnityVersion.Match(Encoding.ASCII.GetString(header, 0, read));
        return match.Success ? match.Groups["version"].Value : null;
    }

    /// <summary>A Unity version without its release type, such as 6000.7.0, the way MelonLoader names its Unity files.</summary>
    public static string WithoutType(string unityVersion) => Regex.Replace(unityVersion, @"[abfpx]\d+$", "");

    /// <summary>
    /// Changes whenever a DLL in the Mods folder is added, removed or replaced, so that a fixed or removed
    /// mod ends the start-up's safe mode.
    /// </summary>
    public static string ModsFingerprint(string modsDirectory)
    {
        if (!Directory.Exists(modsDirectory)) return "";
        var lines = Directory.EnumerateFiles(modsDirectory, "*.dll")
            .Select(path => new FileInfo(path))
            .OrderBy(file => file.Name, StringComparer.OrdinalIgnoreCase)
            .Select(file => $"{file.Name.ToLowerInvariant()}|{file.Length}|{file.LastWriteTimeUtc.Ticks}");
        using var sha = SHA256.Create();
        return Convert.ToHexString(sha.ComputeHash(Encoding.UTF8.GetBytes(string.Join("\n", lines))));
    }
}
