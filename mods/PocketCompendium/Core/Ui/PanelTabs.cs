using System;
using System.Collections.Generic;
using MelonLoader;
using PocketCompendium.Core.Settings;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Core.Ui;

/// <summary>
/// Lets the player combine the panels of the panel menu: a panel dropped onto another becomes a tab
/// beside it, a tab dragged along the row changes its place, and one dragged away becomes a panel of
/// its own again. Only the player's own clicks and drags change which panel shows. The tabs sit in
/// the panel's header in place of its title, so a combined window has one header with every button.
/// </summary>
public static class PanelTabs
{
    private const float TabWidth = 26f;
    private const float Left = 4f;

    // A window is as wide as a whole number of tiles, which the boss list, Gathering and Professions
    // all draw at the same size. The fewest leave room for the tabs, the chosen one's name and the
    // buttons, and with that something to drag the window by.
    private const int TileStep = 50;
    private const int TilePad = 6;
    private const int FewestTiles = 5;
    private const int FewestForManyTabs = 6;
    private const int MostTiles = 10;

    // How far off its row, in canvas units, a pressed tab leaves its group.
    private const float PullDistance = 16f;

    private static readonly PanelGroups Groups = new();
    private static readonly List<PanelToggle> Panels = new();
    private static readonly List<TabStrip> Strips = new();
    private static readonly List<PanelToggle> OpenTabs = new();

    // Panels under the pointer when a drag began. They take the dragged one only after the pointer
    // left them, so nudging a panel that overlaps another doesn't combine the two.
    private static readonly HashSet<PanelToggle> Under = new();

    private static SettingsPage _page;
    private static MelonPreferences_Entry<string[]> _saved;
    private static PanelToggle _dragged;
    private static PanelToggle _target;
    private static PanelToggle _pressed;

    // The panel that showed before the press, which stays when the pressed tab is dragged away.
    private static PanelToggle _shownBefore;
    private static DropMark _mark;

    /// <summary>Reads the saved groups. They live on the page with the settings for every panel.</summary>
    public static void Load(SettingsPage page)
    {
        _page = page;
        _saved = page.Stored("PanelGroups", Array.Empty<string>());
        Groups.Load(_saved.Value);
    }

    internal static void Register(PanelToggle panel) => Panels.Add(panel);

    /// <summary>Whether the panel's tab is the one that shows, or it has no other tabs beside it.</summary>
    public static bool InFront(PanelHost host)
    {
        var panel = Of(host);
        return panel == null || ShownIn(panel) == panel;
    }

    /// <summary>Shows a panel in front of the ones it's combined with.</summary>
    public static void BringForward(PanelHost host)
    {
        if (Groups.BringForward(host.Id)) Save();
    }

    /// <summary>Separates every panel, for the button that resets their places.</summary>
    public static void Reset()
    {
        Groups.Clear();
        Save();
    }

    /// <summary>
    /// Runs before the features: presses on tabs, and a panel or tab being dragged. A tab chosen here
    /// already shows in this frame.
    /// </summary>
    public static void Update(bool inWorld)
    {
        if (!inWorld)
        {
            Stop();
            return;
        }
        UpdateTabs();
        UpdateDrop();
    }

    /// <summary>Runs after the features, which create, show and size their panels: puts each group's tabs on the panel in front.</summary>
    public static void Place()
    {
        int used = 0;
        foreach (var group in Groups.All)
        {
            CollectOpen(group);
            if (OpenTabs.Count < 2) continue;
            var front = ShownIn(OpenTabs[0]);
            if (!front.Host.Visible) continue;
            if (used == Strips.Count) Strips.Add(new TabStrip());
            Strips[used++].Show(OpenTabs, front);
        }
        for (int index = used; index < Strips.Count; index++) Strips[index].Hide();
    }

    /// <summary>Gives a moved panel's place to the ones it's combined with.</summary>
    internal static void SharePlaceOf(PanelHost host) => ForOthers(host, other => other.TakePlaceOf(host));

    /// <summary>Gives a panel's lock to the ones it's combined with, since they move together.</summary>
    internal static void ShareLockOf(PanelHost host) => ForOthers(host, other => other.TakeLockOf(host));

    /// <summary>The width that <paramref name="count"/> tabs take from the header's left edge.</summary>
    public static float RowWidth(int count) => Left + count * TabWidth;

