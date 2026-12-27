using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>
/// What a death's list adds up to, and the enemy's skill that did the most of it.
/// </summary>
public readonly record struct DeathSummary(long Damage, long Healing, double Seconds, string TopSource, Cause TopCause, double TopPortion)
{
    public static DeathSummary Of(Death death)
    {
        var bySkill = new Dictionary<(string, string, DamageKind), (Moment First, long Amount)>();
        long damage = 0;
        long healing = 0;
        (Moment First, long Amount) top = default;
        foreach (var moment in death.Moments)
        {
            if (moment.Heal)
            {
                healing += moment.Amount;
                continue;
            }

            damage += moment.Amount;
            var key = (moment.Source, moment.Cause.Skill, moment.Cause.Skill == null ? moment.Cause.Kind : default);
            var sum = bySkill.TryGetValue(key, out var known) ? (known.First, known.Amount + moment.Amount) : (moment, moment.Amount);
            bySkill[key] = sum;
            if (sum.Item2 > top.Amount) top = sum;
        }

        double seconds = death.Moments.Count > 0 ? death.Moments[^1].At - death.Moments[0].At : 0.0;
        return new DeathSummary(damage, healing, seconds, top.First.Source, top.First.Cause, damage > 0 ? (double)top.Amount / damage : 0.0);
    }
}
