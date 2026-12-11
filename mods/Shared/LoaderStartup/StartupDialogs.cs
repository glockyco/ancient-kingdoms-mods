#nullable enable
namespace AncientKingdomsMods.Shared.LoaderStartup;

/// <summary>The dialogs a start without mods shows before the game window.</summary>
internal static class StartupDialogs
{
    public const string Title = "Pocket Compendium";

    private const string Unsupported = "Ancient Kingdoms was updated, and MelonLoader can't load mods for this version yet. The game starts without them. ";

    /// <param name="installsUpdates">Whether the player answered "Install updates for me".</param>
    public static string Text(StartupReason reason, bool installsUpdates) => reason switch
    {
        StartupReason.Unsupported when installsUpdates =>
            Unsupported + "When a fixed MelonLoader is out, Pocket Compendium installs it as the game starts.",
        StartupReason.Unsupported =>
            Unsupported + "When a fixed MelonLoader is out, download it from ancient-kingdoms.compendiums.org/mods/install.",
        StartupReason.SafeMode =>
            "The game closed unexpectedly twice in a row with mods, so it starts without them until Ancient Kingdoms, MelonLoader or a mod is updated.",
        StartupReason.Restart =>
            "Pocket Compendium updated MelonLoader. The game starts without mods this time. Start it again to load them.",
        _ => throw new System.ArgumentOutOfRangeException(nameof(reason), reason, "Only a start without mods for a reason the player should hear has a dialog."),
    };
}
