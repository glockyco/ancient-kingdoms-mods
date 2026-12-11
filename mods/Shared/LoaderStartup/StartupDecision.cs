#nullable enable
using System.Linq;

namespace AncientKingdomsMods.Shared.LoaderStartup;

/// <summary>Why a start runs without mods.</summary>
internal enum StartupReason
{
    /// <summary>The start loads mods.</summary>
    None,

    /// <summary>The player held Shift.</summary>
    Shift,

    /// <summary>The loader build doesn't load mods for this game build, or its generation failed twice.</summary>
    Unsupported,

    /// <summary>Two starts in a row with the same setup closed before the world or a quit.</summary>
    SafeMode,

    /// <summary>A loader update replaced files MelonLoader had already loaded, so mods load from the next start.</summary>
    Restart,
}

/// <summary>What one start knows before MelonLoader generates assemblies.</summary>
/// <param name="Setup">The game build, loader build and mods of this start.</param>
/// <param name="GeneratedGame">The game hash the generator last finished for, or null.</param>
/// <param name="Supported">Whether the loader build can load mods for this game build.</param>
/// <param name="ShiftHeld">Whether the player holds Shift.</param>
/// <param name="RestartNeeded">Whether a loader update in this start replaced files MelonLoader had loaded.</param>
internal sealed record StartupInput(Setup Setup, string? GeneratedGame, bool Supported, bool ShiftHeld, bool RestartNeeded = false);

/// <summary>The decision for one start and the state to keep for the next.</summary>
internal sealed record StartupDecision(StartupReason Reason, bool ShowDialog, StartupState State)
{
    /// <summary>Two in a row, so that one crash or one killed generation doesn't turn mods off.</summary>
    public const int Limit = 2;

    public bool LoadMods => Reason == StartupReason.None;

    public static StartupDecision Decide(StartupInput input, StartupState state)
    {
        var setup = input.Setup;
        var failed = Ended(state, input.GeneratedGame);
        if (failed != null && failed.Setup != setup) failed = null;
        var safeMode = state.SafeMode == setup ? setup : null;

        StartupReason reason;
        if (input.RestartNeeded) reason = StartupReason.Restart;
        else if (input.ShiftHeld) reason = StartupReason.Shift;
        else if (safeMode != null || failed?.Crashes >= Limit) reason = StartupReason.SafeMode;
        else if (!input.Supported || failed?.FailedGenerations >= Limit) reason = StartupReason.Unsupported;
        else reason = StartupReason.None;

        if (reason == StartupReason.SafeMode) safeMode = setup;
        var pending = reason == StartupReason.None ? new PendingStart(setup, Generates: input.GeneratedGame != setup.Game) : null;

        // Only dialogs for this game build are kept, because a game update never returns to an old build.
        // The restart dialog shows each time, because the next start no longer needs it.
        var shown = state.Shown.Where(dialog => dialog.Game == setup.Game).ToList();
        bool showDialog = reason == StartupReason.Restart
            || (reason is StartupReason.Unsupported or StartupReason.SafeMode && !shown.Contains(new ShownDialog(setup.Game, setup.Loader, reason)));
        if (showDialog && reason != StartupReason.Restart) shown.Add(new ShownDialog(setup.Game, setup.Loader, reason));

        return new StartupDecision(reason, showDialog, new StartupState(pending, failed, safeMode, shown));
    }

    /// <summary>The state after the start reached the world or quit: nothing pending and nothing failed.</summary>
    public static StartupState Reached(StartupState state) => state with { Pending = null, Failed = null };

    // A start still pending when the next begins ended before the world or a quit. When it generated and
    // the generator saved no hash for its game, the generation failed. Otherwise the game closed.
    private static FailedStarts? Ended(StartupState state, string? generatedGame)
    {
        if (state.Pending is not { } pending) return state.Failed;
        var failed = state.Failed?.Setup == pending.Setup ? state.Failed : new FailedStarts(pending.Setup, 0, 0);
        return pending.Generates && generatedGame != pending.Setup.Game
            ? failed with { FailedGenerations = failed.FailedGenerations + 1 }
            : failed with { Crashes = failed.Crashes + 1 };
    }
}
