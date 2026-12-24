using System;
using System.Linq;
using PocketCompendium.Features.SkillbarBuffs.Model;
using Xunit;

namespace PocketCompendium.Tests.SkillbarBuffs;

public sealed class SkillbarBuffsTests
{
    private const double Now = 10_000.0;

    private static readonly KeepUpBuff Bear = new("Spirit of Bear", "", Reach.Group, 8f, false, true, false);
    private static readonly KeepUpBuff Aegolism = new("Aegolism", "Cleric AC Buff", Reach.Group, 8f, false, true, false);
    private static readonly KeepUpBuff Spellwind = new("Spellwind", "", Reach.Group, 16f, true, true, false);
    private static readonly KeepUpBuff Wolf = new("Spirit of Wolf", "Spirit Wolf", Reach.Group, 16f, false, false, false);
    private static readonly KeepUpBuff Zealot = new("Blessing of the Zealot", "", Reach.Mercenaries, 10f, false, true, false);
    private static readonly KeepUpBuff Surge = new("Savage Surge", "", Reach.Pet, 0f, false, true, false);
    private static readonly KeepUpBuff Thorns = new("Thornspikes", "", Reach.OneFriend, 8f, false, true, false);

    private static Effect On(string name, double left, float duration = 1800f, string slot = "") => new(name, slot, Now + left, duration);

    private static Member You(params Effect[] effects) => new(MemberKind.You, true, 0f, effects);

    private static Member Merc(bool caster, float distance, params Effect[] effects) => new(MemberKind.Mercenary, caster, distance, effects);

    private static Reminder Check(KeepUpBuff buff, params Member[] group) => Reminders.Check(buff, group, Now, inDungeon: false);

    [Theory]
    [InlineData(60f, 5f, true)] // Scale Skin
    [InlineData(300f, 300f, true)] // Fearless Stance
    [InlineData(60f, 90f, false)] // a drink
    [InlineData(90f, 90f, true)] // a drink with Tavern Spirit
    [InlineData(15f, 0f, false)] // a short effect
    public void Only_a_long_buff_that_is_ready_before_it_ends_can_be_kept_up(float duration, float cooldown, bool expected) =>
        Assert.Equal(expected, Reminders.CanKeepUp(duration, cooldown));

    [Theory]
    [InlineData(60f, 6.0, true)]
    [InlineData(60f, 6.5, false)]
    [InlineData(300f, 30.0, true)]
    [InlineData(300f, 31.0, false)]
    [InlineData(1800f, 30.0, true)]
    [InlineData(1800f, 31.0, false)]
    public void A_buff_ends_soon_at_a_tenth_of_its_duration_and_at_most_30_seconds(float duration, double left, bool soon) =>
        Assert.Equal(soon, On("x", left, duration).EndsSoon(Now));

    [Fact]
    public void Effects_without_an_end_stay_active_and_full()
    {
        var stance = new Effect("Stance", "", 0.0, 60f, Endless: true);
        Assert.True(stance.Active(Now));
        Assert.False(stance.EndsSoon(Now));
        Assert.Equal(1f, stance.Share(Now));
    }

    [Fact]
    public void The_frame_drains_over_the_duration_the_effect_was_applied_with()
    {
        // Tavern Spirit makes a 60-second drink last 90.
        Assert.Equal(0.5f, On("Beer", 45.0, 90f).Share(Now), 3);
        Assert.Equal(0f, On("Beer", -1.0, 90f).Share(Now));
        Assert.False(On("Beer", 0.0, 90f).Active(Now));
    }

    [Theory]
    [InlineData(5.9f, "5")]
    [InlineData(89.9f, "89")]
    [InlineData(90f, "2m")]
    [InlineData(300f, "5m")]
    [InlineData(5400f, "2h")]
    [InlineData(-1f, "0")]
    public void Times_round_like_the_games_buff_bar(float seconds, string expected) =>
        Assert.Equal(expected, TimeText.Short(seconds));

    [Fact]
    public void Everyone_in_reach_who_lacks_the_buff_counts()
    {
        var result = Check(Bear, You(), Merc(true, 3f), Merc(false, 3f, On("Spirit of Bear", 900)), Merc(true, 20f));
        Assert.True(result.You);
        Assert.Equal(1, result.Others);
        Assert.Null(result.EndsIn);
    }

    [Fact]
    public void Another_buff_in_the_slot_counts_as_present()
    {
        var shield = On("Shield of Faith", 900, slot: "Cleric AC Buff");
        Assert.False(Check(Aegolism, You(shield), Merc(true, 1f, shield)).Any);
    }

    [Fact]
    public void Buffs_for_casters_skip_warriors_and_rogues()
    {
        Assert.Equal(1, Check(Spellwind, You(On("Spellwind", 200, 300f)), Merc(false, 1f), Merc(true, 1f)).Others);
        Assert.False(Check(Spellwind, new Member(MemberKind.You, false, 0f, Array.Empty<Effect>())).Any);
    }

    [Fact]
    public void A_buff_without_effect_in_dungeons_gives_no_reminder_there()
    {
        Assert.False(Reminders.Check(Wolf, new[] { You() }, Now, inDungeon: true).Any);
        Assert.True(Reminders.Check(Wolf, new[] { You() }, Now, inDungeon: false).You);
    }

    [Fact]
    public void Mercenary_and_pet_buffs_count_only_those_and_warn_before_they_end()
    {
        Assert.Equal(new Reminder(false, 1, null), Check(Zealot, You(), Merc(false, 40f)));
        Assert.Equal(1, Check(Zealot, You(), Merc(false, 1f, On("Blessing of the Zealot", 20))).Others);
        Assert.False(Check(Zealot, You()).Any);
        Assert.Equal(1, Check(Surge, You(), new Member(MemberKind.Pet, true, 1f, Array.Empty<Effect>())).Others);
        Assert.False(Check(Surge, You(), Merc(true, 1f)).Any);
    }

