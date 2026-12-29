using System.Collections.Generic;
using PocketCompendium.Core.Features;
using PocketCompendium.Core.Text;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Core.Ui;

/// <summary>
/// The look of Pocket Compendium's monster panels: a dark background with a faint edge, and a
/// header bar with a gold accent along its top, a title, a count and a row of buttons at the right.
/// The chrome runs the lock and the settings button. The owner adds its own beside them.
/// </summary>
public sealed class PanelChrome
{
    public const float AccentHeight = 2f;
    public const float BarHeight = 30f;
    public const float HeaderHeight = AccentHeight + BarHeight;

    /// <summary>The side of a header button.</summary>
    public const float ButtonSize = 22f;

    private const float ButtonIconSize = 15f;
    private const float ButtonGap = 4f;
    private const float ButtonsRight = 8f;
    private const float TitleSize = 14f;

    // "Professions" then still fits between four tabs and four buttons in the narrowest window.
    private const float TitleSizeBesideTabs = 13f;
    private const float TabsGap = 7f;

    // The empty edge of the leftmost button, which its icon doesn't fill.
    private const float ButtonEdge = 4f;

    private static readonly Color Edge = new(1f, 1f, 1f, 0.07f);

    private readonly PanelHost _host;
    private readonly List<HeaderButton> _buttons = new();
    private Feature _feature;

    /// <param name="host">The panel, if the player can combine it. Its tabs then take the title's place.</param>
    public PanelChrome(RectTransform root, PanelHost host = null)
    {
        _host = host;
        Background = HudFactory.Box("background", root, Theme.Panel);
        HudFactory.Stretch(Background, Vector2.zero, Vector2.zero);
        HudFactory.Frame(Background.transform, Edge, 1f);

        var bar = HudFactory.Box("header", root, Theme.Header);
        Header = bar.rectTransform;
        Header.anchorMin = Header.anchorMax = new Vector2(0f, 1f);
        Header.pivot = new Vector2(0f, 1f);
        bar.raycastTarget = true;

        var accent = HudFactory.Tinted("accent", Header, Shapes.Fade, Theme.Gold);
        accent.type = Image.Type.Simple;
        accent.preserveAspect = false;
        HudFactory.Place(accent, new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(0f, -AccentHeight), Vector2.zero);
        var line = HudFactory.Box("line", Header, Theme.Line);
        HudFactory.Place(line, Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 1f));