    /// <summary>The width of the window the panel is a tab of.</summary>
    internal static float WidthOf(PanelHost host) => WholeTiles(Groups.Of(host.Id)?.Width ?? 0, CountOf(host));

    internal static void SetWidth(PanelHost host, float width)
    {
        var group = Groups.Of(host.Id);
        int whole = WholeTiles(width, CountOf(host));
        if (group == null || group.Width == whole) return;
        group.Width = whole;
        Save();
    }

    private static int WholeTiles(float width, int tabs) =>
        TilePad + TileStep * Mathf.Clamp(Mathf.RoundToInt((width - TilePad) / TileStep), tabs < 3 ? FewestTiles : FewestForManyTabs, MostTiles);

    /// <summary>How many of the panel's group are open, or 0 when it's alone.</summary>
    internal static int CountOf(PanelHost host)
    {
        var group = Groups.Of(host.Id);
        if (group == null) return 0;
        int open = 0;
        foreach (string id in group.Members)
            if (IsOpen(id))
                open++;
        return open > 1 ? open : 0;
    }

    public static void Destroy()
    {
        foreach (var strip in Strips) strip.Destroy();
        Strips.Clear();
        _mark?.Destroy();
        _mark = null;
        Stop();
    }

    private static void UpdateTabs()
    {
        if (_pressed == null)
        {
            foreach (var strip in Strips)
            {
                var clicked = strip.Update();
                if (clicked == null) continue;
                _pressed = clicked;
                _shownBefore = strip.Front;
                BringForward(clicked.Host);
                break;
            }
            return;
        }

        if (!Pointer.Held)
        {
            _pressed = null;
            return;
        }
        if (_pressed.Host.EffectivelyLocked) return;
        foreach (var strip in Strips)
        {
            if (!strip.Has(_pressed) || !strip.Near(Pointer.Position, PullDistance)) continue;
            var under = strip.TabAt(Pointer.Position);
            if (under == null || under == _pressed) return;
            Groups.MoveTo(_pressed.Host.Id, under.Host.Id);
            Save();
            return;
        }
        var pulled = _pressed;
        var stays = _shownBefore;
        Stop();
        // The panels it leaves are still under the pointer.
        ForOthers(pulled.Host, other => Under.Add(Of(other)));
        Groups.Separate(pulled.Host.Id);
        if (stays != pulled) Groups.BringForward(stays.Host.Id);
        Save();
        pulled.Host.DragFromPointer();
        _dragged = pulled;
    }

    private static void UpdateDrop()
    {
        if (_dragged == null)
        {
            foreach (var panel in Panels)
                if (panel.Host.Dragging)
                    _dragged = panel;
            if (_dragged == null) return;
            Under.Clear();
            foreach (var panel in Panels)
                if (Accepts(panel) && Pointer.Within(panel.Host.Rect))
                    Under.Add(panel);
        }
        else if (!_dragged.Host.Dragging)
        {
            // It closed in the player's hand, such as with its key.
            Stop();
            return;
        }

        if (!Pointer.Held)
        {
            if (_target != null)
            {
                Groups.Combine(_dragged.Host.Id, _target.Host.Id, WholeTiles(_target.Host.Rect.sizeDelta.x, 0));
                Save();
                _dragged.Host.StopDrag();
                SharePlaceOf(_target.Host);
            }
            Stop();
            return;
        }

        _target = null;
        foreach (var panel in Panels)
        {
            if (!Accepts(panel)) continue;
            if (!Pointer.Within(panel.Host.Rect)) Under.Remove(panel);
            else if (!Under.Contains(panel) && (_target == null || panel.Host.Rect.GetSiblingIndex() > _target.Host.Rect.GetSiblingIndex())) _target = panel;
        }
        if (_target == null)
        {
            _mark?.Hide();
            return;
        }
        _mark ??= new DropMark();
        _mark.Show(_target.Host);
    }

    private static bool Accepts(PanelToggle panel) =>
        panel != _dragged && panel.Host.Visible && !panel.Host.EffectivelyLocked;

    /// <summary>Lets go of a pressed tab or dragged panel.</summary>
    internal static void Stop()
    {
        _dragged = null;
        _target = null;
        _pressed = null;
        _shownBefore = null;
        Under.Clear();
        _mark?.Hide();
    }

    private static PanelToggle ShownIn(PanelToggle panel)
    {
        var group = Groups.Of(panel.Host.Id);
        return group == null ? panel : Of(group.Shown(IsOpen)) ?? panel;
    }

