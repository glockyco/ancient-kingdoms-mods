using System.Collections.Generic;
using PocketCompendium.Core.Tracking;
using PocketCompendium.Features.Alerts;
using Xunit;

namespace PocketCompendium.Tests.Alerts;

public sealed class SpawnChangeTests
{
    // Spirit of the Forest stands from 20 to 8 o'clock in game time.
    private static readonly SpawnRules NightMonster = new(SpawnOrigin.Placed, 7200, 300, 1f, 20, 8, summoned: false);
    private const double Hour19 = 36000.0 + 19 * GameClock.HourSeconds;
    private const double Hour21 = 36000.0 + 21 * GameClock.HourSeconds;

    private static readonly ClientReading OutOfSight = default;
    private static readonly ClientReading InSight = new() { Spawned = true, Alive = true };

    // Counts the alerts for a watched monster on a server the player joined.
    private static int Alerts(params SpawnState[] states)
    {
        int alerts = 0;
        var before = states[0];
        for (int index = 1; index < states.Length; index++)
        {
            if (SpawnChange.Spawned(before, states[index])) alerts++;
            before = SpawnChange.Remember(before, states[index]);
        }
        return alerts;
    }

    private static SpawnState State(ClientReading reading, double now, MonsterMemory? memory = null) =>
        SpawnResolver.Client(NightMonster, reading, memory!, now).State;

    [Fact]
    public void Arriving_after_the_window_opened_alerts_once()
    {
        var states = new List<SpawnState> { State(OutOfSight, Hour19), State(OutOfSight, Hour21), State(InSight, Hour21), State(OutOfSight, Hour21), State(InSight, Hour21) };

        Assert.Equal(new[] { SpawnState.Window, SpawnState.NotSeen, SpawnState.Up, SpawnState.NotSeen, SpawnState.Up }, states);
        Assert.Equal(1, Alerts(states.ToArray()));
    }

    [Fact]
    public void Arriving_alerts_also_when_the_monster_was_seen_on_an_earlier_night() =>
        Assert.Equal(1, Alerts(SpawnState.Up, SpawnState.Window, SpawnState.Seen, SpawnState.InCombat));

    [Theory]
    [InlineData(SpawnState.NotSeen)]
    [InlineData(SpawnState.Seen)]
    public void Meeting_a_monster_that_was_never_known_gone_is_no_spawn(SpawnState before) =>
        Assert.Equal(0, Alerts(before, SpawnState.Up));

    [Fact]
    public void Walking_out_of_sight_and_back_is_no_spawn() =>
        Assert.Equal(0, Alerts(SpawnState.Up, SpawnState.Seen, SpawnState.Up, SpawnState.InCombat));

    [Fact]
    public void A_respawn_after_a_remembered_death_still_alerts() =>
        Assert.Equal(1, Alerts(SpawnState.Estimated, SpawnState.Due, SpawnState.Up));
}
