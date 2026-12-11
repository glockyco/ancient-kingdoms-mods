using AncientKingdomsMods.Shared.LoaderStartup;
using Xunit;

namespace PocketCompendium.Tests.LoaderStartup;

public sealed class StartupDecisionTests
{
    private static readonly Setup Current = new("GAME-B", 4, "MODS-1");

    // Runs one start: decides it, then lets it end the way the test says.
    private static StartupDecision Start(StartupState state, string? generated = "GAME-B", bool supported = true, bool shift = false, Setup? setup = null) =>
        StartupDecision.Decide(new StartupInput(setup ?? Current, generated, supported, shift), state);

    [Fact]
    public void A_supported_build_loads_mods_and_waits_for_the_world()
    {
        var decision = Start(StartupState.Empty);

        Assert.True(decision.LoadMods);
        Assert.False(decision.ShowDialog);
        Assert.Equal(new PendingStart(Current, Generates: false), decision.State.Pending);
    }

    [Fact]
    public void An_unsupported_build_turns_mods_off_with_one_dialog_per_game_and_loader_build()
    {
        var first = Start(StartupState.Empty, generated: "GAME-A", supported: false);
        var second = Start(first.State, generated: "GAME-A", supported: false);
        var newLoader = Start(second.State, generated: "GAME-A", supported: false, setup: Current with { Loader = 5 });

        Assert.Equal(StartupReason.Unsupported, first.Reason);
        Assert.True(first.ShowDialog);
        Assert.Null(first.State.Pending);
        Assert.False(second.ShowDialog);
        Assert.True(newLoader.ShowDialog);
    }

    [Fact]
    public void A_generation_that_fails_twice_turns_mods_off()
    {
        var first = Start(StartupState.Empty, generated: "GAME-A");
        var second = Start(first.State, generated: "GAME-A");
        var third = Start(second.State, generated: "GAME-A");

        Assert.True(first.LoadMods);
        Assert.True(first.State.Pending!.Generates);
        Assert.True(second.LoadMods);
        Assert.Equal(StartupReason.Unsupported, third.Reason);
        Assert.True(third.ShowDialog);
    }

    [Fact]
    public void A_new_loader_build_generates_again_after_failed_generations()
    {
        var failed = Start(Start(StartupState.Empty, generated: "GAME-A").State, generated: "GAME-A");
        var off = Start(failed.State, generated: "GAME-A");
        var newLoader = Start(off.State, generated: "GAME-A", setup: Current with { Loader = 5 });

        Assert.Equal(StartupReason.Unsupported, off.Reason);
        Assert.True(newLoader.LoadMods);
    }

    [Fact]
    public void A_finished_generation_is_not_a_failure()
    {
        var generating = Start(StartupState.Empty, generated: "GAME-A");
        // The generator saved this game's hash, and then the game closed before the world.
        var next = Start(generating.State, generated: "GAME-B");

        Assert.True(next.LoadMods);
        Assert.Equal(new FailedStarts(Current, Crashes: 1, FailedGenerations: 0), next.State.Failed);
    }

    [Fact]
    public void Two_starts_in_a_row_that_close_early_turn_mods_off_until_the_setup_changes()
    {
        var first = Start(StartupState.Empty);
        var second = Start(first.State);
        var off = Start(second.State);
        var stillOff = Start(off.State);
        var modUpdated = Start(stillOff.State, setup: Current with { Mods = "MODS-2" });

        Assert.True(second.LoadMods);
        Assert.Equal(StartupReason.SafeMode, off.Reason);
        Assert.True(off.ShowDialog);
        Assert.Equal(StartupReason.SafeMode, stillOff.Reason);
        Assert.False(stillOff.ShowDialog);
        Assert.True(modUpdated.LoadMods);
    }

    [Fact]
    public void A_start_that_reached_the_world_forgets_earlier_closes()
    {
        var first = Start(StartupState.Empty);
        var second = Start(first.State);
        var third = Start(StartupDecision.Reached(second.State));

        Assert.True(third.LoadMods);
        Assert.Null(third.State.Failed);
    }

    [Fact]
    public void Shift_skips_mods_without_a_dialog_and_counts_nothing()
    {
        var shift = Start(StartupState.Empty, shift: true);
        var next = Start(shift.State);

        Assert.Equal(StartupReason.Shift, shift.Reason);
        Assert.False(shift.ShowDialog);
        Assert.Null(shift.State.Pending);
        Assert.True(next.LoadMods);
        Assert.Null(next.State.Failed);
    }

    [Fact]
    public void Dialogs_of_older_game_builds_are_dropped()
    {
        var oldGame = Start(StartupState.Empty, generated: "GAME-A", supported: false, setup: Current with { Game = "GAME-A" });
        var newGame = Start(oldGame.State, generated: "GAME-A", supported: false);

        Assert.Equal(new[] { new ShownDialog("GAME-B", 4, StartupReason.Unsupported) }, newGame.State.Shown);
    }
}
