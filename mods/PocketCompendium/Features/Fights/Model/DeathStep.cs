using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>
/// One line of a death's list: a hit, a heal, or several ticks of one effect in a row, which
/// would otherwise fill the list. <paramref name="Last"/> has the health the line ends with.
/// </summary>
public readonly record struct DeathStep(Moment First, Moment Last, int Count, long Amount)
{
    /// <summary>The lines of a death, oldest first. What killed always has a line of its own.</summary>
    public static List<DeathStep> Of(Death death)
    {
        var steps = new List<DeathStep>();
        for (int index = 0; index < death.Moments.Count; index++)
        {
            var moment = death.Moments[index];
            if (steps.Count > 0 && index < death.Moments.Count - 1 && Continues(steps[^1].Last, moment))
                steps[^1] = steps[^1] with { Last = moment, Count = steps[^1].Count + 1, Amount = steps[^1].Amount + moment.Amount };
            else
                steps.Add(new DeathStep(moment, moment, 1, moment.Amount));
        }
        return steps;
    }

    private static bool Continues(Moment before, Moment moment) =>
        moment.Cause.OverTime && moment.Cause == before.Cause && moment.Heal == before.Heal && moment.Source == before.Source;
}
