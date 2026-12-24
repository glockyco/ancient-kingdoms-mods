using System;
using System.Collections.Generic;
using Il2Cpp;
using Il2CppTMPro;

namespace PocketCompendium.Core.Text;

/// <summary>
/// The game's own translations and fonts, for text Pocket Compendium shows. Each helper falls back to the
/// text vanilla shows where the game has no translation, so English stays exactly as vanilla
/// prints it. The game selects the language on the title screen and keys its own caches by
/// locale, so callers re-apply text and fonts whenever they redraw, as vanilla does.
/// </summary>
internal static class GameText
{
    private const string English = "en";

    private static List<KeyValuePair<int, string>> _zones;

    public static bool IsEnglish => EntityNameLocalization.LocaleCode == English;

    public static string MonsterName(Monster monster) => monster != null ? monster.LocalizedName() : string.Empty;

    /// <summary>Translates a canonical English entity name, such as a monster's <c>nameEntity</c>.</summary>
    public static string EntityName(string canonical) => EntityNameLocalization.Get(canonical);

    public static string SkillName(ScriptableSkill skill) => skill != null ? skill.LocalizedDisplayName() : string.Empty;

    /// <summary>A <c>Localization_String_Table</c> entry, or <paramref name="fallback"/> when it has none.</summary>
    public static string Term(string key, string fallback) => UITutorial.Localize(key, fallback) ?? fallback;

    public static string Level(int level) => Term("level", "Level") + " " + level;

    public static string FullDurability() => ScriptableItem.LocalizedDurabilityPercent(100);

    /// <summary>A zone's name in the player's language.</summary>
    public static string ZoneName(int zoneId)
    {
        foreach (var zone in Zones())
        {
            if (zone.Key == zoneId)
                return IsEnglish ? zone.Value : ScriptableItem.LocalizedZoneName(zoneId, zone.Value);
        }

        return string.Empty;
    }

    /// <summary>Gives the label the game's Chinese or Japanese font in those languages, and its own font otherwise.</summary>
    public static void ApplyFont(TMP_Text label)
    {
        if (label != null)
            EntityNameLocalization.ApplyFont(label);
    }

    /// <summary>
    /// A Latin font for a label the mod creates. <see cref="ApplyFont"/> remembers a label's first
    /// font as the one to restore outside Chinese and Japanese, so a label must start with a Latin
    /// font even when it is created in a Chinese or Japanese session.
    /// </summary>
    public static TMP_FontAsset LatinFont(TMP_FontAsset candidate)
    {
        var tutorial = UITutorial.singleton;
        var isCjk = candidate != null && tutorial != null &&
                    (candidate == tutorial.jaFont || candidate == tutorial.zhFont);
        return candidate == null || isCjk ? TMP_Settings.defaultFontAsset : candidate;
    }

    /// <summary>The game's zone table, id and English name.</summary>
    internal static List<KeyValuePair<int, string>> Zones()
    {
        if (_zones != null)
            return _zones;

        var zones = new List<KeyValuePair<int, string>>();
        if (ZoneInfo.zones != null)
        {
            foreach (var entry in ZoneInfo.zones)
            {
                if (entry.Value != null && !string.IsNullOrWhiteSpace(entry.Value.name))
                    zones.Add(new KeyValuePair<int, string>(entry.Key, entry.Value.name));
            }
        }

        // ZoneInfo.zones is a static readonly table, so one read serves the session.
        if (zones.Count > 0)
            _zones = zones;
        return zones;
    }
}
