#nullable enable

using System;
using System.Collections.Generic;
using System.Linq;
using DataExporter.Models;

namespace DataExporter;

/// <summary>
/// A placed monster, or a prefab that the game spawns monsters from. <see cref="PlacementId"/> is
/// null for a prefab. <see cref="OnDeathInstanceId"/> is the monster that can spawn when it dies.
/// </summary>
public sealed record MonsterCreature(
    int InstanceId, MonsterData Identity, MonsterVariantData Variant, string? PlacementId, int? OnDeathInstanceId);

/// <summary>
/// All monsters and their variants. A variant ID is the monster ID and a number, such as skeleton:2.
/// The numbers follow the smallest placement ID of each variant, because Unity's order can change.
/// Variants without a placement come last.
/// </summary>
public sealed record MonsterCatalog(
    List<MonsterData> Monsters, List<MonsterVariantData> Variants, Dictionary<int, string> VariantIds)
{
    public static MonsterCatalog Build(IReadOnlyCollection<MonsterCreature> creatures, SharedFields shared)
    {
        var byInstance = creatures.ToDictionary(creature => creature.InstanceId);
        var monsters = new List<MonsterData>();
        var variants = new List<(MonsterVariantData Row, int? OnDeathInstanceId)>();
        var variantIds = new Dictionary<int, string>();

        // Monsters that differ only in what spawns on their death are different variants.
        var contents = creatures.ToDictionary(creature => creature.InstanceId, creature => ExportJson.Serialize(
            creature.OnDeathInstanceId is { } child
                ? new object[] { creature.Variant, byInstance[child].Identity, byInstance[child].Variant }
                : new object[] { creature.Variant }));

        foreach (var monster in creatures.GroupBy(creature => creature.Identity.id, StringComparer.Ordinal))
        {
            monsters.Add(shared.Take(monster.Key,
                monster.Select(creature => (creature.PlacementId ?? "template", creature.Identity)).ToList()));
            var number = 0;
            foreach (var group in monster.GroupBy(creature => contents[creature.InstanceId], StringComparer.Ordinal)
                         .Select(group => (Content: group.Key, Creatures: group.ToList(),
                             First: group.Select(creature => creature.PlacementId).Min(StringComparer.Ordinal)))
                         .OrderBy(group => group.First == null)
                         .ThenBy(group => group.First, StringComparer.Ordinal)
                         .ThenBy(group => group.Content, StringComparer.Ordinal))
            {
                var row = group.Creatures[0].Variant;
                row.id = $"{monster.Key}:{++number}";
                foreach (var creature in group.Creatures)
                    variantIds.Add(creature.InstanceId, row.id);
                variants.Add((row, group.Creatures[0].OnDeathInstanceId));
            }
        }
        foreach (var (row, child) in variants)
            if (child is { } instance)
                row.on_death_variant_id = variantIds[instance];

        return new MonsterCatalog(
            ExportJson.SortedRows(monsters, row => row.id, "monsters"),
            variants.Select(variant => variant.Row)
                .OrderBy(row => row.monster_id, StringComparer.Ordinal)
                .ThenBy(row => int.Parse(row.id.AsSpan(row.monster_id.Length + 1)))
                .ToList(),
            variantIds);
    }
}
