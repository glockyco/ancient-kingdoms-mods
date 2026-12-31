// Oblivious, because Pocket Compendium's game references hide the compiler's nullable attributes.
#nullable disable

namespace AncientKingdomsMods.Shared.Updates;

/// <summary>
/// What the player's answer to the first-start question permits. Only the answers named here permit
/// anything, so no answer, or one a later version adds, contacts nothing.
/// </summary>
internal static class UpdatePermission
{
    /// <summary>Whether Pocket Compendium may contact the website. <see cref="UpdateClient"/> refuses to work without it.</summary>
    public static bool AllowsContact(this UpdateAnswer? answer) => answer is UpdateAnswer.Tell or UpdateAnswer.Install;

    /// <summary>Whether a new version may be downloaded and installed without a click.</summary>
    public static bool AllowsInstalling(this UpdateAnswer? answer) => answer is UpdateAnswer.Install;
}
