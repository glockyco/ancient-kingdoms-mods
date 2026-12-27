#nullable enable

using System;
using System.Linq;
using DataExporter.Models;
using Xunit;

namespace DataExporter.Tests;

public sealed class MonsterCatalogTests
{
    private static MonsterCreature Creature(int instance, string id, string? placement, int health, int? child = null) =>
        new(instance, new MonsterData(id, id, "Undead", "Warrior", ""),
            new MonsterVariantData(id) { health_base = health }, placement, child);

    [Fact]
    public void CreaturesWithEqualValuesShareAVariantNumberedByPlacementInAnyOrder()
    {
        static MonsterCreature[] Creatures() => new[]
        {
            Creature(1, "mummy", null, 90),
            Creature(2, "mummy", "mummy_the_molten_summit_5_5", 40),
            Creature(3, "mummy", "mummy_everfrost_90_1", 30),
            Creature(4, "mummy", "mummy_everfrost_100_1", 40),
        };

        foreach (var order in new[] { Creatures(), Creatures().Reverse().ToArray() })
        {
            var catalog = MonsterCatalog.Build(order, new SharedFields());

            Assert.Equal(new[] { ("mummy:1", 40), ("mummy:2", 30), ("mummy:3", 90) },
                catalog.Variants.Select(variant => (variant.id, variant.health_base)));
            Assert.Equal(new[] { "mummy:3", "mummy:1", "mummy:2", "mummy:1" },
                new[] { 1, 2, 3, 4 }.Select(instance => catalog.VariantIds[instance]));
        }
    }

    [Fact]
    public void CreaturesThatLeaveDifferentCreaturesBehindAreDifferentVariants()
    {
        var catalog = MonsterCatalog.Build(new[]
        {
            Creature(1, "shade", "shade_a", 10, child: 3),
            Creature(2, "shade", "shade_b", 10, child: 4),
            Creature(3, "remnant", null, 1),
            Creature(4, "remnant", null, 2),
        }, new SharedFields());

        Assert.Equal(new[] { ("shade:1", (string?)"remnant:1"), ("shade:2", "remnant:2") },
            catalog.Variants.Where(variant => variant.monster_id == "shade")
                .Select(variant => (variant.id, variant.on_death_variant_id)));
    }

    [Fact]
    public void EveryDifferenceInASharedFieldIsReportedAtOnceWithItsPlacements()
    {
        var shared = new SharedFields();
        shared.Verify();
        var boss = Creature(2, "mummy", "mummy_b", 10);
        boss.Identity.is_boss = true;
        boss.Identity.lore_boss = "Old";
        MonsterCatalog.Build(new[]
        {
            Creature(1, "mummy", "mummy_a", 10), boss, Creature(3, "mummy", null, 10),
        }, shared);
        shared.Take("guide", new[]
        {
            ("guide_a", new NpcData("guide", "Guide", "Elf")), ("guide_b", new NpcData("guide", "Guide", "Orc")),
        });

        var message = Assert.Throws<InvalidOperationException>(shared.Verify).Message;

        Assert.Contains("mummy.is_boss: false at mummy_a, template; true at mummy_b", message);
        Assert.Contains("mummy.lore_boss: null at mummy_a, template; \"Old\" at mummy_b", message);
        Assert.Contains("guide.race: \"Elf\" at guide_a; \"Orc\" at guide_b", message);
    }
}
