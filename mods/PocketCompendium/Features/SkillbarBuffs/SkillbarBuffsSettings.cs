using PocketCompendium.Core.Settings;
using PocketCompendium.Core.Ui;
using UnityEngine;

namespace PocketCompendium.Features.SkillbarBuffs;

internal enum BuffReminders
{
    Off,
    You,
    Group,
}

/// <summary>How the target frame sets the player's own debuffs apart.</summary>
internal enum OwnDebuffs
{
    Off,
    Frame,
    Beside,
}

/// <summary>What the skillbar and the target frame show, and the row's placement, on the Skillbar buffs page.</summary>
internal sealed class SkillbarBuffsSettings
{
    public SkillbarBuffsSettings(SettingsPage page)
    {
        page.Section("Skillbar");
        TimeLeft = page.Toggle("TimeLeft", true, "Time left",
            "Shows how long each buff or debuff still lasts.");

        page.Section("Reminders");
        Missing = page.Choice("Missing", BuffReminders.Group, "Missing buffs",
            "Highlights buffs on your skillbar that you or your group don't have.",
            (BuffReminders.Off, "Off"), (BuffReminders.You, "You"), (BuffReminders.Group, "Group"));
        Consumables = page.Toggle("Consumables", true, "Food and potions",
            "Reminds you when the buff runs out and you have more.");
        Row = page.Toggle("Row", true, "Row above the skillbar",
            "Shows reminders that have no button on screen. Click one to hide it.");

        page.Section("Target");
        OwnDebuffs = page.Choice("OwnDebuffs", SkillbarBuffs.OwnDebuffs.Frame, "Your debuffs",
            "Puts a gold frame around them, or moves them beside the target.",
            (SkillbarBuffs.OwnDebuffs.Off, "Off"), (SkillbarBuffs.OwnDebuffs.Frame, "Gold frame"), (SkillbarBuffs.OwnDebuffs.Beside, "Beside"));
        FadeOthers = page.Toggle("FadeOthers", false, "Fade others' debuffs",
            "Fades debuffs that others cast on a monster.");

        RowPanel = new PanelHost(page, "Row", PanelResize.Scale,
            new Vector2(0f, 150f), Vector2.zero, Vector2.zero, Vector2.zero, fromBottom: true);
    }

    public ToggleSetting TimeLeft { get; }
    public ChoiceSetting<BuffReminders> Missing { get; }
    public ToggleSetting Consumables { get; }
    public ToggleSetting Row { get; }
    public ChoiceSetting<OwnDebuffs> OwnDebuffs { get; }
    public ToggleSetting FadeOthers { get; }
    public PanelHost RowPanel { get; }
}
