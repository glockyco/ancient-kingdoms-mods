using System;
using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>The three views that add numbers up.</summary>
public enum Tally
{
    Damage,
    Healing,
    Taken,
}

/// <summary>The sums of one skill, for one person against enemies of one name.</summary>
public sealed class Sum
{
    public long Amount { get; private set; }
    public long Wasted { get; private set; }
    public int Hits { get; private set; }
    public int Criticals { get; private set; }
    public int Highest { get; private set; }

    public void Add(int amount, int wasted, bool critical)
    {
        Amount += amount;
        Wasted += wasted;
        Hits++;
        if (critical) Criticals++;
        Highest = Math.Max(Highest, amount);
    }

    public void Add(Sum other)
    {
        Amount += other.Amount;
        Wasted += other.Wasted;
        Hits += other.Hits;
        Criticals += other.Criticals;
        Highest = Math.Max(Highest, other.Highest);
    }
}

/// <summary>What a <see cref="Sum"/> adds up. <see cref="Foe"/> is null for healing and traps.</summary>
public readonly record struct SumKey(Tally Tally, Cause Cause, string Foe, bool Boss);

/// <summary>One person's part in a fight, or in all of them.</summary>
public sealed class Share
{
    private double _presentSince;
    private bool _present;

    public Share(Person person) => Person = person;

    public Person Person { get; }
    public Dictionary<SumKey, Sum> Sums { get; } = new();

    /// <summary>When the person last died, counted from the fight's start. Null while alive again.</summary>
    public double? DiedAt { get; private set; }

    /// <summary>Whether the person went away without dying, such as a mercenary whose owner died.</summary>
    public bool Left { get; private set; }

    /// <summary>Seconds spent alive and with the group, up to the last change of either.</summary>
    private double _aliveSeconds;

    public void Add(SumKey key, int amount, int wasted, bool critical)
    {
        if (!Sums.TryGetValue(key, out var sum)) Sums[key] = sum = new Sum();
        sum.Add(amount, wasted, critical);
    }

    public void Arrive(double at)
    {
        if (_present) return;
        _present = true;
        _presentSince = at;
        DiedAt = null;
        Left = false;
    }

    public void Die(double at)
    {
        if (!_present) return;
        Go(at);
        DiedAt = at;
    }

    public void Leave(double at)
    {
        if (!_present) return;
        Go(at);
        Left = true;
    }

    /// <summary>The seconds alive in a fight that has lasted <paramref name="length"/> seconds.</summary>
    public double AliveSeconds(double length)
    {
        double open = _present ? Math.Max(0.0, length - _presentSince) : 0.0;
        return Math.Min(length, _aliveSeconds + open);
    }

    /// <summary>Adds a finished fight of <paramref name="length"/> seconds to these sums.</summary>
    public void Add(Share other, double length)
    {
        _aliveSeconds += other.AliveSeconds(length);
        foreach (var (key, sum) in other.Sums)
        {
            if (!Sums.TryGetValue(key, out var own)) Sums[key] = own = new Sum();
            own.Add(sum);
        }
    }

    private void Go(double at)
    {
        _present = false;
        _aliveSeconds += Math.Max(0.0, at - _presentSince);
    }
}

/// <summary>What a fight added up, or several of them.</summary>
public sealed class Ledger
{
    private readonly Dictionary<string, Share> _shares = new(StringComparer.Ordinal);

    public IReadOnlyCollection<Share> Shares => _shares.Values;
    public List<Death> Deaths { get; } = new();

    /// <summary>Seconds from the first hit to the last.</summary>
    public double Length { get; set; }

    public bool HasBoss { get; set; }

    public Share Of(Person person)
    {
        if (!_shares.TryGetValue(person.Id, out var share)) _shares[person.Id] = share = new Share(person);
        return share;
    }

    /// <summary>Adds a finished fight. Lengths add up, so the time between fights doesn't count.</summary>
    public void Add(Ledger fight)
    {
        foreach (var share in fight._shares.Values) Of(share.Person).Add(share, fight.Length);
        Deaths.AddRange(fight.Deaths);
        Length += fight.Length;
        HasBoss |= fight.HasBoss;
    }
}
