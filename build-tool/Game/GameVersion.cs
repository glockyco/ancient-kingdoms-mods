using System;
using System.Buffers.Binary;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;

namespace BuildTool.Game;

/// <summary>Reads the version an installed game names itself, from Unity's player settings.</summary>
public static class GameVersion
{
    private const int LongestVersion = 15;

    public static string Read(string gamePath)
    {
        var path = Path.Combine(gamePath, "ancientkingdoms_Data", "globalgamemanagers");
        if (!File.Exists(path))
            throw new InvalidDataException($"{path} is missing, so the game version is unknown.");

        var versions = Find(File.ReadAllBytes(path));
        return versions.Count == 1
            ? versions[0]
            : throw new InvalidDataException(
                $"{path} holds {versions.Count} texts that look like the game version: {string.Join(", ", versions)}.");
    }

    /// <summary>
    /// The four-part versions in a Unity settings file, where each text follows its length in four bytes.
    /// </summary>
    internal static IReadOnlyList<string> Find(ReadOnlySpan<byte> data)
    {
        var found = new HashSet<string>(StringComparer.Ordinal);
        for (int at = 0; at + 4 < data.Length; at += 4)
        {
            int length = BinaryPrimitives.ReadInt32LittleEndian(data[at..]);
            if (length is < 7 or > LongestVersion || at + 4 + length > data.Length) continue;
            var text = data.Slice(at + 4, length);
            if (text.IndexOfAnyExceptInRange((byte)'.', (byte)'9') >= 0 || text.Contains((byte)'/')) continue;
            var version = Encoding.ASCII.GetString(text);
            if (version.Count(letter => letter == '.') == 3 && Version.TryParse(version, out _)) found.Add(version);
        }

        return found.ToArray();
    }
}
