#nullable disable
using System;
using System.IO;

namespace PocketCompendium.Core.Settings;

/// <summary>
/// Clears a damaged <c>MelonPreferences.cfg</c> out of the way. MelonLoader reads the file before it
/// loads mods. When it can't read it, it saves no setting in that session and leaves the file, so the
/// next start fails the same way. Every mod keeps its settings there, so the file is kept.
/// </summary>
internal static class DamagedSettings
{
    /// <summary>Renames the file when it doesn't parse, and returns its new name, or null when it stays.</summary>
    /// <param name="parse">The parser MelonLoader reads the file with, which throws for a damaged one.</param>
    public static string SetAside(string file, Func<string, object> parse)
    {
        if (!File.Exists(file)) return null;
        try
        {
            parse(file);
            return null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // Another program holds the file, which says nothing about its content.
            return null;
        }
        catch (Exception)
        {
            string kept = file + ".damaged";
            for (int number = 2; File.Exists(kept); number++) kept = file + ".damaged" + number;
            File.Move(file, kept);
            return Path.GetFileName(kept);
        }
    }
}
