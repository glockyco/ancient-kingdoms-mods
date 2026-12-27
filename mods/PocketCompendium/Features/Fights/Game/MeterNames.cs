using System.Collections.Generic;
using Il2Cpp;
using PocketCompendium.Core.Ui;
using UnityEngine;

namespace PocketCompendium.Features.Fights.Game;

/// <summary>
/// Makes the rows of the game's combat meter open the Fights window. The rows also drag the
/// meter, so a click counts on release and only where the pointer didn't move.
/// </summary>
internal sealed class MeterNames
{
    private const float ClickReach = 6f;

    private readonly List<HoverText> _hints = new();
    private UICombatMeter _meter;
    private int _pressed = -1;
    private Vector2 _pressedAt;

    /// <summary>The entity whose row was clicked this frame, or null.</summary>
    public Entity Clicked(out bool healing)
    {
        healing = false;
        bool pressed = Pointer.Pressed;
        if (!pressed && _pressed < 0) return null;
        var meter = UICombatMeter.singleton;
        if (meter == null || meter.panel == null || !meter.panel.gameObject.activeSelf)
        {
            _pressed = -1;
            return null;
        }

        if (pressed)
        {
            _pressed = RowAtPointer(meter);
            _pressedAt = Pointer.Position;
            return null;
        }
        if (_pressed < 0 || !Pointer.Released) return null;

        int row = _pressed;
        _pressed = -1;
        if ((Pointer.Position - _pressedAt).magnitude > ClickReach) return null;
        if (row >= meter.participants.Count || RowAtPointer(meter) != row) return null;
        healing = meter.healingMode;
        return meter.participants[row];
    }

    /// <summary>Puts the hints on the meter's rows once the game has made them.</summary>
    public void Attach()
    {
        var meter = UICombatMeter.singleton;
        if (meter != null && meter.panel != null && meter != _meter) Attach(meter);
    }

    /// <summary>Takes the hints off the rows, which belong to the game.</summary>
    public void Detach()
    {
        foreach (var hint in _hints) hint.Text = null;
        _hints.Clear();
        _meter = null;
        _pressed = -1;
    }

    private void Attach(UICombatMeter meter)
    {
        Detach();
        _meter = meter;
        foreach (var row in meter.rows)
            _hints.Add(new HoverText(row.root.GetComponent<RectTransform>()) { Look = TooltipLook.Game, Text = "Click to see the skills." });
    }

    private static int RowAtPointer(UICombatMeter meter)
    {
        for (int index = 0; index < meter.rows.Count; index++)
            if (Pointer.Over(meter.rows[index].root.GetComponent<RectTransform>()))
                return index;
        return -1;
    }
}