        Title = HudFactory.Label("title", Header, TitleSize, Theme.Gold, Align.Left, bold: true);
        Count = HudFactory.Label("count", Header, 12f, Theme.Muted, Align.Left);
        if (host != null) host.Header = Header;
    }

    public Image Background { get; }
    public RectTransform Header { get; }
    public Label Title { get; }
    public Label Count { get; }

    /// <summary>The width the title and the count take, with the header's margins.</summary>
    public float TitleWidth => 10f + Mathf.Ceil(Title.PreferredWidth) + 8f +
                               (Count.PreferredWidth > 0f ? Mathf.Ceil(Count.PreferredWidth) + 8f : 0f);

    /// <summary>The lock from <see cref="AddLock"/>.</summary>
    public HeaderButton Lock { get; private set; }

    /// <summary>The button from <see cref="AddSettings"/>.</summary>
    public HeaderButton Settings { get; private set; }

    /// <summary>The room that <paramref name="count"/> buttons take from the header's right edge.</summary>
    public static float ButtonsWidth(int count) => ButtonsRight + count * (ButtonSize + ButtonGap);

    /// <summary>Adds a button left of the ones before it.</summary>
    /// <param name="tooltip">Its hover text, or null when the owner sets one that changes.</param>
    public HeaderButton AddButton(Sprite icon, string tooltip = null)
    {
        var button = new HeaderButton(Header, icon, ButtonSize, ButtonIconSize) { Tooltip = tooltip };
        PlaceButton(button, _buttons.Count);
        _buttons.Add(button);
        return button;
    }

    /// <summary>Adds the panel's lock, which <see cref="UpdateButtons"/> runs.</summary>
    public void AddLock() => Lock = AddButton(Icons.LockOpen);

    /// <summary>Adds the button that opens <paramref name="feature"/>'s settings, which <see cref="UpdateButtons"/> runs.</summary>
    public void AddSettings(Feature feature)
    {
        _feature = feature;
        Settings = AddButton(Icons.Sliders, SettingsTooltip(feature));
    }

    /// <summary>Moves a button to a place counted from the right edge, for a header whose buttons change.</summary>
    public static void PlaceButton(HeaderButton button, int place)
    {
        var rect = button.Rect;
        rect.anchorMin = rect.anchorMax = new Vector2(1f, 0.5f);
        rect.pivot = new Vector2(1f, 0.5f);
        rect.anchoredPosition = new Vector2(-ButtonsWidth(place), -AccentHeight / 2f);
    }

    /// <summary>Runs the lock and the settings button. Call every frame, once the header shows or hides.</summary>
    public void UpdateButtons()
    {
        if (!HeaderShown) return;

        ShowLockState();
        if (Lock.Update()) PressLock(_host);
        if (Settings.Update()) SettingsWindow.Current?.Open(_feature);
    }

    /// <summary>What a panel's lock does when pressed, in the words of its tooltip.</summary>
    public static string LockTooltip(PanelHost host) => PanelHost.LockAll()
        ? "<b>Panels locked</b>\nEvery panel is locked. Click to turn off Lock all panels in General."
        : host.EffectivelyLocked
            ? "<b>Unlock panel</b>\nAllow dragging from the header and resizing from the corner."
            : "<b>Lock panel</b>\nPrevent dragging and resizing.";

    /// <summary>
    /// Locks or unlocks a panel. Under Lock all the panel's own lock cannot unlock it, so the press
    /// leads to the switch that can.
    /// </summary>
    public static void PressLock(PanelHost host)
    {
        if (PanelHost.LockAll()) SettingsWindow.Current?.OpenLayout();
        else host.Locked = !host.Locked;
    }

    public static string SettingsTooltip(Feature feature) =>
        "<b>Settings</b>\n" + ModText.Name + "'s settings, on the " + feature.Title + " page.";

    /// <summary>Whether the pointer is over the panel or its header, which can lie outside it.</summary>
    public bool PointerOver => Pointer.Over(_host.Rect) || Pointer.Over(Header);

    public bool HeaderShown => Header.gameObject.activeSelf;

    /// <summary>Shows the header at the panel's top, inside it.</summary>
    public void ShowHeaderInside()
    {
        Header.anchoredPosition = Vector2.zero;
        ShowHeader(true);
    }

    /// <summary>
    /// Shows the header outside the panel, over whatever is there, while the pointer is on the panel or
    /// moves it. Call every frame, as the panel can move.
    /// </summary>
    public void ShowHeaderOnHover(bool pointerOver)
    {
        ShowHeader(pointerOver || _host.Moving);
        _host.PlaceOutside(Header);
    }

    private void ShowHeader(bool shown)
    {
        if (HeaderShown == shown) return;
        Header.gameObject.SetActive(shown);
        // The lock can have changed while the header was hidden, such as from another tab.
        if (shown) ShowLockState();
    }

    private void ShowLockState()
    {
        bool locked = _host.EffectivelyLocked;
        Lock.Icon = locked ? Icons.Lock : Icons.LockOpen;
        Lock.Active = locked;
        Lock.Tooltip = LockTooltip(_host);
    }

    /// <summary>
    /// Sizes the header to <paramref name="width"/> and places the title, at most
    /// <paramref name="titleWidth"/> wide, and the count after it. A combined panel has its tabs there,
    /// then the title and the count as far as they fit before <paramref name="controlsWidth"/>, the
    /// room for the buttons on the right. Returns the x after all of it.
    /// </summary>
    public float LayoutHeader(float width, float titleWidth, float controlsWidth = 0f)
    {
        Header.sizeDelta = new Vector2(width, HeaderHeight);
        float x = 10f;
        int tabs = _host != null ? _host.TabCount : 0;
        if (tabs > 0)
        {
            Title.Text.fontSize = TitleSizeBesideTabs;
            x = PanelTabs.RowWidth(tabs) + TabsGap;
            float end = width - controlsWidth + ButtonEdge;
            titleWidth = Mathf.Ceil(Title.PreferredWidth) + 1f;
            bool title = x + titleWidth <= end;
            Title.SetActive(title);
            if (!title) titleWidth = 0f;
            float countLeft = x + titleWidth + 8f;
            Count.SetActive(title && countLeft + Count.PreferredWidth <= end);
            HudFactory.TopLeft(Title.Rect, x, AccentHeight, titleWidth, BarHeight);
            HudFactory.TopLeft(Count.Rect, countLeft, AccentHeight, 50f, BarHeight);
            if (!title) return x;
            return Count.Go.activeSelf && Count.PreferredWidth > 0f ? countLeft + Mathf.Ceil(Count.PreferredWidth) + 8f : countLeft;
        }
        Title.Text.fontSize = TitleSize;
        Title.SetActive(true);
        Count.SetActive(true);
        HudFactory.TopLeft(Title.Rect, x, AccentHeight, titleWidth, BarHeight);
        x += Mathf.Min(titleWidth, Mathf.Ceil(Title.PreferredWidth)) + 8f;
        HudFactory.TopLeft(Count.Rect, x, AccentHeight, 50f, BarHeight);
        return x + (Count.PreferredWidth > 0f ? Mathf.Ceil(Count.PreferredWidth) + 8f : 0f);
    }
}

/// <summary>A button in a panel's header with its hover text.</summary>
public sealed class HeaderButton
{
    private readonly IconButton _button;
    private readonly HoverText _tooltip;

    public HeaderButton(RectTransform header, Sprite icon, float size, float iconSize)
    {
        _button = new IconButton(header, icon, size, iconSize);
        _tooltip = new HoverText(_button.Rect);
    }

    public RectTransform Rect => _button.Rect;

    public Sprite Icon
    {
        set => _button.Icon = value;
    }

    /// <summary>Shows the button as on.</summary>
    public bool Active
    {
        set => _button.Active = value;
    }

    public string Tooltip
    {
        set => _tooltip.Text = value;
    }

    public bool Shown
    {
        set => Rect.gameObject.SetActive(value);
    }

    /// <summary>Updates the hover look and reports a click. A hidden button takes none.</summary>
    public bool Update() => _button.Update();
}
