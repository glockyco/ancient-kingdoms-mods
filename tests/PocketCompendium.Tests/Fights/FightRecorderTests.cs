using System.Collections.Generic;
using System.Linq;
using PocketCompendium.Features.Fights.Model;
using Xunit;

namespace PocketCompendium.Tests.Fights;

public sealed class FightRecorderTests
{
    private static readonly Person You = new("you", "You", "Druid");
    private static readonly Person Stabby = new("you/Stabby", "Stabby", "Rogue");
    private static readonly Person Tarn = new("you/Tarn", "Tarn", "Ranger");
    private static readonly Foe Orc = new(1, "Orc Fighter", FoeRank.Ordinary, 3600);
    private static readonly Foe SecondOrc = new(2, "Orc Fighter", FoeRank.Ordinary, 3600);
    private static readonly Foe Boss = new(3, "Braldur Stonefist", FoeRank.Boss, 28000);
    private static readonly Cause Pierce = new("Pierce", DamageKind.Physical);
    private static readonly Cause Slam = new("Slam", DamageKind.Physical);
    private static readonly Cause Poison = new("Venom", DamageKind.Poison, OverTime: true);
    private static readonly Cause Mend = new("Mend", DamageKind.Magic);

    private readonly FightRecorder _recorder = new();
    private List<Presence> _group = new() { new(You, true), new(Stabby, true), new(Tarn, true) };

    public FightRecorderTests() => At(0);

    private void At(double now, bool pursued = false) => _recorder.Observe(now, _group, pursued);

    private void Group(params Presence[] group) => _group = group.ToList();

    private void Hit(double now, Person person, Foe foe, int amount) => _recorder.Dealt(now, person, foe, Pierce, amount, false);

    private void Struck(double now, Person person, Foe? foe, int amount, int left, int max = 1000, Cause? cause = null) =>
        _recorder.Took(now, person, foe, cause ?? Slam, amount, false, left, max);

    private PersonLine Row(Person person, Tally tally = Tally.Damage, bool bossOnly = false) =>
        FightTable.Rows(_recorder.Finished[^1].Ledger, tally, bossOnly).Single(row => row.Person == person);

    [Fact]
    public void A_fight_ends_three_seconds_after_the_last_hit_and_lasts_until_that_hit()
    {
        Hit(10, You, Orc, 100);
        Hit(20, You, Orc, 100);
        At(22.9);
        Assert.NotNull(_recorder.Current);
        At(23);
        Assert.Null(_recorder.Current);
        Assert.Equal(10, _recorder.Finished[^1].Ledger.Length);
        Assert.Equal(20, Row(You).PerSecond);
    }

    [Fact]
    public void A_boss_that_still_chases_the_group_keeps_the_fight_going_without_hits()
    {
        Hit(10, You, Boss, 100);
        At(25, pursued: true);
        Hit(40, You, Boss, 100);
        At(43);
        Assert.Single(_recorder.Finished);
        Assert.Equal(30, _recorder.Finished[0].Ledger.Length);
    }

    [Fact]
    public void Enemies_pulled_in_a_row_are_one_fight_named_after_the_strongest()
    {
        Hit(10, You, Orc, 100);
        Hit(12, You, SecondOrc, 100);
        Hit(14, Stabby, Boss, 100);
        Hit(16, You, Orc, 100);
        At(30);
        Assert.Equal("Braldur Stonefist", Assert.Single(_recorder.Finished).Name);
    }

    [Fact]
    public void Between_equal_ranks_the_one_with_more_health_names_the_fight()
    {
        Hit(10, You, Orc, 1);
        Hit(16, You, new Foe(9, "Troll", FoeRank.Ordinary, 9500), 1);
        At(30);
        Assert.Equal("Troll", _recorder.Finished[0].Name);
    }

    [Fact]
    public void A_short_fight_counts_only_in_all_fights()
    {
        Hit(10, You, Orc, 100);
        Hit(12, You, Orc, 100);
        At(20);
        Assert.Empty(_recorder.Finished);
        Assert.Equal(200, FightTable.Rows(_recorder.All, Tally.Damage, false).Single().Amount);
    }

    [Fact]
    public void A_short_fight_with_a_boss_or_a_death_is_listed()
    {
        Hit(10, You, Boss, 100);
        At(20);
        Struck(30, You, Orc, 1000, 0);
        Group(new(You, false), new(Stabby, true), new(Tarn, true));
        At(30.1);
        At(40);
        Assert.Equal(2, _recorder.Finished.Count);
    }

