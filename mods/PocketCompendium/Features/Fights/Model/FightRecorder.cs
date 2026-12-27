using System;
using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>A person's presence at one moment, as the game shows it.</summary>
public readonly record struct Presence(Person Person, bool Alive);

/// <summary>
/// Turns hits and heals into fights. A fight starts with the first damage the group does to an
/// enemy or the first direct hit it takes, and ends once <see cref="QuietSeconds"/> passed without a hit and no living enemy
/// of the fight is after the group. The game keeps no lasting combat state, so without the second
/// condition a boss that is led around would split into several fights.
/// </summary>
public sealed class FightRecorder
{
    /// <summary>The pause after which the game counts companions as out of combat, too.</summary>
    public const double QuietSeconds = 3.0;

    /// <summary>A shorter fight without a boss or a death goes into <see cref="All"/> only.</summary>
    public const double ShortestSeconds = 5.0;

    public const int Kept = 25;

    private readonly List<Fight> _finished = new();
    private readonly Dictionary<string, LastMoments> _moments = new(StringComparer.Ordinal);
    private readonly Dictionary<string, Person> _alive = new(StringComparer.Ordinal);
    private readonly HashSet<string> _seen = new(StringComparer.Ordinal);
    private readonly List<string> _gone = new();
    private bool _pursued;

    public Fight Current { get; private set; }

    /// <summary>The fights that can be opened, oldest first, without the current one.</summary>
    public IReadOnlyList<Fight> Finished => _finished;

    /// <summary>Every finished fight since the last <see cref="Clear"/>, listed or not.</summary>
    public Ledger All { get; private set; } = new();

    /// <summary>Increments with every change, so a view can skip unchanged frames.</summary>
    public int Version { get; private set; }

    /// <summary>A hit by the group on an enemy.</summary>
    public void Dealt(double now, Person person, Foe foe, Cause cause, int amount, bool critical)
    {
        // Damage over time counts from its first tick, because it can kill without any other hit.
        Join(now, foe);
        Current.HitAt(now);
        Current.Ledger.Of(person).Add(new SumKey(Tally.Damage, cause, foe.Name, foe.Rank == FoeRank.Boss), amount, 0, critical);
        Version++;
    }

    /// <summary>A hit on someone in the group, by <paramref name="foe"/>, or by a trap when null.</summary>
    public void Took(double now, Person person, Foe foe, Cause cause, int amount, bool critical, int healthAfter, int healthMax)
    {
        Remember(person, new Moment(now, foe?.Name, cause, amount, false, critical, healthAfter, healthMax));
        // Poison goes on after its enemy is dead. It neither starts a fight nor makes one longer
        // than the group fought.
        bool lingers = cause.OverTime && !_pursued;
        if (foe != null && !cause.OverTime) Join(now, foe);
        if (Current == null) return;
        if (!lingers) Current.HitAt(now);
        Current.Ledger.Of(person).Add(new SumKey(Tally.Taken, cause, foe?.Name, foe?.Rank == FoeRank.Boss), amount, 0, critical);
        Version++;
    }

    /// <summary>
    /// Health someone gave for a skill of their own. Only a death's list shows it, because no enemy
    /// took it and it can't start a fight.
    /// </summary>
    public void Paid(double now, Person person, Cause cause, int amount, int healthAfter, int healthMax) =>
        Remember(person, new Moment(now, null, cause, amount, false, false, healthAfter, healthMax));

    /// <summary>
    /// A heal on someone in the group. <paramref name="healer"/> is null when nobody in the group
    /// cast it, such as a potion, which still belongs in a death's list.
    /// </summary>
    public void Healed(double now, Person healer, Person target, Cause cause, int landed, int wasted, bool critical, int healthAfter, int healthMax)
    {
        if (target != null && landed > 0)
            Remember(target, new Moment(now, healer?.Name, cause, landed, true, critical, healthAfter, healthMax));
        if (Current == null || healer == null || landed + wasted <= 0) return;
        Current.Ledger.Of(healer).Add(new SumKey(Tally.Healing, cause, null, false), landed, wasted, critical);
        Version++;
    }

