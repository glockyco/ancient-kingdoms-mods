using MelonLoader;
using PocketCompendium.Core.Settings;
using PocketCompendium.Core.Ui;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.Controls;

namespace PocketCompendium.Features.Fights;

/// <summary>How the Fights window opens and where it sits.</summary>
internal sealed class FightsSettings
{
    private readonly SettingsPage _page;

    // F1 to F5 select party members and F10 belongs to the game. F12 is Steam's screenshot key,
    // and F8 opens Pocket Compendium's settings unless the player changed that.
    public enum Key
    {
        None,
        F6,
        F7,
        F9,
        F11,
    }

    public FightsSettings(SettingsPage page)
    {
        _page = page;
        page.Section("Open the window");
        page.Note("Click a name in the game's combat meter, or the book on the minimap.");
        WindowKey = page.Choice("WindowKey", Key.F7, "Key", "Opens and closes the window, except while you type in a text field.",
            (Key.None, "None"), (Key.F6, "F6"), (Key.F7, "F7"), (Key.F9, "F9"), (Key.F11, "F11"));
        DeathButton = page.Toggle("DeathButton", true, "Button after a death",
            "Adds a button to the game's death window that shows what killed you.");

        Shown = page.Stored("Shown", false);
        Large = page.Stored("Large", false);
        Panel = new PanelHost(page, "Panel", PanelResize.Size,
            new Vector2(-684f, 235f), new Vector2(536f, 350f), new Vector2(460f, 200f), new Vector2(760f, 1000f));
    }

    public ChoiceSetting<Key> WindowKey { get; }
    public ToggleSetting DeathButton { get; }

    /// <summary>Whether the window is open.</summary>
    public MelonPreferences_Entry<bool> Shown { get; }

    /// <summary>Whether the window shows everything, or the small list for during a fight.</summary>
    public MelonPreferences_Entry<bool> Large { get; }

    public PanelHost Panel { get; }

    public KeyControl WindowKeyControl
    {
        get
        {
            var keyboard = Keyboard.current;
            if (keyboard == null) return null;
            return WindowKey.Value switch
            {
                Key.F6 => keyboard.f6Key,
                Key.F7 => keyboard.f7Key,
                Key.F9 => keyboard.f9Key,
                Key.F11 => keyboard.f11Key,
                _ => null,
            };
        }
    }

    public void Show(bool shown)
    {
        if (Shown.Value == shown) return;
        Shown.Value = shown;
        Save();
    }

    public void SetLarge(bool large)
    {
        if (Large.Value == large) return;
        Large.Value = large;
        Save();
    }

    public void Save() => _page.Save();
}