    [Fact]
    public void Your_own_copy_announces_the_end_for_the_group()
    {
        var ending = On("Spirit of Bear", 24);
        var result = Check(Bear, You(ending), Merc(true, 1f, ending));
        Assert.True(result.You);
        Assert.Equal(24f, result.EndsIn!.Value, 1);
        Assert.Equal(0, result.Others);
    }

    [Fact]
    public void A_buff_for_one_target_is_missing_only_when_nobody_has_it()
    {
        Assert.False(Check(Thorns, You(), Merc(false, 1f, On("Thornspikes", 200, 300f)), Merc(true, 1f)).Any);
        Assert.True(Check(Thorns, You(), Merc(false, 1f)).You);
        Assert.Equal(20f, Check(Thorns, You(), Merc(false, 1f, On("Thornspikes", 20, 300f))).EndsIn!.Value, 1);
    }

    [Fact]
    public void The_reminder_decides_the_frame_and_the_time_stays_beside_the_number()
    {
        var bear = On("Spirit of Bear", 1500);
        Assert.Equal(FrameKind.Active, ButtonLook.Of(bear, default, Now, showTime: true).Frame);
        Assert.Equal(ButtonLook.Nothing, ButtonLook.Of(bear, default, Now, showTime: false));

        var others = ButtonLook.Of(bear, new Reminder(false, 2, null), Now, showTime: true);
        Assert.Equal((FrameKind.OthersMissing, "25m", 2), (others.Frame, others.Time, others.Count));

        var both = ButtonLook.Of(null, new Reminder(true, 3, null), Now, showTime: true);
        Assert.Equal((FrameKind.Missing, "", 3), (both.Frame, both.Time, both.Count));

        // The time is the reminder here, so it shows even with the time left switched off.
        var ending = ButtonLook.Of(On("Spirit of Bear", 24), new Reminder(true, 0, 24f), Now, showTime: false);
        Assert.Equal((FrameKind.Missing, "24"), (ending.Frame, ending.Time));
    }

    private static readonly Effect Steak = On("Big Deer Steak", 600, slot: "Food");

    private static bool Due(LapsedBuffs lapsed, double now, bool evenIfSwitchedOff = true) =>
        lapsed.Due("Big Deer Steak", now, evenIfSwitchedOff);

    private static LapsedBuffs After(params (double Time, bool Alive, Effect[] Effects)[] steps)
    {
        var lapsed = new LapsedBuffs();
        foreach (var (time, alive, effects) in steps) lapsed.Observe(effects, time, alive);
        return lapsed;
    }

    [Fact]
    public void A_buff_that_was_never_on_you_gives_no_reminder() =>
        Assert.False(Due(After((Now, true, Array.Empty<Effect>())), Now));

    [Fact]
    public void Food_that_ran_out_is_due_for_five_minutes_after_it_first_shows()
    {
        var lapsed = After((Now, true, new[] { Steak }), (Now + 600, true, Array.Empty<Effect>()));
        // Ended at 600, but first shown an hour later, for example after a long cooldown.
        Assert.True(Due(lapsed, Now + 4200));
        Assert.True(Due(lapsed, Now + 4499));
        Assert.False(Due(lapsed, Now + 4500));
    }

    [Fact]
    public void Food_counts_however_it_ended_and_until_it_is_eaten_again()
    {
        var removed = After((Now, true, new[] { Steak }), (Now + 5, true, Array.Empty<Effect>()));
        Assert.True(Due(removed, Now + 5));

        var died = After((Now, true, new[] { Steak }), (Now + 5, false, Array.Empty<Effect>()));
        Assert.True(Due(died, Now + 5));
        died.Observe(new[] { Steak }, Now + 6, true);
        Assert.False(Due(died, Now + 6));
    }

    [Fact]
    public void Another_food_or_potion_in_the_slot_ends_the_reminder()
    {
        var soup = On("Arcane Dartfish Soup", 1800, slot: "Food");
        Assert.False(Due(After((Now, true, new[] { Steak }), (Now + 5, true, new[] { soup })), Now + 5));

        var later = After((Now, true, new[] { Steak }), (Now + 600, true, Array.Empty<Effect>()));
        later.Observe(new[] { soup }, Now + 601, true);
        Assert.False(Due(later, Now + 601));
    }

    [Fact]
    public void A_stance_switched_off_alone_is_a_choice_but_a_dispel_or_its_end_is_not()
    {
        var stance = On("Fearless Stance", 200, 300f);
        var other = On("Runeshield", 100, 200f);
        bool DueAfter(double at, bool alive, params Effect[] left)
        {
            var lapsed = After((Now, true, new[] { stance, other }), (at, alive, left));
            return lapsed.Due("Fearless Stance", at, evenIfSwitchedOff: false);
        }

        Assert.False(DueAfter(Now + 5, true, other));
        Assert.True(DueAfter(Now + 5, true));
        Assert.True(DueAfter(Now + 5, false));
        Assert.True(DueAfter(Now + 200.5, true));
    }

    [Fact]
    public void Leaving_the_world_forgets_what_was_used()
    {
        var lapsed = After((Now, true, new[] { Steak }), (Now + 600, true, Array.Empty<Effect>()));
        lapsed.Clear();
        Assert.False(Due(lapsed, Now + 600));
        Assert.False(lapsed.Ended.Any());
    }
}
