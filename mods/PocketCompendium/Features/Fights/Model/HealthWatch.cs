using System;
using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>
/// Follows health for a guest. The game sends a hit's whole amount before the health it leaves, so
/// this counts the hits since the last health received to know what landed and what is left.
/// </summary>
public sealed class HealthWatch
{
    // A target whose health never seems to change, such as one that is healed at once, would
    // otherwise run empty in this count and take no more damage.
    private const double TrustSeconds = 1.0;

    private readonly Dictionary<uint, (int Received, int Change, double At)> _seen = new();

    /// <summary>What a hit of <paramref name="amount"/> took, and the health after it.</summary>
    public (int Landed, int After) Hit(double now, uint id, int received, int amount)
    {
        int before = Before(now, id, received);
        int landed = Math.Clamp(amount, 0, Math.Max(0, before));
        return Keep(now, id, received, before, -landed);
    }

    /// <summary>What a heal of <paramref name="amount"/> gave back, and the health after it.</summary>
    public (int Landed, int After) Heal(double now, uint id, int received, int max, int amount)
    {
        int before = Before(now, id, received);
        int landed = Math.Clamp(amount, 0, Math.Max(0, max - before));
        return Keep(now, id, received, before, landed);
    }

    public void Clear() => _seen.Clear();

    private int Before(double now, uint id, int received) =>
        _seen.TryGetValue(id, out var seen) && seen.Received == received && now - seen.At <= TrustSeconds
            ? received + seen.Change
            : received;

    private (int, int) Keep(double now, uint id, int received, int before, int change)
    {
        int after = before + change;
        _seen[id] = (received, after - received, now);
        return (Math.Abs(change), after);
    }
}