    [Fact]
    public void All_fights_leave_out_the_time_in_between()
    {
        Hit(0, You, Orc, 100);
        Hit(10, You, Orc, 100);
        At(20);
        Hit(500, You, Orc, 300);
        Hit(510, You, Orc, 300);
        At(520);
        var row = FightTable.Rows(_recorder.All, Tally.Damage, false).Single();
        Assert.Equal(20, _recorder.All.Length);
        Assert.Equal(40, row.PerSecond);
        Assert.Equal(40, row.PerSecondAlive);
    }

    [Fact]
    public void Only_the_last_25_fights_stay()
    {
        for (int fight = 0; fight < 30; fight++)
        {
            Hit(fight * 100, You, new Foe(100u + (uint)fight, "Orc " + fight, FoeRank.Ordinary, 1), 1);
            Hit(fight * 100 + 10, You, Orc, 1);
            At(fight * 100 + 50);
        }
        Assert.Equal(25, _recorder.Finished.Count);
        Assert.Equal(300, _recorder.All.Length);
    }

    [Fact]
    public void An_early_death_lowers_the_rate_of_the_fight_but_not_the_rate_while_alive()
    {
        Hit(0, Stabby, Boss, 120_000);
        Hit(0, Tarn, Boss, 30_000);
        Hit(60, Tarn, Boss, 30_000);
        Struck(60, Tarn, Boss, 500, 0);
        Group(new(You, true), new(Stabby, true), new(Tarn, false));
        At(60, pursued: true);
        Hit(240, Stabby, Boss, 120_000);
        At(250);

        var tarn = Row(Tarn);
        Assert.Equal(250, tarn.PerSecond);
        Assert.Equal(1000, tarn.PerSecondAlive);
        Assert.Equal(60, tarn.DiedAt);
        Assert.Equal(0.2, tarn.Portion, 6);
        Assert.Equal(1000, Row(Stabby).PerSecondAlive);
        Assert.Null(Row(Stabby).DiedAt);
    }

    [Fact]
    public void Someone_revived_counts_as_alive_again_and_the_death_stays_listed()
    {
        Hit(0, Tarn, Boss, 100);
        Struck(10, Tarn, Boss, 500, 0);
        Group(new(You, true), new(Stabby, true), new(Tarn, false));
        At(10, pursued: true);
        Group(new(You, true), new(Stabby, true), new(Tarn, true));
        At(30, pursued: true);
        Hit(40, Tarn, Boss, 100);
        At(50);
        Assert.Equal(20, Row(Tarn).AliveSeconds);
        Assert.Null(Row(Tarn).DiedAt);
        Assert.Single(_recorder.Finished[0].Ledger.Deaths);
    }

    [Fact]
    public void A_mercenary_called_during_a_fight_counts_from_then()
    {
        Group(new Presence(You, true));
        At(0);
        Hit(0, You, Boss, 100);
        Group(new(You, true), new(Stabby, true));
        At(20, pursued: true);
        Hit(40, Stabby, Boss, 400);
        At(50);
        Assert.Equal(10, Row(Stabby).PerSecond);
        Assert.Equal(20, Row(Stabby).PerSecondAlive);
    }

    [Fact]
    public void Mercenaries_removed_when_their_owner_dies_have_left_and_keep_their_numbers()
    {
        Hit(0, Stabby, Orc, 953);
        Hit(1, You, Orc, 420);
        Struck(8, You, Orc, 148, 0);
        Group(new Presence(You, false));
        At(8);
        At(20);
        Assert.True(Row(Stabby).Left);
        Assert.Null(Row(Stabby).DiedAt);
        Assert.Equal(0.694, Row(Stabby).Portion, 3);
        Assert.Equal(You, Assert.Single(_recorder.Finished[0].Ledger.Deaths).Person);
    }

    [Fact]
    public void A_mercenary_the_game_removes_right_after_its_death_still_died()
    {
        Hit(0, Stabby, Orc, 100);
        Struck(6, Stabby, Orc, 500, 0);
        Group(new(You, true), new(Tarn, true));
        At(6);
        At(20);
        Assert.Equal(Stabby, Assert.Single(_recorder.Finished[0].Ledger.Deaths).Person);
    }

    [Fact]
    public void Poison_taken_and_heals_alone_start_no_fight()
    {
        Struck(0, You, Orc, 50, 450, cause: Poison);
        _recorder.Healed(0, You, Stabby, Mend, 50, 0, false, 500, 1000);
        Assert.Null(_recorder.Current);
    }

    [Fact]
    public void An_enemy_that_dies_from_poison_alone_counts()
    {
        _recorder.Dealt(0, You, Orc, Poison, 30, false);
        At(3);
        Assert.Equal(30, FightTable.Rows(_recorder.All, Tally.Damage, false).Single().Amount);
    }

