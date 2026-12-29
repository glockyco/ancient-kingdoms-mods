using PocketCompendium.Core.Tracking;

namespace PocketCompendium.Features.Alerts;

/// <summary>
/// Which change of a watched monster's state counts as a spawn. No game references, so the test
/// project compiles this file directly.
/// </summary>
public static class SpawnChange
{
    /// <summary>
    /// Whether a monster last known as <paramref name="before"/> has spawned. Only a state that
    /// says the monster is gone counts. A first sighting of a monster never seen before is no spawn.
    /// </summary>
    public static bool Spawned(SpawnState before, SpawnState now) =>
        now is SpawnState.Up or SpawnState.InCombat
        && before is SpawnState.Respawns or SpawnState.Estimated or SpawnState.Chance or SpawnState.Due
            or SpawnState.Window or SpawnState.Guards or SpawnState.Altar;

    /// <summary>
    /// The state to compare the next one with. On a server the player joined, a monster whose
    /// window opens out of sight turns from Window to Seen or NotSeen, which says nothing new about
    /// it. It stays gone until the player sees it up.
    /// </summary>
    public static SpawnState Remember(SpawnState before, SpawnState now) =>
        before == SpawnState.Window && now is SpawnState.Seen or SpawnState.NotSeen ? before : now;
}
