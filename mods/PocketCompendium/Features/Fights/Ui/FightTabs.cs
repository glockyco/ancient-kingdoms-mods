using PocketCompendium.Core.Ui;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Features.Fights.Ui;

/// <summary>The window's views as a row of tabs, the shown one marked with a gold line.</summary>
internal sealed class FightTabs
{
    public const float Height = 30f;
    private const float Pad = 14f;

    private readonly RectTransform[] _tabs;
    private readonly Image[] _fills;
    private readonly Image[] _lines;
    private readonly Label[] _labels;

    public FightTabs(Transform parent, string[] names)
    {
        Rect = HudFactory.Rect("tabs", parent).GetComponent<RectTransform>();
        var line = HudFactory.Box("line", Rect, Theme.Line);
        HudFactory.Place(line, Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 1f));
        _tabs = new RectTransform[names.Length];
        _fills = new Image[names.Length];
        _lines = new Image[names.Length];
        _labels = new Label[names.Length];
        float x = 0f;
        for (int index = 0; index < names.Length; index++)
        {
            _fills[index] = HudFactory.Box("tab" + names[index], Rect, Color.clear);
            _fills[index].raycastTarget = true;
            _tabs[index] = _fills[index].rectTransform;
            _labels[index] = HudFactory.Label("label", _tabs[index], 13f, Theme.Muted, Align.Center, bold: true);
            _labels[index].Value = names[index];
            HudFactory.Stretch(_labels[index].Rect, Vector2.zero, Vector2.zero);
            float width = Mathf.Ceil(_labels[index].PreferredWidth) + 2f * Pad;
            HudFactory.TopLeft(_tabs[index], x, 0f, width, Height);
            _lines[index] = HudFactory.Box("selected", _tabs[index], Theme.Ready);
            HudFactory.Place(_lines[index], Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 2f));
            x += width;
        }
        Width = x;
    }

    /// <summary>The width all tabs take together.</summary>
    public float Width { get; }

    public RectTransform Rect { get; }

    /// <summary>Updates the looks and returns the clicked tab, or -1.</summary>
    public int Update(int selected)
    {
        int clicked = -1;
        for (int index = 0; index < _tabs.Length; index++)
        {
            bool hovered = Pointer.Over(_tabs[index]);
            bool on = index == selected;
            _fills[index].color = on ? Theme.ReadyBg : hovered ? Theme.Hover : Color.clear;
            _lines[index].enabled = on;
            _labels[index].Color = on ? Theme.Ready : hovered ? Theme.Text : Theme.Muted;
            if (hovered && Pointer.Clicked(_tabs[index])) clicked = index;
        }
        return clicked;
    }
}