    /// <summary>
    /// Call every frame with the group and whether a living enemy of the current fight is after it.
    /// </summary>
    public void Observe(double now, IReadOnlyList<Presence> group, bool pursued)
    {
        _pursued = pursued;
        _seen.Clear();
        foreach (var (person, alive) in group)
        {
            _seen.Add(person.Id);
            bool was = _alive.ContainsKey(person.Id);
            if (alive && !was)
            {
                _alive[person.Id] = person;
                Current?.Ledger.Of(person).Arrive(Current.Since(now));
            }
            else if (!alive && was)
            {
                Die(now, person);
            }
        }

        _gone.Clear();
        foreach (string id in _alive.Keys)
            if (!_seen.Contains(id))
                _gone.Add(id);
        foreach (string id in _gone)
        {
            var person = _alive[id];
            // The game can remove a dead mercenary before anyone sees it with no health.
            if (_moments.TryGetValue(id, out var moments) && moments.LastHealth <= 0)
            {
                Die(now, person);
                continue;
            }
            _alive.Remove(id);
            _moments.Remove(id);
            Current?.Ledger.Of(person).Leave(Current.Since(now));
            Version++;
        }

        if (Current != null && !pursued && now - Current.LastHitAt >= QuietSeconds) Finish();
    }

    /// <summary>Ends the current fight, such as when the player leaves the world.</summary>
    public void Finish()
    {
        if (Current == null) return;
        var fight = Current;
        Current = null;
        All.Add(fight.Ledger);
        if (fight.HasBoss || fight.Ledger.Deaths.Count > 0 || fight.Ledger.Length >= ShortestSeconds)
        {
            _finished.Add(fight);
            if (_finished.Count > Kept) _finished.RemoveAt(0);
        }
        Version++;
    }

    /// <summary>Forgets the group, whose members all return when the player enters a world again.</summary>
    public void LeaveWorld()
    {
        Finish();
        _alive.Clear();
        _moments.Clear();
    }

    /// <summary>Forgets every finished fight.</summary>
    public void Clear()
    {
        _finished.Clear();
        All = new Ledger();
        Version++;
    }

    private void Join(double now, Foe foe)
    {
        if (Current == null)
        {
            Current = new Fight(now);
            foreach (var person in _alive.Values) Current.Ledger.Of(person).Arrive(0.0);
        }
        Current.Meet(foe);
    }

    private void Die(double now, Person person)
    {
        _alive.Remove(person.Id);
        var moments = _moments.TryGetValue(person.Id, out var last) ? last.UpTo(now) : Array.Empty<Moment>();
        _moments.Remove(person.Id);
        Version++;
        if (Current == null)
        {
            // A trap or lingering poison kills without a fight. The death still needs a place.
            if (moments.Count == 0) return;
            if (_finished.Count > 0 && moments[0].At <= _finished[^1].LastHitAt + QuietSeconds)
            {
                // Poison from the last fight killed after its end, so the death belongs to it.
                var ended = _finished[^1];
                ended.Ledger.Of(person).Die(ended.Since(now));
                var late = new Death(person, ended.Name, ended.Since(now), moments);
                ended.Ledger.Deaths.Add(late);
                All.Deaths.Add(late);
                return;
            }
            Current = new Fight(moments[0].At);
            Current.HitAt(moments[^1].At);
            foreach (var other in _alive.Values) Current.Ledger.Of(other).Arrive(0.0);
            Current.Ledger.Of(person).Arrive(0.0);
        }
        Current.Ledger.Of(person).Die(Current.Since(now));
        Current.Ledger.Deaths.Add(new Death(person, Current.Name, Current.Since(now), moments));
    }

    private void Remember(Person person, Moment moment)
    {
        if (!_moments.TryGetValue(person.Id, out var moments)) _moments[person.Id] = moments = new LastMoments();
        moments.Add(moment);
    }
}
