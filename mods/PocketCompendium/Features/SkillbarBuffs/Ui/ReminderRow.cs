using System;
using System.Collections.Generic;
using Il2Cpp;
using PocketCompendium.Core.Ui;
using PocketCompendium.Features.SkillbarBuffs.Model;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Features.SkillbarBuffs.Ui;

/// <summary>A reminder without a button on screen.</summary>
internal readonly record struct RowEntry(string Key, Sprite Icon, ButtonLook Look, string Text);

/// <summary>
/// The icons above the skillbar for reminders whose button is not on screen. Dragging an icon
/// moves the row, and a click hides that reminder.
/// </summary>
internal sealed class ReminderRow
{
    private const int MaxIcons = 10;
    // The size of a skillbar button and its icon, so the row looks like more of them.
    private const float SlotSize = 44f;
    private const float IconSize = 36f;
    private const float Step = 48f;
    private const float Padding = 6f;
    // A press that moves further than this many pixels drags the row and is no click.
    private const float ClickSlack = 6f;

    private readonly PanelHost _host;
    private readonly List<Tile> _tiles = new();
    private readonly List<RectTransform> _handles = new();
    private int _count;
    private Tile _pressed;
    private Vector2 _pressedAt;

    private sealed class Tile
    {
        public RectTransform Rect;
        public Image Icon;
        public ButtonMark Mark;
        public HoverText Hover;
        public string Key;
    }

    public ReminderRow(PanelHost host) => _host = host;

    public void Show(IReadOnlyList<RowEntry> entries, UISkillbarSlot slot)
    {
        _count = Math.Min(entries.Count, MaxIcons);
        if (_count == 0)
        {
            Hide();
            return;
        }

        _host.Create();
        _host.SetVisible(true);
        while (_tiles.Count < _count) _tiles.Add(Create(slot));

        _handles.Clear();
        for (int index = 0; index < _tiles.Count; index++)
        {
            var tile = _tiles[index];
            bool shown = index < _count;
            if (tile.Rect.gameObject.activeSelf != shown) tile.Rect.gameObject.SetActive(shown);
            if (!shown) continue;

            var entry = entries[index];
            tile.Key = entry.Key;
            if (tile.Icon.sprite != entry.Icon) tile.Icon.sprite = entry.Icon;
            tile.Mark.Show(entry.Look);
            tile.Hover.Text = entry.Text;
            _handles.Add(tile.Rect);
        }

        _host.SetContentWidth(_count * Step + Padding);
        _host.SetHeight(Step + Padding);
    }

    /// <summary>Handles the pointer and returns the key of a reminder the player clicked away.</summary>
    public string UpdateInput()
    {
        if (_count == 0) return null;
        _host.UpdateGrip();

        if (Pointer.Pressed)
        {
            _pressed = null;
            foreach (var tile in _tiles)
                if (tile.Rect.gameObject.activeSelf && Pointer.Over(tile.Rect))
                    _pressed = tile;
            _pressedAt = Pointer.Position;
        }

        string clicked = null;
        if (_pressed != null && Pointer.Released)
        {
            if ((Pointer.Position - _pressedAt).magnitude <= ClickSlack) clicked = _pressed.Key;
            _pressed = null;
        }

        _host.Update(_handles);
        return clicked;
    }

    public void Hide()
    {
        _count = 0;
        _pressed = null;
        _host.SetVisible(false);
    }

    public void Destroy()
    {
        _count = 0;
        _pressed = null;
        _tiles.Clear();
        _handles.Clear();
        _host.Destroy();
    }

    private Tile Create(UISkillbarSlot slot)
    {
        var holder = HudFactory.Rect("reminder", _host.Rect);
        var rect = HudFactory.TopLeft(holder.transform, Padding + _tiles.Count * Step, Padding, SlotSize, SlotSize);
        // Takes the pointer, so the world behind it doesn't.
        Part(slot, GameAnchors.SkillbarBackground, rect).raycastTarget = true;
        var icon = HudFactory.Icon("icon", rect, null);
        icon.enabled = true;
        const float inset = (SlotSize - IconSize) / 2f;
        HudFactory.Stretch(icon, new Vector2(inset, inset), new Vector2(-inset, -inset));
        Part(slot, GameAnchors.SkillbarFrame, rect);
        return new Tile
        {
            Rect = rect,
            Icon = icon,
            Mark = new ButtonMark(icon.rectTransform),
            Hover = new HoverText(rect),
        };
    }

    // One of the images a skillbar button is made of. Without it the row falls back to a dark square.
    private static Image Part(UISkillbarSlot slot, GameAnchor anchor, Transform parent)
    {
        var child = slot != null ? anchor.In(slot.transform) : null;
        var source = child != null ? child.GetComponent<Image>() : null;
        var part = source != null
            ? HudFactory.Tinted(anchor.Path, parent, source.sprite, source.color)
            : HudFactory.Box(anchor.Path, parent, anchor == GameAnchors.SkillbarFrame ? Color.clear : Theme.IconBg);
        HudFactory.Stretch(part, Vector2.zero, Vector2.zero);
        return part;
    }
}
