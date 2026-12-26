using PocketCompendium.Features.Fights.Model;
using Xunit;

namespace PocketCompendium.Tests.Fights;

public sealed class GuestWatchTests
{
    private readonly HealthWatch _health = new();
    private readonly MeterWatch _meter = new();

    [Fact]
    public void Hits_before_the_next_health_arrives_count_down_from_the_last_one()
    {
        Assert.Equal((300, 700), _health.Hit(0, 1, 1000, 300));
        Assert.Equal((300, 400), _health.Hit(0.1, 1, 1000, 300));
        Assert.Equal((100, 250), _health.Hit(0.2, 1, 350, 100));
    }

    [Fact]
    public void A_killing_hit_counts_only_the_health_that_was_left()
    {
        _health.Hit(0, 1, 1000, 900);
        Assert.Equal((100, 0), _health.Hit(0, 1, 1000, 500));
        Assert.Equal((0, 0), _health.Hit(0, 1, 1000, 500));
    }

    [Fact]
    public void A_heal_stops_at_full_health_and_counts_with_the_hits_around_it()
    {
        _health.Hit(0, 1, 1000, 300);
        Assert.Equal((300, 1000), _health.Heal(0, 1, 1000, 1000, 800));
        Assert.Equal((200, 800), _health.Hit(0, 1, 1000, 200));
    }

    [Fact]
    public void A_target_that_never_loses_health_keeps_taking_damage()
    {
        for (int second = 0; second < 100; second += 2)
            Assert.Equal((600, 400), _health.Hit(second, 1, 1000, 600));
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
