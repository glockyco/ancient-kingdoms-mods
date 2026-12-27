using System;
using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>A hit by someone in the group, as a guest's game receives it.</summary>
public readonly record struct SentHit(double At, Foe Foe, Cause Cause, int Amount, bool Critical);

/// <summary>
/// Finds out how much of each hit landed, for one person. A guest's game receives the whole amount,
/// also where the target had less health left, but the game's meter grows by what landed, in the
/// order of the hits. So the sums match the meter, and the hits say against whom and with what.
/// </summary>
public sealed class GuestHits
{
    // Growth and hit arrive within a few frames of each other. What stays alone longer landed on
    // nobody, such as poison on a corpse, or happened out of sight.
    public const double WaitSeconds = 1.0;

    private readonly List<SentHit> _waiting = new();
    private long _growth;
    private double _grownAt;

    public void Add(SentHit hit) => _waiting.Add(hit);

    /// <summary>Takes what the meter grew by and reports each hit that it settles.</summary>
    public void Grow(double now, long amount, Action<SentHit, int> report)
    {
        if (amount > 0)
        {
            _growth += amount;
            _grownAt = now;
        }
        else if (_growth > 0 && now - _grownAt > WaitSeconds)
        {
            _growth = 0;
        }

        if (_growth > 0 && _waiting.Count > 0) Settle(report);
        _waiting.RemoveAll(hit => now - hit.At > WaitSeconds);
    }

    private void Settle(Action<SentHit, int> report)
    {
        // Hits in a row that add up to the growth settle it, and any before them landed on nobody.
        for (int first = 0; first < _waiting.Count; first++)
        {
            long sum = 0;
            for (int last = first; last < _waiting.Count && sum < _growth; last++)
            {
                sum += _waiting[last].Amount;
                if (sum != _growth) continue;
                for (int index = first; index <= last; index++) report(_waiting[index], _waiting[index].Amount);
                _waiting.RemoveRange(0, last + 1);
                _growth = 0;
                return;
            }
        }

        // Otherwise a hit took the last of its target's health, or some haven't arrived yet.
        int settled = 0;
        while (_growth > 0 && settled < _waiting.Count)
        {
            var hit = _waiting[settled++];
            int landed = (int)Math.Min(hit.Amount, _growth);
            _growth -= landed;
            report(hit, landed);
        }
        _waiting.RemoveRange(0, settled);
    }
}