    private static void CollectOpen(PanelGroup group)
    {
        OpenTabs.Clear();
        foreach (string id in group.Members)
            if (IsOpen(id))
                OpenTabs.Add(Of(id));
    }

    private static bool IsOpen(string id)
    {
        var panel = Of(id);
        return panel != null && panel.Open;
    }

    private static PanelToggle Of(string id)
    {
        foreach (var panel in Panels)
            if (panel.Host.Id == id)
                return panel;
        return null;
    }

    private static PanelToggle Of(PanelHost host)
    {
        foreach (var panel in Panels)
            if (panel.Host == host)
                return panel;
        return null;
    }

    private static void ForOthers(PanelHost host, Action<PanelHost> act)
    {
        var group = Groups.Of(host.Id);
        if (group == null) return;
        foreach (string id in group.Members)
        {
            var other = Of(id);
            if (other != null && other.Host != host) act(other.Host);
        }
    }

    private static void Save()
    {
        _saved.Value = Groups.Save();
        _page.Save();
    }

    /// <summary>
    /// A group's row of tabs, at the left of the front panel's header. Each tab is an icon and keeps
    /// its place whichever is chosen, and the header's title after them names the chosen one.
    /// </summary>
    private sealed class TabStrip
    {
        private readonly List<TabView> _tabs = new();
        private GameObject _root;
        private RectTransform _rect;
        private Image _end;

        public PanelToggle Front { get; private set; }

        public void Show(List<PanelToggle> panels, PanelToggle front)
        {
            // It sits in the front panel's header, moves with it and goes when the panel is destroyed.
            if (_root == null) Create(front.Host.Header);
            else if (_rect.parent != front.Host.Header) _rect.SetParent(front.Host.Header, false);
            if (!_root.activeSelf) _root.SetActive(true);
            if (Front == front && Holds(panels)) return;
            Front = front;

            for (int index = 0; index < panels.Count; index++)
            {
                if (index == _tabs.Count) _tabs.Add(new TabView(_rect));
                _tabs[index].Set(panels[index], panels[index] == front, Left + index * TabWidth);
            }
            for (int index = panels.Count; index < _tabs.Count; index++) _tabs[index].Clear();

            float width = RowWidth(panels.Count);
            HudFactory.TopLeft(_rect, 0f, PanelChrome.AccentHeight, width, PanelChrome.BarHeight);
            HudFactory.TopLeft(_end, width + 2f, 7f, 1f, PanelChrome.BarHeight - 14f);
        }

        public void Hide()
        {
            Front = null;
            if (_root != null && _root.activeSelf) _root.SetActive(false);
        }

        /// <summary>Updates the hover looks and returns the panel whose tab was pressed, or null.</summary>
        public PanelToggle Update()
        {
            if (Front == null || _root == null) return null;
            PanelToggle pressed = null;
            foreach (var tab in _tabs)
                if (tab.Update())
                    pressed = tab.Panel;
            return pressed;
        }

        public bool Has(PanelToggle panel)
        {
            if (Front == null) return false;
            foreach (var tab in _tabs)
                if (tab.Panel == panel)
                    return true;
            return false;
        }

        /// <summary>Whether a screen point is on the row or at most <paramref name="reach"/> canvas units off it.</summary>
        public bool Near(Vector2 point, float reach)
        {
            Vector2 local = _rect.InverseTransformPoint(point);
            var row = _rect.rect;
            return local.x >= row.xMin - reach && local.x <= row.xMax + reach && local.y >= row.yMin - reach && local.y <= row.yMax + reach;
        }

        /// <summary>The panel whose tab is at a screen point's place along the row, or null.</summary>
        public PanelToggle TabAt(Vector2 point)
        {
            int index = Mathf.FloorToInt((_rect.InverseTransformPoint(point).x - Left) / TabWidth);
            return index >= 0 && index < _tabs.Count ? _tabs[index].Panel : null;
        }

        public void Destroy()
        {
            if (_root != null) UnityEngine.Object.Destroy(_root);
            _root = null;
            Front = null;
            _tabs.Clear();
        }

        private bool Holds(List<PanelToggle> panels)
        {
            for (int index = 0; index < _tabs.Count; index++)
                if (_tabs[index].Panel != (index < panels.Count ? panels[index] : null))
                    return false;
            return _tabs.Count >= panels.Count;
        }

