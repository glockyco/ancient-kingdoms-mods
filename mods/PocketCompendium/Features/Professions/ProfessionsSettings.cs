using MelonLoader;
using PocketCompendium.Core.Settings;
using PocketCompendium.Core.Ui;
using UnityEngine;

namespace PocketCompendium.Features.Professions;

internal enum ProfessionStyle
{
    List,
    Compact,
}

/// <summary>The professions panel's style, watched professions and placement, on the Professions page.</summary>
internal sealed class ProfessionsSettings
{
    private readonly SettingsPage _page;

    public ProfessionsSettings(SettingsPage page)
    {
        _page = page;
        page.Section("Look");
        Style = page.Choice("Style", ProfessionStyle.Compact, "Style",
            "Compact shows icons and levels. Its header shows on hover.",
            (ProfessionStyle.List, "List"), (ProfessionStyle.Compact, "Compact"));

        page.Section("Show");
        WatchedOnly = page.Toggle("WatchedOnly", false, "Watched only",
            "Shows only the professions you watch.");
        page.Note("Click a profession in the panel to watch it.");

        Watched = page.Watched("Watched");
        Shown = page.Stored("Shown", true);

        Panel = new PanelHost(page, "Panel", PanelResize.Size,
            new Vector2(693f, -120f), new Vector2(256f, 300f), new Vector2(56f, 80f), new Vector2(520f, 1000f));
    }

    public ChoiceSetting<ProfessionStyle> Style { get; }
    public ToggleSetting WatchedOnly { get; }

    /// <summary>Whether the panel shows, switched in the panel menu.</summary>
    public MelonPreferences_Entry<bool> Shown { get; }

    public PanelHost Panel { get; }

    public WatchedKeys Watched { get; }

    public void Save() => _page.Save();
}