    [Fact]
    public void Poison_after_the_last_enemy_died_makes_the_fight_no_longer()
    {
        Hit(0, You, Boss, 100);
        At(9, pursued: true);
        Struck(9, You, Boss, 20, 900, cause: Poison);
        Hit(10, You, Boss, 100);
        At(10);
        Struck(11, You, Boss, 20, 880, cause: Poison);
        Struck(12, You, Boss, 20, 860, cause: Poison);
        At(13);
        Assert.Null(_recorder.Current);
        Assert.Equal(10, _recorder.Finished.Single().Ledger.Length);
        Assert.Equal(60, Row(You, Tally.Taken).Amount);
    }

    [Fact]
    public void Boss_only_leaves_out_damage_to_and_from_other_enemies_but_keeps_healing()
    {
        Hit(0, You, Boss, 300);
        Hit(0, You, Orc, 700);
        Struck(5, You, Boss, 40, 960);
        Struck(5, You, Orc, 60, 900);
        _recorder.Healed(6, You, You, Mend, 100, 20, false, 1000, 1000);
        Hit(10, You, Boss, 0);
        At(20);
        Assert.Equal(300, Row(You, Tally.Damage, bossOnly: true).Amount);
        Assert.Equal(1000, Row(You).Amount);
        Assert.Equal(40, Row(You, Tally.Taken, bossOnly: true).Amount);
        Assert.Equal(100, Row(You, Tally.Healing, bossOnly: true).Amount);
    }

    [Fact]
    public void Wasted_healing_stays_out_of_the_total_and_a_fully_wasted_heal_still_shows()
    {
        Hit(0, You, Orc, 1);
        _recorder.Healed(1, You, Stabby, Mend, 0, 331, false, 1000, 1000);
        Hit(10, You, Orc, 1);
        At(20);
        var row = Row(You, Tally.Healing);
        Assert.Equal(0, row.Amount);
        Assert.Equal(331, row.Wasted);
        Assert.Equal(0, row.Portion);
    }

    [Fact]
    public void Damage_taken_is_listed_by_enemy_and_skill()
    {
        Struck(0, You, Orc, 100, 900);
        Struck(3, You, SecondOrc, 100, 800);
        Struck(4, You, Boss, 300, 500);
        Struck(6, You, null, 50, 450);
        At(20);
        var lines = Row(You, Tally.Taken).Skills;
        Assert.Equal(new[] { "Braldur Stonefist", "Orc Fighter", null }, lines.Select(line => line.Foe));
        Assert.Equal(2, lines[1].Sum.Hits);
    }

    [Fact]
    public void A_death_lists_everything_since_the_last_hit_that_found_the_person_well()
    {
        Struck(0, You, Orc, 100, 400);
        _recorder.Healed(1, Tarn, You, Mend, 600, 0, false, 1000, 1000);
        Struck(5, You, Orc, 300, 700);
        _recorder.Healed(6, Tarn, You, Mend, 100, 0, false, 800, 1000);
        Struck(7, You, Orc, 800, 0);
        Group(new(You, false), new(Stabby, true), new(Tarn, true));
        At(7);
        var death = Assert.Single(_recorder.Current!.Ledger.Deaths);
        Assert.Equal(new[] { 300, 100, 800 }, death.Moments.Select(moment => moment.Amount));
        Assert.Equal("Orc Fighter", death.Blow!.Value.Source);
    }

    [Fact]
    public void A_death_goes_back_30_seconds_at_most()
    {
        Struck(0, You, Orc, 10, 500);
        for (int second = 10; second <= 50; second += 10) Struck(second, You, Orc, 100, 500 - second * 10, cause: Poison);
        Group(new(You, false), new(Stabby, true), new(Tarn, true));
        At(50);
        Assert.Equal(new[] { 20.0, 30.0, 40.0, 50.0 }, Assert.Single(_recorder.Finished[^1].Ledger.Deaths).Moments.Select(moment => moment.At));
    }

    [Fact]
    public void A_death_by_poison_after_the_fight_belongs_to_that_fight()
    {
        Hit(0, You, Boss, 100);
        Struck(8, You, Boss, 700, 60);
        Struck(9, You, Boss, 30, 30, cause: Poison);
        At(12);
        Assert.Null(_recorder.Current);
        Struck(12.5, You, Boss, 30, 0, cause: Poison);
        Group(new(You, false), new(Stabby, true), new(Tarn, true));
        At(12.6);
        Assert.Equal("Braldur Stonefist", Assert.Single(_recorder.Finished).Ledger.Deaths.Single().Fight);
        Assert.Single(_recorder.All.Deaths);
        Assert.Equal(8, _recorder.Finished[0].Ledger.Length);
    }

