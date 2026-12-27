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
/// its own again. Only the player's own clicks
/// and drags change which panel shows.
/// </summary>
public static class PanelTabs
{
    public const float Height = 28f;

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

    /// <summary>The panel's row of tabs, or null while it has none.</summary>
    internal static RectTransform StripOf(PanelHost host)
    {
        foreach (var strip in Strips)
            if (strip.Front != null && strip.Front.Host == host)
                return strip.Rect;
        return null;
    }

    /// <summary>Whether more than one of the panel's group is open, so it has tabs.</summary>
    internal static bool Tabbed(PanelHost host)
    {
        var group = Groups.Of(host.Id);
        if (group == null) return false;
        int open = 0;
        foreach (string id in group.Members)
            if (IsOpen(id))
                open++;
        return open > 1;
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
        Stop();
        // The panels it leaves are still under the pointer.
        ForOthers(pulled.Host, other => Under.Add(Of(other)));
        Groups.Separate(pulled.Host.Id);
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
                if (Accepts(panel) && panel.Host.Hovered)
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
                Groups.Combine(_dragged.Host.Id, _target.Host.Id);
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
            if (!panel.Host.Hovered) Under.Remove(panel);
            else if (!Under.Contains(panel)) _target = panel;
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

    private static void Stop()
    {
        _dragged = null;
        _target = null;
        _pressed = null;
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
    /// A group's row of tabs, above the panel in front. The chosen tab shows its name and the others
    /// only their icon, so four of them fit above the narrow panels.
    /// </summary>
    private sealed class TabStrip
    {
        private readonly List<TabView> _tabs = new();
        private GameObject _root;
        private float _panelWidth;

        public PanelToggle Front { get; private set; }
        public RectTransform Rect { get; private set; }

        public void Show(List<PanelToggle> panels, PanelToggle front)
        {
            // It sits inside the panel in front, moves with it and goes when the panel is destroyed.
            if (_root == null) Create(front.Host.Rect);
            else if (Rect.parent != front.Host.Rect) Rect.SetParent(front.Host.Rect, false);
            if (!_root.activeSelf) _root.SetActive(true);
            float panelWidth = front.Host.Rect.sizeDelta.x;
            if (Front == front && _panelWidth == panelWidth && Holds(panels)) return;
            Front = front;
            _panelWidth = panelWidth;

            float x = 0f;
            for (int index = 0; index < panels.Count; index++)
            {
                if (index == _tabs.Count) _tabs.Add(new TabView(Rect));
                x += _tabs[index].Set(panels[index], panels[index] == front, x);
            }
            for (int index = panels.Count; index < _tabs.Count; index++) _tabs[index].Clear();

            float width = Mathf.Max(x, panelWidth);
            front.Host.TabsWidth = width;
            HudFactory.TopLeft(Rect, 0f, -Height, width, Height);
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
            Vector2 local = Rect.InverseTransformPoint(point);
            var row = Rect.rect;
            return local.x >= row.xMin - reach && local.x <= row.xMax + reach && local.y >= row.yMin - reach && local.y <= row.yMax + reach;
        }

        /// <summary>The panel whose tab is at a screen point's place along the row, or null.</summary>
        public PanelToggle TabAt(Vector2 point)
        {
            float x = Rect.InverseTransformPoint(point).x;
            foreach (var tab in _tabs)
                if (tab.Covers(x))
                    return tab.Panel;
            return null;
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

        private void Create(Transform parent)
        {
            _tabs.Clear();
            Front = null;
            var background = HudFactory.Box("panelTabs", parent, Theme.Header);
            background.raycastTarget = true;
            _root = background.gameObject;
            Rect = background.rectTransform;
            var line = HudFactory.Box("line", Rect, Theme.Line);
            HudFactory.Place(line, Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 1f));
        }
    }

    private sealed class TabView
    {
        private const float IconSize = 15f;
        private const float Pad = 10f;
        private const float Gap = 6f;

        private readonly Image _fill;
        private readonly Image _line;
        private readonly Image _icon;
        private readonly Label _name;
        private readonly HoverText _tooltip;
        private bool _front;

        public TabView(Transform parent)
        {
            _fill = HudFactory.Box("tab", parent, Color.clear);
            _fill.raycastTarget = true;
            _icon = HudFactory.Tinted("icon", _fill.transform, null, Theme.Control);
            HudFactory.TopLeft(_icon, Pad, (Height - IconSize) / 2f, IconSize, IconSize);
            _name = HudFactory.Label("name", _fill.transform, 13f, Theme.Ready, Align.Left, bold: true);
            _line = HudFactory.Box("selected", _fill.transform, Theme.Ready);
            HudFactory.Place(_line, Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 2f));
            _tooltip = new HoverText(_fill.rectTransform);
        }

        public PanelToggle Panel { get; private set; }

        /// <summary>Shows a panel's tab at <paramref name="x"/> and returns the tab's width.</summary>
        public float Set(PanelToggle panel, bool front, float x)
        {
            if (!_fill.gameObject.activeSelf) _fill.gameObject.SetActive(true);
            Panel = panel;
            _front = front;
            var icon = panel.Icon();
            if (_icon.sprite != icon) _icon.sprite = icon;
            _icon.enabled = icon != null;
            _name.SetActive(front);
            _line.enabled = front;
            _tooltip.Text = "<b>" + panel.Title + "</b>\nDrag it away to separate it.";
            float width = 2f * Pad + IconSize;
            if (front)
            {
                _name.Value = panel.Title;
                float name = Mathf.Ceil(_name.PreferredWidth) + 2f;
                HudFactory.TopLeft(_name.Rect, Pad + IconSize + Gap, 0f, name, Height);
                width += Gap + name;
            }
            HudFactory.TopLeft(_fill, x, 0f, width, Height);
            Look(false);
            return width;
        }

        /// <summary>Whether the tab spans <paramref name="x"/>, measured along the row from its left end.</summary>
        public bool Covers(float x)
        {
            var rect = _fill.rectTransform;
            return Panel != null && x >= rect.anchoredPosition.x && x < rect.anchoredPosition.x + rect.sizeDelta.x;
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
            _rect.anchoredPosition = panel.anchoredPosition + new Vector2(0f, host.TabsHeight);
            _rect.sizeDelta = new Vector2(Mathf.Max(panel.sizeDelta.x, host.TabsHeight > 0f ? host.TabsWidth : 0f), panel.sizeDelta.y + host.TabsHeight);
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
