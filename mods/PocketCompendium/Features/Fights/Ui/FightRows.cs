using System.Collections.Generic;
using System.Text;
using PocketCompendium.Core.Text;
using PocketCompendium.Core.Ui;
using PocketCompendium.Features.Fights.Model;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Features.Fights.Ui;

/// <summary>The number columns of one view, right to left from the window's edge.</summary>
internal sealed class FightColumns
{
    public const float Edge = 10f;

    private const float Share = 42f;
    private const float PerSecond = 58f;
    private const float Total = 70f;
    private const float Average = 56f;
    private const float Hits = 40f;

    public static readonly string[] Damage = { "Hits", "Average", "Total", "Per sec.", "Share" };
    public static readonly string[] Healing = { "Heals", "Wasted", "Total", "Per sec.", "Share" };
    private static readonly float[] Widths = { Hits, Average, Total, PerSecond, Share };

    /// <summary>Where the names end.</summary>
    public static float NameEnd(float width) => width - Edge - Hits - Average - Total - PerSecond - Share;

    public static void Place(Label[] labels, float width, float height)
    {
        float x = NameEnd(width);
        for (int index = 0; index < labels.Length; index++)
        {
            HudFactory.TopLeft(labels[index].Rect, x, 0f, Widths[index], height);
            x += Widths[index];
        }
    }

    public static Label[] Labels(Transform parent, float size, bool numbers)
    {
        var labels = new Label[Widths.Length];
        for (int index = 0; index < labels.Length; index++)
            labels[index] = HudFactory.Label("column", parent, size, Theme.Muted, Align.Right, monospaced: numbers);
        return labels;
    }
}

/// <summary>A row of the window's list. Rows are kept and filled again on each change.</summary>
internal abstract class FightRow
{
    protected FightRow(Transform parent, string name, bool clickable)
    {
        Background = HudFactory.Box(name, parent, Color.clear);
        Background.raycastTarget = true;
        Rect = Background.rectTransform;
        Clickable = clickable;
    }

    protected Image Background { get; }
    protected bool Clickable { get; }
    protected virtual Color Resting => Color.clear;
    public RectTransform Rect { get; }

    public void SetActive(bool active)
    {
        if (Rect.gameObject.activeSelf != active) Rect.gameObject.SetActive(active);
    }

    /// <summary>Updates the hover look and reports a click.</summary>
    public bool Update(bool inView)
    {
        if (!Clickable || !Rect.gameObject.activeSelf) return false;
        bool hovered = inView && Pointer.Over(Rect);
        Background.color = hovered ? Theme.Hover : Resting;
        return hovered && Pointer.Clicked(Rect);
    }
}

/// <summary>One person: their bar, when they died, and their sums. A click opens their skills.</summary>
internal sealed class PersonRow : FightRow
{
    public const float Height = 27f;
    private const float NameLeft = 24f;

    private readonly Image _bar;
    private readonly Image _arrow;
    private readonly Label _name;
    private readonly Label[] _columns;
    private readonly HoverText _tooltip;

    public PersonRow(Transform parent) : base(parent, "person", clickable: true)
    {
        _bar = HudFactory.Box("bar", Rect, Color.clear);
        _arrow = HudFactory.Tinted("arrow", Rect, Shapes.Triangle, Theme.Text);
        _arrow.rectTransform.anchorMin = _arrow.rectTransform.anchorMax = new Vector2(0f, 0.5f);
        _arrow.rectTransform.pivot = new Vector2(0.5f, 0.5f);
        _arrow.rectTransform.sizeDelta = new Vector2(8f, 8f);
        _arrow.rectTransform.anchoredPosition = new Vector2(14f, 0f);
        _name = HudFactory.Label("name", Rect, 13f, Theme.Text, Align.Left, bold: true);
        _columns = FightColumns.Labels(Rect, 13f, numbers: true);
        // Grey doesn't read on the bars.
        foreach (var column in _columns) column.Color = Theme.Text;
        _tooltip = new HoverText(Rect);
    }

    public string PersonId { get; private set; }

