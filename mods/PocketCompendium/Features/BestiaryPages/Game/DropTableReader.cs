using System.Collections.Generic;
using Il2Cpp;
using PocketCompendium.Features.BestiaryPages.Model;

namespace PocketCompendium.Features.BestiaryPages.Game;

/// <summary>
/// Builds the drop chance calculation's inputs from a monster's own table, in the game build the
/// mod runs in, with the same rules the website's export applies. The rolls also get the player's
/// and the world's bonuses, which the export cannot know.
/// </summary>
internal static class DropTableReader
{
    public static List<DropEntry> Read(Monster monster)
    {
        var entries = new List<DropEntry>();
        var table = monster != null ? monster.dropChances : null;
        if (table == null) return entries;
        double hunt = HuntBonus(monster);
        double realm = RealmBonus(monster);

        foreach (var chance in table)
        {
            var item = chance != null ? chance.item : null;
            if (item == null) continue;

            // Source: server-scripts/Monster.cs:OnDeath; Monster.cs:TryAddBossDrop. A quest item, and
            // for a boss also an item a gather quest asks for, drops only for a player who needs it.
            bool questBranch = item.isOnlyQuestItem || item.hasGatherQuest;
            var random = questBranch ? null : item.TryCast<RandomItem>();
            entries.Add(new DropEntry
            {
                ItemId = Id(item),
                ItemName = item.nameItem,
                Probability = chance.probability,
                RollBonus = (item.quality > 0 ? hunt : 0) + (chance.probability > 0f && RealmRaises(item) ? realm : 0),
                CountsAsEquipment = CountsAsEquipment(item),
                RequiresQuest = item.isOnlyQuestItem || (monster.isBoss && item.hasGatherQuest),
                RandomItems = random != null ? Outcomes(random) : null,
            });
        }

        return entries;
    }

    /// <summary>What the player's Hunter level adds to each roll of a hunt animal's items above common quality.</summary>
    // Source: server-scripts/Monster.cs:OnDeath.
    public static double HuntBonus(Monster monster)
    {
        var player = Player.localPlayer;
        return monster.isHunt && !monster.isBoss && player != null ? player.hunterLevel / 2.0 : 0;
    }

    /// <summary>What the players in the world add to each equipment roll of a boss or elite.</summary>
    // Source: server-scripts/RealmStrength.cs:DropChance.
    public static double RealmBonus(Monster monster) =>
        monster.isBoss || monster.isElite ? RealmTier.Current * 0.02 : 0;

    // Source: server-scripts/RealmStrength.cs:DropChance.
    private static bool RealmRaises(ScriptableItem item) =>
        item.TryCast<EquipmentItem>() != null && item.TryCast<AugmentItem>() == null && item.TryCast<AmmoItem>() == null;

    // The website's export names items the same way.
    public static string Id(ScriptableItem item) => DataExporter.GameIds.Sanitize(item.name);

    // Source: server-scripts/Monster.cs:CountsAsGuaranteedBossEquipment.
    private static bool CountsAsEquipment(ScriptableItem item) =>
        item.quality > 0 && item.TryCast<EquipmentItem>() != null && item.TryCast<AugmentItem>() == null;

    private static DropOutcome[] Outcomes(RandomItem random)
    {
        var outcomes = new List<DropOutcome>();
        if (random.items != null)
        {
            foreach (var child in random.items)
            {
                if (child == null) continue;
                outcomes.Add(new DropOutcome { ItemId = Id(child), CountsAsEquipment = CountsAsEquipment(child) });
            }
        }

        return outcomes.ToArray();
    }
}
