using PocketCompendium.Core.Settings;

namespace PocketCompendium.Core.Tracking;

/// <summary>
/// The monsters the player watches. They stay in the boss list in every zone and raise alerts.
/// The list holds canonical names and applies to every world.
/// </summary>
public static class Watchlist
{
    /// <summary>Set when the mod starts, before any feature reads it.</summary>
    public static WatchedKeys Current { get; private set; }

    public static void Load() => Current = new SettingsPage("Watchlist", "Watchlist").Watched("Monsters");
}
