using System.Collections.Generic;
using PocketCompendium.Core.Ui;
using PocketCompendium.Features.Fights.Model;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Features.Fights.Ui;

/// <summary>
/// The window's small form, which stays open during a fight: everyone's amount per second and
/// share, below a line that says what is counted.
/// </summary>
internal sealed class SmallList
{
    public const float Width = 252f;

    private const float Pad = 8f;
    private const float TopHeight = 24f;
    private const float RowGap = 2f;
    private const float NoteHeight = 24f;

    // More would cover the fight. The large window shows everyone.
    private const int MostRows = 10;

    private readonly RectTransform _root;
    private readonly RectTransform _top;
    private readonly Label _what;
    private readonly Label _length;
    private readonly RectTransform _next;
    private readonly Label _fight;
    private readonly Label _note;
    private readonly List<SmallRow> _rows = new();

    public SmallList(Transform parent)
    {
        _root = HudFactory.Rect("small", parent).GetComponent<RectTransform>();
        var top = HudFactory.Box("top", _root, Color.clear);
        top.raycastTarget = true;
        _top = top.rectTransform;
        _what = HudFactory.Label("what", _top, 12f, Theme.Muted, Align.Left);
        HudFactory.TopLeft(_what.Rect, SmallRow.Inset, 0f, 170f, TopHeight);
        _length = HudFactory.Label("length", _top, 12f, Theme.Muted, Align.Right);
        var next = HudFactory.Tinted("next", _top, Shapes.Triangle, Theme.Muted);
        _next = next.rectTransform;
        _next.anchorMin = _next.anchorMax = new Vector2(0f, 0.5f);
        _next.pivot = new Vector2(0.5f, 0.5f);
        _next.sizeDelta = new Vector2(7f, 7f);
        _next.localRotation = Quaternion.Euler(0f, 0f, -90f);
        _fight = HudFactory.Label("fight", _root, 13f, Theme.Text, Align.Left, bold: true);
        _note = HudFactory.Label("note", _root, 12f, Theme.Muted, Align.Left);
    }

    public void SetActive(bool active)
    {
        if (_root.gameObject.activeSelf != active) _root.gameObject.SetActive(active);
    }

    /// <summary>
    /// Fills the list at <paramref name="top"/> below the panel's top and returns its height.
    /// <paramref name="fight"/> names the fight above everything else, or is null.
    /// </summary>
    public float Fill(Ledger ledger, Tally tally, string fight, float top, float width)
    {
        float y = Pad - 4f;
        _fight.SetActive(fight != null);
        if (fight != null)
        {
            _fight.LocalizedValue = fight;
            HudFactory.TopLeft(_fight.Rect, Pad + SmallRow.Inset, y, width - 2f * (Pad + SmallRow.Inset), TopHeight);
            y += TopHeight - 2f;
        }
        HudFactory.TopLeft(_top, Pad, y, width - 2f * Pad, TopHeight);
        HudFactory.TopLeft(_length.Rect, width - 2f * Pad - SmallRow.Inset - 50f, 0f, 50f, TopHeight);
        _what.Value = tally switch
        {
            Tally.Healing => "Healing per second",
            Tally.Taken => "Damage taken per second",
            _ => "Damage per second",
        };
        // An arrow instead of a tooltip, which would cover the header above the list.
        _next.anchoredPosition = new Vector2(SmallRow.Inset + Mathf.Ceil(_what.PreferredWidth) + 9f, 0f);
        _length.Value = ledger != null ? FightText.Clock(ledger.Length) : "";

        var lines = ledger != null ? FightTable.Rows(ledger, tally, false) : new List<PersonLine>();
        // Someone whose healing was all wasted has a row in the large window only.
        lines.RemoveAll(line => line.Amount == 0);
        int shown = Mathf.Min(lines.Count, MostRows);
        y += TopHeight;
        for (int index = 0; index < shown; index++)
        {
            if (index == _rows.Count) _rows.Add(new SmallRow(_root));
            var row = _rows[index];
            row.SetActive(true);
            row.Set(lines[index], lines[0].Amount, width - 2f * Pad);
            HudFactory.TopLeft(row.Rect, Pad, y, width - 2f * Pad, SmallRow.Height);
            y += SmallRow.Height + RowGap;
        }
        for (int index = shown; index < _rows.Count; index++) _rows[index].SetActive(false);

        string note = ledger == null ? "No fights yet."
            : shown == 0 ? tally switch { Tally.Healing => "No healing yet.", Tally.Taken => "Nobody was hit yet.", _ => "No damage yet." }
            : lines.Count > shown ? "and " + (lines.Count - shown) + " more" : null;
        _note.SetActive(note != null);
        if (note != null)
        {
            _note.Value = note;
            HudFactory.TopLeft(_note.Rect, Pad + SmallRow.Inset, y, width - 2f * (Pad + SmallRow.Inset), NoteHeight);
            y += NoteHeight + RowGap;
        }
        float height = y - RowGap + Pad;
        HudFactory.TopLeft(_root, 0f, top, width, height);
        return height;
    }

    /// <summary>Whether the line above the names was clicked, which switches what is counted.</summary>
    public bool TopClicked()
    {
        bool hovered = Pointer.Over(_top);
        _what.Color = hovered ? Theme.Text : Theme.Muted;
        return hovered && Pointer.Clicked(_top);
    }

    /// <summary>The person whose row was clicked, or null.</summary>
    public string PersonClicked()
    {
        string clicked = null;
        foreach (var row in _rows)
            if (row.Update(true))
                clicked = row.PersonId;
        return clicked;
    }
}

/// <summary>One person in the small list.</summary>
internal sealed class SmallRow : FightRow
{
    public const float Height = 24f;
    public const float Inset = 8f;

    private const float ShareWidth = 42f;
    private const float RateWidth = 58f;

    private readonly Image _bar;
    private readonly Label _name;
    private readonly Label _rate;
    private readonly Label _share;

    public SmallRow(Transform parent) : base(parent, "person", clickable: true)
    {
        Background.color = Theme.GroupBg;
        _bar = HudFactory.Box("bar", Rect, Color.clear);
        _name = HudFactory.Label("name", Rect, 13f, Theme.Text, Align.Left, bold: true);
        _rate = HudFactory.Label("rate", Rect, 13f, Theme.Text, Align.Right, bold: true, monospaced: true);
        _share = HudFactory.Label("share", Rect, 12f, Theme.Text, Align.Right, monospaced: true);
    }

    protected override Color Resting => Theme.GroupBg;
    public string PersonId { get; private set; }

    public void Set(PersonLine line, long highest, float width)
    {
        PersonId = line.Person.Id;
        _bar.color = FightLook.ClassBar(line.Person.ClassName);
        HudFactory.TopLeft(_bar, 0f, 0f, highest > 0 ? Mathf.Round(width * line.Amount / highest) : 0f, Height);
        bool gone = line.DiedAt != null || line.Left;
        _name.Value = line.Person.Name;
        _name.Color = gone ? Theme.Muted : Theme.Text;
        float shareLeft = width - Inset - ShareWidth;
        HudFactory.TopLeft(_name.Rect, Inset, 0f, shareLeft - RateWidth - Inset, Height);
        _rate.Value = FightText.Number(line.PerSecond);
        HudFactory.TopLeft(_rate.Rect, shareLeft - RateWidth, 0f, RateWidth, Height);
        _share.Value = FightText.Percent(line.Portion);
        HudFactory.TopLeft(_share.Rect, shareLeft, 0f, ShareWidth, Height);
    }
}
