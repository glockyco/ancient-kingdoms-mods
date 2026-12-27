using PocketCompendium.Core.Text;
using PocketCompendium.Core.Ui;
using PocketCompendium.Features.Fights.Game;
using PocketCompendium.Features.Fights.Model;
using UnityEngine;

namespace PocketCompendium.Features.Fights.Ui;

/// <summary>The window's names, icons and colours for skills, damage types and classes.</summary>
internal sealed class FightLook
{
    private const string MutedTag = "#A3B0BF";

    private readonly SkillBook _skills;

    public FightLook(SkillBook skills) => _skills = skills;

    /// <summary>The colour of a class in the game's combat meter, darkened so that white text reads on it.</summary>
    // Source: server-scripts/UICombatMeter.cs:ClassColor.
    public static Color ClassBar(string className)
    {
        Color color = className switch
        {
            "Druid" => new Color32(255, 124, 10, 255),
            "Ranger" => new Color32(170, 211, 114, 255),
            "Wizard" => new Color32(63, 199, 235, 255),
            "Necromancer" => new Color32(135, 136, 238, 255),
            "Cleric" => new Color32(184, 156, 55, 255),
            "Paladin" => new Color32(246, 174, 68, 255),
            "Rogue" => new Color32(163, 48, 201, 255),
            "Warrior" => new Color32(198, 155, 109, 255),
            "Bard" => new Color32(244, 140, 186, 255),
            _ => new Color32(92, 112, 130, 255),
        };
        color.a = 0.36f;
        return color;
    }

    public Sprite Icon(Cause cause)
    {
        var skill = _skills.Find(cause.Skill);
        return skill != null ? skill.image : null;
    }

    /// <summary>
    /// A skill's name in the player's language. Without a skill it's the damage type, or what else
    /// is known about the source.
    /// </summary>
    public string Name(Cause cause, string source, bool heal)
    {
        if (cause.Skill == HostFeed.Thorns) return "Thorns";
        if (cause.Skill != null)
        {
            var skill = _skills.Find(cause.Skill);
            return skill != null ? GameText.SkillName(skill) : cause.Skill;
        }
        if (heal) return "Healing";
        return cause.OverTime ? Kind(cause.Kind) + " over time" : Kind(cause.Kind);
    }

    /// <summary>A skill's name followed by the enemy that used it, dimmed.</summary>
    public string NameFrom(Cause cause, string source, bool heal)
    {
        string name = Name(cause, source, heal);
        string from = source != null ? GameText.EntityName(source) : heal ? null : cause.OverTime ? "lingering" : cause.Skill != null ? null : "trap";
        return from == null ? name : name + "  <color=" + MutedTag + ">" + from + "</color>";
    }

    public static string Kind(DamageKind kind) => kind switch
    {
        DamageKind.Magic => "Magic",
        DamageKind.Poison => "Poison",
        DamageKind.Fire => "Fire",
        DamageKind.Cold => "Cold",
        DamageKind.Disease => "Disease",
        _ => "Physical",
    };

    public static readonly Color Loss = Theme.LevelRed;
    public static readonly Color Gain = Theme.LevelGreen;
}
