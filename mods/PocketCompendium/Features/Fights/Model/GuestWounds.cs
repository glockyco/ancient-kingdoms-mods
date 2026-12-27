using System;
using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>
/// A hit on someone in the group or a heal, as a guest's game receives it. <paramref name="Own"/>
/// marks damage from the person's own skill.
/// </summary>
public readonly record struct SentWound(double At, Foe Foe, Cause Cause, int Amount, bool Heal, bool Critical, bool Own = false);

/// <summary>
/// Works out one person's health after each hit and heal. The game sends the health on its own,
/// before or after the hits it includes, so this counts back from the health once all have arrived.
/// </summary>
public sealed class GuestWounds
{
    private readonly List<SentWound> _arrived = new();

    public void Add(SentWound wound) => _arrived.Add(wound);

    /// <summary>Reports what arrived since the last call, with the health after each.</summary>
    public void Settle(int health, int max, Action<SentWound, int> report)
    {
        if (_arrived.Count == 0) return;
        Span<int> after = _arrived.Count <= 64 ? stackalloc int[_arrived.Count] : new int[_arrived.Count];
        int left = health;
        for (int index = _arrived.Count - 1; index >= 0; index--)
        {
            after[index] = left;
            var wound = _arrived[index];
            left = Math.Clamp(wound.Heal ? left - wound.Amount : left + wound.Amount, 0, max);
        }
        for (int index = 0; index < _arrived.Count; index++) report(_arrived[index], after[index]);
        _arrived.Clear();
    }
}