    public void Set(PersonLine line, bool open, bool opens, long highest, double length, Tally tally, bool all, float width)
    {
        PersonId = line.Person.Id;
        _bar.color = FightLook.ClassBar(line.Person.ClassName);
        HudFactory.TopLeft(_bar, 0f, 0f, highest > 0 ? Mathf.Round(width * line.Amount / highest) : 0f, Height - 1f);
        _arrow.enabled = opens;
        _arrow.rectTransform.localRotation = Quaternion.Euler(0f, 0f, open ? 180f : -90f);

        // Both tell about one fight, so the sum of all fights has neither.
        string state = line.DiedAt is { } died ? "  <color=#FF7A66><size=92%>died at " + FightText.Clock(died) + "</size></color>"
            : line.Left ? "  <color=#A3B0BF><size=92%>left</size></color>" : "";
        _name.Value = line.Person.Name + state;
        HudFactory.TopLeft(_name.Rect, NameLeft, 0f, FightColumns.NameEnd(width) - NameLeft + 40f, Height);

        _columns[0].Value = "";
        _columns[1].Value = tally == Tally.Healing && line.Wasted > 0 ? FightText.Number(line.Wasted) : "";
        _columns[2].Value = FightText.Number(line.Amount);
        _columns[3].Value = FightText.Number(line.PerSecond);
        _columns[4].Value = FightText.Percent(line.Portion);
        FightColumns.Place(_columns, width, Height);

        _tooltip.Text = "<b>" + line.Person.Name + "</b>\n" +
                        (all ? "Per second, all fights: " : "Per second, whole fight: ") + FightText.Number(line.PerSecond) +
                        "\nPer second while alive: " + FightText.Number(line.PerSecondAlive) +
                        "\nAlive: " + FightText.Clock(line.AliveSeconds) + " of " + FightText.Clock(length);
    }
}

/// <summary>One skill under an opened person.</summary>
internal sealed class SkillRow : FightRow
{
    public const float Height = 26f;
    private const float IconSize = 20f;
    private const float IconLeft = 24f;

    private readonly Image _icon;
    private readonly Label _name;
    private readonly Label[] _columns;
    private readonly HoverText _tooltip;

    public SkillRow(Transform parent) : base(parent, "skill", clickable: false)
    {
        Background.color = Theme.GroupBg;
        _icon = HudFactory.Icon("icon", Rect, null);
        HudFactory.TopLeft(_icon, IconLeft, (Height - IconSize) / 2f, IconSize, IconSize);
        _name = HudFactory.Label("name", Rect, 12.5f, Theme.Text, Align.Left);
        _columns = FightColumns.Labels(Rect, 12.5f, numbers: true);
        _columns[2].Color = Theme.Text;
        _tooltip = new HoverText(Rect);
    }

    public void Set(SkillLine line, Tally tally, FightLook look, float width)
    {
        var sum = line.Sum;
        var icon = look.Icon(line.Cause);
        _icon.sprite = icon;
        _icon.enabled = icon != null;
        float left = icon != null ? IconLeft + IconSize + 6f : IconLeft;
        bool heal = tally == Tally.Healing;
        _name.LocalizedValue = tally == Tally.Taken ? look.NameFrom(line.Cause, line.Foe, heal) : look.Name(line.Cause, line.Foe, heal);
        HudFactory.TopLeft(_name.Rect, left, 0f, FightColumns.NameEnd(width) - left + 8f, Height);

        _columns[0].Value = FightText.Number(sum.Hits);
        _columns[1].Value = heal ? sum.Wasted > 0 ? FightText.Number(sum.Wasted) : "" : FightText.Number((double)sum.Amount / sum.Hits);
        _columns[2].Value = FightText.Number(sum.Amount);
        _columns[3].Value = FightText.Number(line.PerSecond);
        _columns[4].Value = FightText.Percent(line.Portion);
        FightColumns.Place(_columns, width, Height);

        var text = new StringBuilder("<b>").Append(look.Name(line.Cause, line.Foe, heal)).Append("</b>");
        if (tally == Tally.Taken)
        {
            if (line.Foe != null) text.Append("\nFrom ").Append(GameText.EntityName(line.Foe));
            text.Append('\n').Append(FightLook.Kind(line.Cause.Kind)).Append(line.Cause.OverTime ? " damage over time" : " damage");
        }
        else if (line.Cause.OverTime) text.Append(heal ? "\nHealing over time" : "\nDamage over time");
        text.Append(heal ? "\nHighest heal: " : "\nHighest hit: ").Append(FightText.Number(sum.Highest));
        if (sum.Criticals > 0) text.Append("\nCritical hits: ").Append(FightText.Number(sum.Criticals)).Append(" of ").Append(FightText.Number(sum.Hits));
        _tooltip.Text = text.ToString();
    }
}

