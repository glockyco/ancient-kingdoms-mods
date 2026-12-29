using System.Collections.Generic;

namespace PocketCompendium.Core;

/// <summary>
/// What works in this session, for a check of the mod against a new game version. Reading it changes
/// nothing. HotReplCommands sends it as <c>pocketCompendium.status</c>.
/// </summary>
public sealed class ModStatus
{
    public string Version { get; init; }
    public IReadOnlyList<FeatureStatus> Features { get; init; }

    /// <summary>The shared steps that run every frame beside the features.</summary>
    public IReadOnlyList<PartStatus> FrameParts { get; init; }

    /// <summary>The hooks in place, by class. A hook is applied when its feature first starts.</summary>
    public IReadOnlyList<string> HooksApplied { get; init; }

    /// <summary>The hooks the game refused.</summary>
    public IReadOnlyList<string> HooksLost { get; init; }

    public TrackerStatus Tracker { get; init; }

    /// <summary>Every error logged since the game started.</summary>
    public int ErrorCount { get; init; }

    public IReadOnlyList<AnchorStatus> Anchors { get; init; }
}

/// <param name="SwitchedOn">Whether the player's switch is on. Such a feature runs unless it failed.</param>
public readonly record struct FeatureStatus(string Id, string Title, bool SwitchedOn, bool Running, bool Failed);

public readonly record struct PartStatus(string Title, bool Failed);

/// <param name="Version">Rises with every refresh.</param>
/// <param name="Session">Rises with every world entered.</param>
public readonly record struct TrackerStatus(bool Ready, bool Failed, bool Exact, int Version, int Session, int MonsterCount);

/// <param name="Found">Null while the window that holds the object isn't there, such as outside a world.</param>
public readonly record struct AnchorStatus(string Name, bool? Found);
