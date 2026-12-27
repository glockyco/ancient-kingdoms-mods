using System;
using System.Collections.Generic;
using System.Linq;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>
/// One skill under a person. <see cref="Foe"/> names the enemy that used it, and is null in the
/// views where the skill is the person's own.
/// </summary>
public readonly record struct SkillLine(Cause Cause, string Foe, Sum Sum, double PerSecond, double Portion);

/// <summary>
/// One person's row. <see cref="PerSecond"/> divides by the whole fight, so rows compare and an
/// early death counts against the total, and <see cref="PerSecondAlive"/> shows how strong the
/// person was until then.
/// </summary>
public readonly record struct PersonLine(
    Person Person, long Amount, long Wasted, double Portion, double PerSecond, double PerSecondAlive,
    double AliveSeconds, double? DiedAt, bool Left, IReadOnlyList<SkillLine> Skills);

public static class FightTable
{
    // A fight of one hit has no length, and dividing by a fraction of a second would show absurd rates.
    private const double LeastSeconds = 1.0;

    /// <summary>The rows of one view, highest first, without people who have nothing in it.</summary>
    public static List<PersonLine> Rows(Ledger ledger, Tally tally, bool bossOnly)
    {
        bool narrow = bossOnly && tally != Tally.Healing;
        double length = Math.Max(LeastSeconds, ledger.Length);
        var rows = new List<PersonLine>();
        long total = 0;
        foreach (var share in ledger.Shares)
        {
            var lines = new Dictionary<(Cause, string), Sum>();
            long amount = 0;
            long wasted = 0;
            foreach (var (key, sum) in share.Sums)
            {
                if (key.Tally != tally || (narrow && !key.Boss)) continue;
                amount += sum.Amount;
                wasted += sum.Wasted;
                // A skill can hit with two damage types, such as thorns. Only what a person takes
                // keeps them apart, because resistances differ by type.
                var cause = tally != Tally.Taken && key.Cause.Skill != null ? key.Cause with { Kind = DamageKind.Physical } : key.Cause;
                var line = (cause, tally == Tally.Taken ? key.Foe : null);
                if (!lines.TryGetValue(line, out var own)) lines[line] = own = new Sum();
                own.Add(sum);
            }
            if (amount + wasted == 0) continue;

            total += amount;
            double alive = share.AliveSeconds(ledger.Length);
            var skills = lines
                .Select(line => new SkillLine(line.Key.Item1, line.Key.Item2, line.Value, line.Value.Amount / length, Portion(line.Value.Amount, amount)))
                .OrderByDescending(line => line.Sum.Amount).ThenByDescending(line => line.Sum.Wasted).ToList();
            rows.Add(new PersonLine(share.Person, amount, wasted, 0.0, amount / length, amount / Math.Max(LeastSeconds, alive), alive, share.DiedAt, share.Left, skills));
        }

        return rows
            .Select(row => row with { Portion = Portion(row.Amount, total) })
            .OrderByDescending(row => row.Amount).ThenBy(row => row.Person.Name, StringComparer.Ordinal)
            .ToList();
    }

    private static double Portion(long part, long whole) => whole > 0 ? (double)part / whole : 0.0;
}
