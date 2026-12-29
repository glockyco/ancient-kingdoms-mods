using System.Linq;
using PocketCompendium.Features.Fights.Model;
using Xunit;

namespace PocketCompendium.Tests.Fights;

public sealed class FightViewTests
{
    private static readonly Person You = new("you", "You", "Druid");
    private readonly FightRecorder _recorder = new();
    private readonly FightChoice _choice;

    public FightViewTests() => _choice = new FightChoice(_recorder);

    private static Foe Named(uint id) => new(id, "Foe " + id, FoeRank.Boss, 100);

    private void Fight(uint id)
    {
        Start(id);
        _recorder.Finish();
    }

    private void Start(uint id) => _recorder.Dealt(id * 100, You, Named(id), new Cause("Hit", DamageKind.Physical), 10, false);

    [Fact]
    public void The_window_follows_new_fights_until_the_player_steps_back()
    {
        Fight(1);
        Fight(2);
        Assert.Equal("Foe 2", _choice.Fight.Name);
        Start(3);
        Assert.Equal("Foe 3", _choice.Fight.Name);
        _choice.Back();
        Assert.Equal("Foe 2", _choice.Fight.Name);
        _recorder.Finish();
        Fight(4);
        Assert.Equal("Foe 2", _choice.Fight.Name);
        Assert.Equal((2, 4), (_choice.Place, _choice.Count));
    }

    [Fact]
    public void All_fights_come_after_the_newest_and_stepping_back_follows_again()
    {
        Fight(1);
        Fight(2);
        _choice.On();
        Assert.True(_choice.All);
        Assert.False(_choice.CanGoOn);
        _choice.Back();
        Assert.Equal("Foe 2", _choice.Fight.Name);
        Fight(3);
        Assert.Equal("Foe 3", _choice.Fight.Name);
    }

    [Fact]
    public void Stepping_on_to_the_newest_fight_follows_new_ones_again()
    {
        Fight(1);
        Fight(2);
        _choice.Back();
        _choice.On();
        Fight(3);
        Assert.Equal("Foe 3", _choice.Fight.Name);
    }

    [Fact]
    public void A_shown_fight_that_makes_room_gives_way_to_the_newest()
    {
        Fight(1);
        Fight(2);
        _choice.Back();
        for (uint id = 3; id <= FightRecorder.Kept + 2; id++) Fight(id);
        Assert.Equal("Foe " + (FightRecorder.Kept + 2), _choice.Fight.Name);
        Assert.False(_choice.CanGoOn && _choice.Place == 0);
    }

    [Fact]
    public void Fights_too_short_to_be_listed_show_as_all_fights()
    {
        _recorder.Dealt(1, You, new Foe(9, "Wolf", FoeRank.Ordinary, 30), new Cause("Hit", DamageKind.Physical), 30, false);
        _recorder.Finish();
        Assert.True(_choice.All);
        Assert.False(_choice.CanGoBack);
        Fight(1);
        Assert.Equal("Foe 1", _choice.Fight.Name);
    }

    [Fact]
    public void Nothing_can_be_stepped_to_before_the_first_fight()
    {
        Assert.Null(_choice.Fight);
        Assert.False(_choice.CanGoBack);
        Assert.False(_choice.CanGoOn);
    }

    [Fact]
    public void A_deaths_summary_names_the_skill_that_took_the_most()
    {
        var slash = new Cause("Slash", DamageKind.Physical);
        var fire = new Cause("Burn", DamageKind.Fire, OverTime: true);
        var death = new Death(You, "Orc", 9, new[]
        {
            new Moment(1, "Orc", slash, 300, false, false, 700, 1000),
            new Moment(2, "Shaman", fire, 200, false, false, 500, 1000),
            new Moment(3, "Cleric", new Cause("Mend", DamageKind.Magic), 100, true, false, 600, 1000),
            new Moment(4, "Shaman", fire, 200, false, false, 400, 1000),
            new Moment(5, "Shaman", fire, 400, false, false, 0, 1000),
        });
        var summary = DeathSummary.Of(death);
        Assert.Equal((1100L, 100L, 4.0), (summary.Damage, summary.Healing, summary.Seconds));
        Assert.Equal(("Shaman", "Burn"), (summary.TopSource, summary.TopCause.Skill));
        Assert.Equal("73%", FightText.Percent(summary.TopPortion));
    }

    [Fact]
    public void Ticks_of_one_effect_in_a_row_are_one_line_and_the_killing_tick_has_its_own()
    {
        var rot = new Cause("Rot", DamageKind.Disease, OverTime: true);
        Moment Tick(double at, int left) => new(at, "Orc", rot, 30, false, false, left, 1000);
        var death = new Death(You, "Orc", 9, new[]
        {
            Tick(1, 190), Tick(2, 160), Tick(3, 130),
            new Moment(3.5, "Orc", new Cause("Slash", DamageKind.Physical), 70, false, false, 60, 1000),
            Tick(4, 30), Tick(5, 0),
        });
        var steps = DeathStep.Of(death);
        Assert.Equal(new[] { 3, 1, 1, 1 }, steps.Select(step => step.Count));
        Assert.Equal((90L, 1.0, 130), (steps[0].Amount, steps[0].First.At, steps[0].Last.HealthAfter));
    }

    [Fact]
    public void A_skill_with_two_damage_types_is_one_line_unless_it_was_taken()
    {
        var foe = Named(1);
        _recorder.Dealt(1, You, foe, new Cause("Thorns", DamageKind.Physical), 30, false);
        _recorder.Dealt(1, You, foe, new Cause("Thorns", DamageKind.Fire), 12, false);
        _recorder.Took(1, You, foe, new Cause("Blast", DamageKind.Physical), 5, false, 90, 100);
        _recorder.Took(1, You, foe, new Cause("Blast", DamageKind.Fire), 6, false, 84, 100);
        var ledger = _recorder.Current.Ledger;
        Assert.Equal(42, FightTable.Rows(ledger, Tally.Damage, false).Single().Skills.Single().Sum.Amount);
        Assert.Equal(2, FightTable.Rows(ledger, Tally.Taken, false).Single().Skills.Count);
    }

    [Theory]
    [InlineData(0, "0:00")]
    [InlineData(59.6, "1:00")]
    [InlineData(245, "4:05")]
    [InlineData(3725, "1:02:05")]
    public void Lengths_read_as_minutes_and_seconds(double seconds, string text) => Assert.Equal(text, FightText.Clock(seconds));

    [Fact]
    public void The_footer_names_what_the_numbers_leave_out()
    {
        Assert.Null(FightText.Footer(guest: false, complete: true));
        Assert.Contains("Skill names", FightText.Footer(guest: true, complete: true));
        Assert.Contains("missing", FightText.Footer(guest: false, complete: false));
        Assert.Equal(2, FightText.Footer(guest: true, complete: false).Split('\n').Length);
    }
}
