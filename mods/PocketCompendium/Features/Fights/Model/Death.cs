using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>
/// One hit or heal a person received. <paramref name="Source"/> is null for a trap and for what
/// the person's own skill cost.
/// </summary>
public readonly record struct Moment(double At, string Source, Cause Cause, int Amount, bool Heal, bool Critical, int HealthAfter, int HealthMax);

/// <summary>A death with the hits and heals that led to it, oldest first.</summary>
public sealed class Death
{
    public Death(Person person, string fight, double at, IReadOnlyList<Moment> moments)
    {
        Person = person;
        Fight = fight;
        At = at;
        Moments = moments;
    }

    public Person Person { get; }

    /// <summary>The fight's name, for the list of all fights' deaths. Null for a trap outside a fight.</summary>
    public string Fight { get; }

    /// <summary>Seconds from the fight's start.</summary>
    public double At { get; }

    public IReadOnlyList<Moment> Moments { get; }

    /// <summary>The hit that killed, or null when the game reported none.</summary>
    public Moment? Blow
    {
        get
        {
            for (int index = Moments.Count - 1; index >= 0; index--)
                if (!Moments[index].Heal)
                    return Moments[index];
            return null;
        }
    }
}

/// <summary>
/// Keeps what a person received lately, for the case that they die. Other meters keep the last 5
/// to 10 seconds, which hides a slow death by poison or missing heals, so this goes back to the
/// last moment the person was well.
/// </summary>
public sealed class LastMoments
{
    public const double LongestSeconds = 30.0;
    private const double Well = 0.9;

    private readonly List<Moment> _moments = new();

    public int? LastHealth => _moments.Count > 0 ? _moments[^1].HealthAfter : null;

    public void Add(Moment moment)
    {
        int old = 0;
        while (old < _moments.Count && moment.At - _moments[old].At > LongestSeconds) old++;
        if (old > 0) _moments.RemoveRange(0, old);
        // Buffs end with a death, and the health they added to the maximum goes before anyone reads it.
        if (moment.HealthAfter <= 0 && _moments.Count > 0 && moment.HealthMax < _moments[^1].HealthMax)
            moment = moment with { HealthMax = _moments[^1].HealthMax };
        _moments.Add(moment);
    }

    /// <summary>
    /// What led to a death at <paramref name="at"/>. The first hit listed is the last one that
    /// found the person well, which also covers health that came back between hits.
    /// </summary>
    public IReadOnlyList<Moment> UpTo(double at)
    {
        int first = _moments.Count;
        while (first > 0 && at - _moments[first - 1].At <= LongestSeconds)
        {
            first--;
            var moment = _moments[first];
            if (!moment.Heal && moment.HealthAfter + moment.Amount >= Well * moment.HealthMax) break;
        }
        return _moments.GetRange(first, _moments.Count - first);
    }

    public void Clear() => _moments.Clear();
}
