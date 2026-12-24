using System;
using Il2Cpp;
using PocketCompendium.Core;

namespace PocketCompendium.Features.BestiaryPages;

internal static class BestiaryPageOpener
{
    internal static bool Open(Monster monster)
    {
        if (monster == null || string.IsNullOrEmpty(monster.nameEntity))
            return false;

        try
        {
            return OpenCore(monster);
        }
        catch (Exception ex)
        {
            Log.Warning($"Could not open Bestiary details for '{monster.nameEntity}': {ex.Message}");
            return false;
        }
    }

    private static bool OpenCore(Monster monster)
    {
        var journal = UIJournal.singleton;
        var detail = UIBestiaryDetail.singleton;
        if (journal == null || journal.panel == null || detail == null)
            return false;

        // OpenBestiary replaces the page with the player's boss or elite target, so the monster is
        // shown again afterwards. A monster outside the Bestiary list still gets its page.
        detail.monster = monster;
        journal.OpenBestiary();
        detail.Show(monster);
        if (journal.rectTransformJournal != null)
            journal.rectTransformJournal.SetAsLastSibling();

        if (BestiaryPagesFeature.Active)
            Patches.UIBestiaryDetailPatch.Draw(detail);
        return true;
    }
}