/// <summary>One death: who, by what and when. A click opens what led to it.</summary>
internal sealed class DeathRow : FightRow
{
    public const float Height = 27f;

    private readonly Image _arrow;
    private readonly Label _text;
    private readonly Label _when;

    public DeathRow(Transform parent) : base(parent, "death", clickable: true)
    {
        Background.color = Theme.GroupBg;
        _arrow = HudFactory.Tinted("arrow", Rect, Shapes.Triangle, Theme.Text);
        _arrow.rectTransform.anchorMin = _arrow.rectTransform.anchorMax = new Vector2(0f, 0.5f);
        _arrow.rectTransform.pivot = new Vector2(0.5f, 0.5f);
        _arrow.rectTransform.sizeDelta = new Vector2(8f, 8f);
        _arrow.rectTransform.anchoredPosition = new Vector2(14f, 0f);
        _text = HudFactory.Label("text", Rect, 13f, Theme.Text, Align.Left);
        _when = HudFactory.Label("when", Rect, 12.5f, Theme.Muted, Align.Right);
    }

    protected override Color Resting => Theme.GroupBg;
    public Death Death { get; private set; }

    public void Set(Death death, bool open, bool nameFight, float width)
    {
        Death = death;
        _arrow.rectTransform.localRotation = Quaternion.Euler(0f, 0f, open ? 180f : -90f);
        var blow = death.Blow;
        string by = blow == null ? "died"
            : blow.Value.Source != null ? "killed by <color=#F0F4FA>" + GameText.EntityName(blow.Value.Source) + "</color>"
            : blow.Value.Cause.OverTime ? "killed by lingering damage" : "killed by a trap";
        string when = FightText.Clock(death.At);
        _when.LocalizedValue = nameFight && death.Fight != null ? GameText.EntityName(death.Fight) + "  " + when : when;
        float whenWidth = Mathf.Min(width * 0.4f, Mathf.Ceil(_when.PreferredWidth) + 2f);
        _text.LocalizedValue = "<b>" + death.Person.Name + "</b>  <color=#A3B0BF>" + by + "</color>";
        HudFactory.TopLeft(_text.Rect, 24f, 0f, width - 24f - whenWidth - FightColumns.Edge - 8f, Height);
        HudFactory.TopLeft(_when.Rect, width - FightColumns.Edge - whenWidth, 0f, whenWidth, Height);
    }
}

/// <summary>An opened death's sums in a sentence.</summary>
internal sealed class DeathSummaryRow : FightRow
{
    private readonly Label _text;

    public DeathSummaryRow(Transform parent) : base(parent, "summary", clickable: false)
    {
        _text = HudFactory.Label("text", Rect, 12.5f, Theme.Muted, Align.Left);
        _text.Text.textWrappingMode = Il2CppTMPro.TextWrappingModes.Normal;
    }

    /// <summary>Fills the row and returns its height.</summary>
    public float Set(Death death, FightLook look, float width)
    {
        if (death.Moments.Count == 0)
        {
            _text.LocalizedValue = "No hit was seen before this death.";
        }
        else
        {
            var sum = DeathSummary.Of(death);
            string text = FightText.Number(sum.Damage) + " damage in " + FightText.Seconds(sum.Seconds).Replace(" s", " seconds") + ", " +
                          (sum.Healing > 0 ? FightText.Number(sum.Healing) + " healing." : "no healing.");
            if (death.Moments.Count > 1 && sum.Damage > 0)
                text += " " + FightText.Percent(sum.TopPortion) + " from " + look.Name(sum.TopCause, sum.TopSource, false) +
                        (sum.TopSource != null ? " (" + GameText.EntityName(sum.TopSource) + ")." : ".");
            _text.LocalizedValue = text;
        }

        float inner = width - 24f - FightColumns.Edge;
        float height = Mathf.Ceil(_text.Text.GetPreferredValues(_text.Text.text, inner, 0f).y);
        HudFactory.TopLeft(_text.Rect, 24f, 4f, inner, height);
        return height + 10f;
    }
}