        private void Create(Transform header)
        {
            _tabs.Clear();
            Front = null;
            _root = HudFactory.Rect("panelTabs", header);
            _rect = _root.GetComponent<RectTransform>();
            _end = HudFactory.Box("end", _rect, Theme.Line);
        }
    }

    private sealed class TabView
    {
        private const float IconSize = 15f;

        private readonly Image _fill;
        private readonly Image _line;
        private readonly Image _icon;
        private readonly HoverText _tooltip;
        private bool _front;

        public TabView(Transform parent)
        {
            _fill = HudFactory.Box("tab", parent, Color.clear);
            _fill.raycastTarget = true;
            _icon = HudFactory.Tinted("icon", _fill.transform, null, Theme.Control);
            HudFactory.TopLeft(_icon, (TabWidth - IconSize) / 2f, (PanelChrome.BarHeight - IconSize) / 2f, IconSize, IconSize);
            _line = HudFactory.Box("selected", _fill.transform, Theme.Ready);
            HudFactory.Place(_line, Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 2f));
            _tooltip = new HoverText(_fill.rectTransform);
        }

        public PanelToggle Panel { get; private set; }

        public void Set(PanelToggle panel, bool front, float x)
        {
            if (!_fill.gameObject.activeSelf) _fill.gameObject.SetActive(true);
            Panel = panel;
            _front = front;
            var icon = panel.Icon();
            if (_icon.sprite != icon) _icon.sprite = icon;
            _icon.enabled = icon != null;
            _line.enabled = front;
            _tooltip.Text = "<b>" + panel.Title + "</b>\nDrag it away to separate it.";
            HudFactory.TopLeft(_fill, x, 0f, TabWidth, PanelChrome.BarHeight);
            Look(false);
        }

        public void Clear()
        {
            Panel = null;
            if (_fill.gameObject.activeSelf) _fill.gameObject.SetActive(false);
        }

        public bool Update()
        {
            if (Panel == null) return false;
            bool hovered = Pointer.Over(_fill.rectTransform);
            Look(hovered);
            return hovered && Pointer.Clicked(_fill.rectTransform);
        }

        private void Look(bool hovered)
        {
            _fill.color = _front ? Theme.ReadyBg : hovered ? Theme.Hover : Color.clear;
            _icon.color = _front ? Theme.Ready : hovered ? Theme.Text : Theme.Control;
        }
    }

    /// <summary>Marks the panel that takes the dragged one when the player lets go.</summary>
    private sealed class DropMark
    {
        private const float LabelHeight = 24f;

        private readonly RectTransform _rect;
        private readonly RectTransform _labelBox;

        public DropMark()
        {
            var fill = HudFactory.Box("PC_DropMark", Overlay.Panels, new Color(Theme.Ready.r, Theme.Ready.g, Theme.Ready.b, 0.18f));
            _rect = fill.rectTransform;
            HudFactory.Frame(_rect, Theme.Ready, 2f);
            var box = HudFactory.Box("label", _rect, new Color(Theme.Panel.r, Theme.Panel.g, Theme.Panel.b, 1f));
            _labelBox = box.rectTransform;
            HudFactory.Frame(_labelBox, Theme.Ready, 1f);
            var label = HudFactory.Label("text", _labelBox, 13f, Theme.Ready, Align.Center, bold: true);
            label.Value = "Combine";
            HudFactory.Stretch(label.Rect, Vector2.zero, Vector2.zero);
            _labelBox.anchorMin = _labelBox.anchorMax = _labelBox.pivot = new Vector2(0.5f, 0.5f);
            _labelBox.sizeDelta = new Vector2(Mathf.Ceil(label.PreferredWidth) + 20f, LabelHeight);
        }

        public void Show(PanelHost host)
        {
            var panel = host.Rect;
            _rect.anchorMin = panel.anchorMin;
            _rect.anchorMax = panel.anchorMax;
            _rect.pivot = panel.pivot;
            _rect.anchoredPosition = panel.anchoredPosition;
            _rect.sizeDelta = panel.sizeDelta;
            // Over the dragged panel too, which covers much of the one below it.
            _rect.SetAsLastSibling();
            if (!_rect.gameObject.activeSelf) _rect.gameObject.SetActive(true);
        }

        public void Hide()
        {
            if (_rect != null && _rect.gameObject.activeSelf) _rect.gameObject.SetActive(false);
        }

        public void Destroy()
        {
            if (_rect != null) UnityEngine.Object.Destroy(_rect.gameObject);
        }
    }
}
