using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using PocketCompendium.Features.Fights.Model;
using Xunit;

namespace PocketCompendium.Tests.Fights;

public sealed class GuestWatchTests
{
    private static readonly Foe Orc = new(1, "Orc", FoeRank.Ordinary, 1000);
    private readonly GuestHits _hits = new();
    private readonly MeterWatch _meter = new();

    /// <summary>
    /// Four fights recorded on a dedicated server, each line a hit as sent or a growth of the
    /// game's meter. Some hits took the last health of their target, and some hit a corpse.
    /// </summary>
    [Theory]
    [InlineData(0.0)]
    [InlineData(0.03)]
    [InlineData(0.07)]
    public void Sums_match_the_games_meter_in_recorded_fights(double shift)
    {
        var people = new Dictionary<string, GuestHits>();
        var landed = new Dictionary<string, long>();
        var meter = new Dictionary<string, long>();
        var rows = File.ReadAllLines(Path.Combine(AppContext.BaseDirectory, "Fights", "guest-hits.tsv")).Select(line => line.Split('\t'))
            .Select(row => (At: double.Parse(row[0], CultureInfo.InvariantCulture), Kind: row[1], Name: row[2], Amount: int.Parse(row[3]))).ToList();
        int next = 0;
        for (double now = rows[0].At + shift; next < rows.Count || now < rows[^1].At + 2; now += 0.1)
        {
            var grown = new Dictionary<string, long>();
            for (; next < rows.Count && rows[next].At <= now; next++)
            {
                var row = rows[next];
                people.TryAdd(row.Name, new GuestHits());
                if (row.Kind == "meter") grown[row.Name] = grown.GetValueOrDefault(row.Name) + row.Amount;
                else people[row.Name].Add(new SentHit(row.At, Orc, new Cause(null, DamageKind.Physical), row.Amount, false));
            }
            foreach (var (name, amount) in grown) meter[name] = meter.GetValueOrDefault(name) + amount;
            foreach (var (name, hits) in people)
                hits.Grow(now, grown.GetValueOrDefault(name), (_, amount) => landed[name] = landed.GetValueOrDefault(name) + amount);
        }
        Assert.Equal(5, meter.Count);
        Assert.Equal(meter.OrderBy(sum => sum.Key), landed.OrderBy(sum => sum.Key));
    }

    private List<(string Skill, int Landed)> Grow(double now, long amount)
    {
        var settled = new List<(string, int)>();
        _hits.Grow(now, amount, (hit, landed) => settled.Add((hit.Cause.Skill, landed)));
        return settled;
    }

    private void Hit(double at, string skill, int amount) => _hits.Add(new SentHit(at, Orc, new Cause(skill, DamageKind.Fire), amount, false));

    [Fact]
    public void A_killing_hit_counts_only_the_health_that_was_left()
    {
        Hit(1, "Slash", 90);
        Hit(1, "Burn", 181);
        Assert.Equal(new[] { ("Slash", 90), ("Burn", 64) }, Grow(1, 154));
    }

    [Fact]
    public void A_hit_on_a_corpse_does_not_take_the_place_of_the_next_one()
    {
        Hit(1, "Burn", 181);
        Assert.Empty(Grow(1, 0));
        Hit(1.5, "Slash", 99);
        Assert.Equal(new[] { ("Slash", 99) }, Grow(1.5, 99));
        Hit(1.6, "Slash", 45);
        Assert.Equal(new[] { ("Slash", 45) }, Grow(1.6, 45));
    }

    [Fact]
    public void Growth_that_arrives_before_its_hit_waits_for_it()
    {
        Assert.Empty(Grow(1, 50));
        Hit(1.05, "Slash", 50);
        Assert.Equal(new[] { ("Slash", 50) }, Grow(1.1, 0));
    }

    [Fact]
    public void Growth_out_of_sight_is_not_taken_for_a_later_hit()
    {
        Assert.Empty(Grow(1, 500));
        Assert.Empty(Grow(3, 0));
        Hit(4, "Slash", 60);
        Assert.Equal(new[] { ("Slash", 20) }, Grow(4, 20));
    }

    [Fact]
    public void Health_after_each_hit_counts_back_from_what_arrived()
    {
        var wounds = new GuestWounds();
        void Arrive(int amount, bool heal = false) => wounds.Add(new SentWound(1, Orc, default, amount, heal, false));
        Arrive(200);
        Arrive(150, heal: true);
        Arrive(100);
        var after = new List<int>();
        wounds.Settle(650, 1000, (_, left) => after.Add(left));
        Assert.Equal(new[] { 600, 750, 650 }, after);
        wounds.Settle(650, 1000, (_, left) => after.Add(left));
        Assert.Equal(3, after.Count);
    }

    [Fact]
    public void The_last_hit_of_a_death_leaves_no_health()
    {
        var wounds = new GuestWounds();
        wounds.Add(new SentWound(1, Orc, default, 125, false, false));
        wounds.Add(new SentWound(1, Orc, default, 400, false, false));
        var after = new List<int>();
        wounds.Settle(0, 1060, (_, left) => after.Add(left));
        Assert.Equal(new[] { 400, 0 }, after);
    }

    [Fact]
    public void Healing_from_before_the_first_look_does_not_count()
    {
        Assert.Equal(0, _meter.Grown(1, 5000));
        Assert.Equal(250, _meter.Grown(1, 5250));
        Assert.Equal(0, _meter.Grown(1, 5250));
    }

    [Fact]
    public void After_a_reset_of_the_games_meter_only_new_healing_counts()
    {
        _meter.Grown(1, 5000);
        Assert.Equal(0, _meter.Grown(1, 0));
        Assert.Equal(40, _meter.Grown(1, 40));
        Assert.Equal(15, _meter.Grown(1, 15));
    }
}