    [Fact]
    public void A_single_hit_from_full_health_is_the_whole_list()
    {
        Struck(0, You, Orc, 100, 850);
        Struck(9, You, Boss, 1000, 0);
        Group(new(You, false), new(Stabby, true), new(Tarn, true));
        At(9);
        Assert.Single(Assert.Single(_recorder.Current!.Ledger.Deaths).Moments);
    }

    [Fact]
    public void A_trap_that_kills_outside_a_fight_is_still_listed()
    {
        Struck(5, You, null, 1000, 0);
        Assert.Null(_recorder.Current);
        Group(new(You, false), new(Stabby, true), new(Tarn, true));
        At(5);
        At(20);
        var fight = Assert.Single(_recorder.Finished);
        Assert.Null(fight.Name);
        Assert.Null(Assert.Single(fight.Ledger.Deaths).Blow!.Value.Source);
    }

    [Fact]
    public void A_trap_whose_effect_lingers_kills_with_a_list_and_without_a_fight()
    {
        Struck(1, You, null, 400, 600, cause: Poison);
        Struck(3, You, null, 400, 200, cause: Poison);
        Struck(5, You, null, 200, 0, cause: Poison);
        Assert.Null(_recorder.Current);
        Group(new(You, false), new(Stabby, true), new(Tarn, true));
        At(5);
        At(20);
        var death = Assert.Single(Assert.Single(_recorder.Finished).Ledger.Deaths);
        Assert.Equal(3, death.Moments.Count);
        Assert.Null(death.Blow!.Value.Source);
        Assert.Equal("Venom", death.Blow!.Value.Cause.Skill);
    }

    [Fact]
    public void A_hazard_without_a_source_counts_as_taken_during_a_fight()
    {
        Hit(0, You, Orc, 1);
        Struck(2, You, null, 50, 950, cause: Poison);
        Hit(6, You, Orc, 1);
        At(10);
        Assert.Equal(50, Row(You, Tally.Taken).Amount);
    }

    [Fact]
    public void What_an_own_skill_costs_explains_a_death_but_is_not_damage_taken()
    {
        Hit(0, You, Orc, 1);
        _recorder.Paid(1, You, Mend, 500, 500, 1000);
        Struck(2, You, Orc, 500, 0);
        Group(new(You, false), new(Stabby, true), new(Tarn, true));
        At(2);
        At(10);
        Assert.Equal(500, Row(You, Tally.Taken).Amount);
        var death = Assert.Single(_recorder.Finished[^1].Ledger.Deaths);
        Assert.Equal(new[] { 500, 0 }, death.Moments.Select(moment => moment.HealthAfter));
        Assert.Equal("Orc Fighter", death.Blow!.Value.Source);
    }

    [Fact]
    public void A_potion_shows_in_a_death_but_credits_nobody()
    {
        Struck(1, You, Orc, 900, 100);
        _recorder.Healed(2, null, You, new Cause(null, DamageKind.Magic), 300, 0, false, 400, 1000);
        Struck(3, You, Orc, 400, 0);
        Group(new(You, false), new(Stabby, true), new(Tarn, true));
        At(3);
        At(10);
        var fight = _recorder.Finished[^1];
        Assert.Contains(fight.Ledger.Deaths[0].Moments, moment => moment.Heal && moment.Amount == 300);
        Assert.Empty(FightTable.Rows(fight.Ledger, Tally.Healing, false));
    }

    [Fact]
    public void A_death_without_any_recorded_hit_says_so()
    {
        Hit(0, You, Orc, 1);
        Group(new(You, false), new(Stabby, true), new(Tarn, true));
        At(1);
        var death = Assert.Single(_recorder.Current!.Ledger.Deaths);
        Assert.Empty(death.Moments);
        Assert.Null(death.Blow);
    }

    [Fact]
    public void Leaving_the_world_ends_the_fight_and_clearing_forgets_all()
    {
        Hit(0, You, Boss, 5);
        _recorder.LeaveWorld();
        Assert.Single(_recorder.Finished);
        _recorder.Clear();
        Assert.Empty(_recorder.Finished);
        Assert.Empty(_recorder.All.Shares);
    }

    [Fact]
    public void A_killing_hit_keeps_the_maximum_health_from_before_the_buffs_ended()
    {
        Struck(10, You, Orc, 300, 700);
        Struck(11, You, Orc, 700, 0, max: 800);
        Group(new Presence(You, false), new Presence(Stabby, true), new Presence(Tarn, true));
        At(11.1);
        Assert.Equal(new[] { 1000, 1000 }, _recorder.Current.Ledger.Deaths.Single().Moments.Select(moment => moment.HealthMax));
    }
}