/// <summary>One hit or heal before a death, with the health it left.</summary>
internal sealed class MomentRow : FightRow
{
    public const float Height = 26f;
    private const float IconSize = 20f;
    private const float TimeLeft = 24f;
    private const float TimeWidth = 44f;
    private const float BarWidth = 116f;
    private const float AmountWidth = 62f;

    private static readonly Color HealthColor = new(0.60f, 0.16f, 0.16f, 1f);

    private readonly Label _time;
    private readonly Image _icon;
    private readonly Label _name;
    private readonly Label _amount;
    private readonly Image _track;
    private readonly Image _health;
    private readonly Label _left;
    private readonly HoverText _tooltip;

    public MomentRow(Transform parent) : base(parent, "moment", clickable: false)
    {
        _time = HudFactory.Label("time", Rect, 12f, Theme.Muted, Align.Left);
        HudFactory.TopLeft(_time.Rect, TimeLeft, 0f, TimeWidth, Height);
        _icon = HudFactory.Icon("icon", Rect, null);
        HudFactory.TopLeft(_icon, TimeLeft + TimeWidth, (Height - IconSize) / 2f, IconSize, IconSize);
        _name = HudFactory.Label("name", Rect, 12.5f, Theme.Text, Align.Left);
        _amount = HudFactory.Label("amount", Rect, 12.5f, Theme.Text, Align.Right, bold: true, monospaced: true);
        _track = HudFactory.Box("track", Rect, Theme.Track);
        _health = HudFactory.Box("health", _track.rectTransform, HealthColor);
        _left = HudFactory.Label("left", _track.rectTransform, 11.5f, Theme.Text, Align.Center);
        HudFactory.Stretch(_left.Rect, Vector2.zero, Vector2.zero);
        _tooltip = new HoverText(Rect);
    }

    public void Set(DeathStep step, double end, bool last, FightLook look, float width)
    {
        var moment = step.Last;
        _time.Value = last ? "Death" : FightText.Seconds(end - step.First.At);
        var icon = look.Icon(moment.Cause);
        _icon.sprite = icon;
        _icon.enabled = icon != null;
        float nameLeft = TimeLeft + TimeWidth + (icon != null ? IconSize + 6f : 0f);
        float barLeft = width - FightColumns.Edge - BarWidth;
        float amountLeft = barLeft - 8f - AmountWidth;
        // A heal's source is the healer, whose name is a character's and needs no translation.
        string name = moment.Heal && moment.Source != null
            ? look.Name(moment.Cause, null, true) + "  <color=#A3B0BF>" + moment.Source + "</color>"
            : look.NameFrom(moment.Cause, moment.Source, moment.Heal);
        _name.LocalizedValue = step.Count > 1 ? step.Count + " x " + name : name;
        HudFactory.TopLeft(_name.Rect, nameLeft, 0f, amountLeft - nameLeft, Height);

        _amount.Value = (moment.Heal ? "+" : "-") + FightText.Number(step.Amount);
        _amount.Color = moment.Heal ? FightLook.Gain : FightLook.Loss;
        HudFactory.TopLeft(_amount.Rect, amountLeft, 0f, AmountWidth, Height);

        HudFactory.TopLeft(_track, barLeft, 5f, BarWidth, Height - 10f);
        float portion = moment.HealthMax > 0 ? Mathf.Clamp01((float)moment.HealthAfter / moment.HealthMax) : 0f;
        HudFactory.TopLeft(_health, 0f, 0f, Mathf.Round(BarWidth * portion), Height - 10f);
        _left.Value = FightText.Number(moment.HealthAfter) + " / " + FightText.Number(moment.HealthMax);

        string text = "<b>" + look.Name(moment.Cause, moment.Source, moment.Heal) + "</b>";
        if (!moment.Heal) text += "\n" + FightLook.Kind(moment.Cause.Kind) + (moment.Cause.OverTime ? " damage over time" : " damage");
        if (step.Count > 1) text += "\n" + step.Count + " times in " + FightText.Seconds(moment.At - step.First.At).Replace(" s", " seconds");
        if (moment.Critical) text += moment.Heal ? "\nCritical heal" : "\nCritical hit";
        _tooltip.Text = text;
    }
}
