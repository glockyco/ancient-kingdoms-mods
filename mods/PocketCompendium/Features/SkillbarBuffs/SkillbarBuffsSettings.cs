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

/// <summary>What the skillbar and the target frame show, and the row's placement, on the Skillbar buffs page.</summary>
internal sealed class SkillbarBuffsSettings
{
    public SkillbarBuffsSettings(SettingsPage page)
    {
        page.Section("Skillbar");
        TimeLeft = page.Toggle("TimeLeft", true, "Time left",
            "Shows on each button how long its effect still lasts.");

        page.Section("Reminders");
        Missing = page.Choice("Missing", BuffReminders.Group, "Missing buffs",
            "Lights up long buffs on your skillbars that you or your group lack.",
            (BuffReminders.Off, "Off"), (BuffReminders.You, "You"), (BuffReminders.Group, "Group"));
        Consumables = page.Toggle("Consumables", true, "Food and potions",
            "Reminds you when one you used ends and you carry another.");
        Row = page.Toggle("Row", true, "Row above the skillbar",
            "Shows reminders whose button is not on screen. Click one to hide it.");

        page.Section("Target");
        OthersSmaller = page.Toggle("OthersSmaller", true, "Shrink others' debuffs",
            "Makes your own debuffs on a monster stand out.");

        RowPanel = new PanelHost(page, "Row", PanelResize.Scale,
            new Vector2(0f, 150f), Vector2.zero, Vector2.zero, Vector2.zero, fromBottom: true);
    }

    public ToggleSetting TimeLeft { get; }
    public ChoiceSetting<BuffReminders> Missing { get; }
    public ToggleSetting Consumables { get; }
    public ToggleSetting Row { get; }
    public ToggleSetting OthersSmaller { get; }
    public PanelHost RowPanel { get; }
}
