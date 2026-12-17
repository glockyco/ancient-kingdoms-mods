using Il2Cpp;

namespace PocketCompendium.Features.BestiaryPages.Ui;

internal static class BestiaryLootSlots
{
    /// <summary>
    /// The game's own loot slots. Since 0.10.7.3 the page builds up to 14 in <c>lootSlots</c>,
    /// the twelve named fields first.
    /// </summary>
    // Source: server-scripts/UIBestiaryDetail.cs:Awake — the page adds slots after loot11 until it holds 14.
    internal static UIBestiaryLoot[] From(UIBestiaryDetail detail)
    {
        var list = detail.lootSlots;
        if (list != null && list.Count > 0)
        {
            var slots = new UIBestiaryLoot[list.Count];
            for (var i = 0; i < slots.Length; i++)
                slots[i] = list[i];
            return slots;
        }

        return
        [
            detail.loot0, detail.loot1, detail.loot2, detail.loot3, detail.loot4, detail.loot5,
            detail.loot6, detail.loot7, detail.loot8, detail.loot9, detail.loot10, detail.loot11,
        ];
    }
}
