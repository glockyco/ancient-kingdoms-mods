using System;
using System.Collections.Generic;
using System.Linq;

namespace PocketCompendium.Features.SkillbarBuffs.Model;

/// <summary>
/// Remembers the buffs that were on the player and ended, for food, potions and buffs with a
/// drawback. Players carry those without always wanting them, so only one they used counts.
/// </summary>
public sealed class LapsedBuffs
{
    /// <summary>How long a reminder of a buff that ended stays, once it shows.</summary>
    private const double ShownSeconds = 300.0;

    // An effect that disappears with more than this left was removed. The margin covers the refresh
    // interval and the server's cleanup.
    private const double EarlySeconds = 2.0;

    private readonly Dictionary<string, Effect> _present = new(StringComparer.Ordinal);
    private readonly Dictionary<string, Lapse> _lapsed = new(StringComparer.Ordinal);
    private readonly List<string> _gone = new();

    private sealed class Lapse
    {
        public Effect Effect;
        public bool SwitchedOff;
        public double? ShownAt;
    }

    public bool Any => _lapsed.Count > 0;

    /// <summary>The buffs that ended, with the state they last had.</summary>
    public IEnumerable<Effect> Ended => _lapsed.Values.Select(lapse => lapse.Effect);

    /// <summary>Compares the player's buffs with the last call and remembers those that ended.</summary>
    public void Observe(IReadOnlyList<Effect> effects, double now, bool alive)
    {
        _gone.Clear();
        int removedEarly = 0;
        foreach (var (name, before) in _present)
        {
            if (Holds(effects, name, now)) continue;
            _gone.Add(name);
            if (before.Endless || before.EndsAt - now > EarlySeconds) removedEarly++;
        }

        foreach (string name in _gone)
        {
            var before = _present[name];
            _present.Remove(name);
            // Something else took its slot, so the player chose the other one.
            if (SlotTaken(effects, before.Slot, now)) continue;
            bool early = before.Endless || before.EndsAt - now > EarlySeconds;
            // Death and dispels take several buffs at once. A single one that goes early was
            // switched off by the player.
            _lapsed[name] = new Lapse { Effect = before, SwitchedOff = early && alive && removedEarly == 1 };
        }

        foreach (var effect in effects)
        {
            if (!effect.Active(now)) continue;
            _present[effect.Name] = effect;
            _lapsed.Remove(effect.Name);
        }

        foreach (string name in _lapsed.Where(pair => SlotTaken(effects, pair.Value.Effect.Slot, now)).Select(pair => pair.Key).ToList())
            _lapsed.Remove(name);
    }

    /// <summary>
    /// Whether to remind of the ended buff <paramref name="name"/> now. The first call that returns
    /// true starts its time, so a buff that cannot be renewed yet, such as one lost on death, keeps
    /// its full time.
    /// </summary>
    /// <param name="evenIfSwitchedOff">False for a buff the player can switch off with its own button.</param>
    public bool Due(string name, double now, bool evenIfSwitchedOff)
    {
        if (!_lapsed.TryGetValue(name, out var lapse)) return false;
        if (lapse.SwitchedOff && !evenIfSwitchedOff) return false;
        lapse.ShownAt ??= now;
        return now - lapse.ShownAt.Value < ShownSeconds;
    }

    public void Clear()
    {
        _present.Clear();
        _lapsed.Clear();
    }

    private static bool Holds(IReadOnlyList<Effect> effects, string name, double now)
    {
        foreach (var effect in effects)
            if (effect.Name == name && effect.Active(now)) return true;
        return false;
    }

    private static bool SlotTaken(IReadOnlyList<Effect> effects, string slot, double now)
    {
        if (string.IsNullOrEmpty(slot)) return false;
        foreach (var effect in effects)
            if (effect.Slot == slot && effect.Active(now)) return true;
        return false;
    }
}
