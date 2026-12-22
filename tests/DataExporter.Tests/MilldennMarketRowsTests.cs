using System;
using System.Collections.Generic;
using DataExporter.Exporters;
using DataExporter.Models;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using Xunit;

namespace DataExporter.Tests;

public sealed class MilldennMarketRowsTests
{
    private static readonly Dictionary<string, MilldennMarketRows.Item> Items = new(StringComparer.Ordinal)
    {
        ["potion"] = new(50, 10),
        ["rod"] = new(1, 11),
        ["herb"] = new(20, 2),
        ["sword"] = new(1, 40),
        ["axe"] = new(1, 90),
        ["ring"] = new(1, 100),
        ["crown"] = new(1, 500),
        ["knot"] = new(1, 3600),
    };

    // A find roll that misses every find list at the first draw's 240 seconds.
    private const float NoFind = 1f;
    private const float BossFind = 0.0060f;
    private const float DungeonFind = 0f;
    private const float MarketFind = 0.0075f;

    [Fact]
    public void ReferencesRoundTripWithoutLosingOrderOrNulls()
    {
        var data = Market();
        data.lists[0].item_ids.AddRange(new[] { "rod", "potion" });
        var json = JObject.Parse(ExportJson.Serialize(data));
        Assert.Equal(JTokenType.Null, json["lists"]![3]!["shelf_index"]!.Type);
        Assert.Equal(JTokenType.Null, json["lists"]![3]!["weight"]!.Type);
        Assert.Equal(JTokenType.Null, json["lists"]![3]!["price_multiplier"]!.Type);
        Assert.Equal(20, (int)json["lists"]![4]!["price_multiplier"]!);
        Assert.True((bool)json["lists"]![2]!["first_lot_only"]!);
        var copy = JsonConvert.DeserializeObject<MilldennMarketData>(json.ToString());
        Assert.NotNull(copy);
        MilldennMarketRows.ValidateReferences(copy, Items);
        Assert.Equal(new[] { "potion", "rod", "potion" }, copy.lists[0].item_ids);
        Assert.Equal(new[] { "ring" }, copy.lists[3].item_ids);
        Assert.Equal(new[] { "crown" }, copy.lists[4].item_ids);
        Assert.Equal(new[] { "knot" }, copy.lists[5].item_ids);
        Assert.Equal("crescent_coast", copy.zone_id);
        Assert.Equal("zone_trigger_milldenn", copy.sub_zone_id);
    }

    [Fact]
    public void MissingItemNamesTheReferenceAndList()
    {
        var data = Market();
        data.lists[5].item_ids.Add("missing_knot");
        var error = Assert.Throws<InvalidOperationException>(() => MilldennMarketRows.ValidateReferences(data, Items));
        Assert.Contains("missing_knot", error.Message);
        Assert.Contains("market_finds", error.Message);
    }

    [Fact]
    public void EmptyShelfFailsValidation()
    {
        var data = Market();
        data.lists[0].item_ids.Clear();
        var error = Assert.Throws<InvalidOperationException>(() => MilldennMarketRows.ValidateReferences(data, Items));
        Assert.Contains("potions", error.Message);
    }

    [Theory]
    [InlineData(BossFind, "ring", 800)]
    [InlineData(DungeonFind, "crown", 10000)]
    [InlineData(MarketFind, "knot", 18000)]
    public void FindStartsOpeningAndBlocksEquipment(float roll, string item, long gold)
    {
        var result = new MilldennMarketRows.Market(5).Tick(Market(), Items, 10, () => roll, (min, _) => min);
        Assert.Equal(new MilldennMarketRows.Lot(5, item, 1, gold), result.Lots[0]);
        Assert.DoesNotContain(result.Lots, lot => lot.Category == 4);
        Assert.Equal(190, result.EndsAt);
    }

    [Fact]
    public void ExclusiveIntervalDependsOnStaffedStalls()
    {
        var data = Market();
        Assert.Equal("market_finds", MilldennMarketRows.FindKind(data, 240, 0.016f, 5));
        Assert.Null(MilldennMarketRows.FindKind(data, 240, 0.016f, 8));
        data.lists[4].item_ids.Clear();
        Assert.Equal("finds", MilldennMarketRows.FindKind(data, 240, DungeonFind));
    }

    [Fact]
    public void ArrivalKeepsUnsoldLotsAndEvictsOnlyTheOldestAtCapacity()
    {
        var data = Single();
        data.lists[0].item_ids.AddRange(new[] { "axe", "herb", "rod", "sword", "ring", "crown" });
        var market = new MilldennMarketRows.Market(1);
        MilldennMarketRows.Drawn At(double time) => market.Tick(data, Items, time, () => NoFind, (min, _) => min);
        var first = At(10);
        Assert.Single(first.Lots);
        Assert.Equal(first, At(189));
        var full = At(910);
        Assert.Equal(6, full.Lots.Count);
        Assert.Equal(first.Lots[0], full.Lots[0]);
        var next = At(1090);
        Assert.Equal(6, next.Lots.Count);
        Assert.Equal(full.Lots[1], next.Lots[0]);
        Assert.DoesNotContain(first.Lots[0], next.Lots);
    }

    [Fact]
    public void WeightedMaterialsSupplyTheirOwnQuantityAndPriceBand()
    {
        var data = Single();
        data.materials.Add("potion", new(4, 2, 4, 3, 6));
        var market = new MilldennMarketRows.Market(1);
        var opening = market.Tick(data, Items, 10, () => NoFind, (_, max) => max - 1);
        Assert.Equal(new MilldennMarketRows.Lot(0,"potion",4,240), Assert.Single(opening.Lots));
        Assert.Equal(opening.Lots, market.Tick(data, Items, 310, () => NoFind, (_, max) => max - 1).Lots);
    }

    [Theory]
    [InlineData(0, 1)]
    [InlineData(4, 1)]
    [InlineData(5, 0.75)]
    [InlineData(6, 0.5)]
    [InlineData(7, 0.25)]
    public void StaffedProbabilityCountsEveryMarketSizeAboveTheStallIndex(int index, double probability)
    {
        Assert.Equal(probability, MilldennMarketRows.StaffedProbability(index, 5, 8));
    }

    private static MilldennMarketData Market() => new("crescent_coast", "zone_trigger_milldenn", new Point2(1, 2), 8)
    {
        lists =
        {
            new("potions", "shelf", 0, 0, 13, 1, 4, false, null, new() { "potion" }),
            new("plants", "shelf", 1, 1, 7, 3, 9, false, null, new() { "herb" }),
            new("equipment_quality_3", "shelf", 7, 4, 11, 1, 1, true, null, new() { "axe" }),
            new("finds", "finds", null, 5, null, 1, 1, false, null, new() { "ring" }),
            new("dungeon_finds", "dungeon_finds", null, 5, null, 1, 1, false, 20, new() { "crown" }),
            new("market_finds", "market_finds", null, 5, null, 1, 1, false, null, new() { "knot" }),
            new("equipment_quality_2", "shelf", 6, 4, 4, 1, 1, false, null, new() { "sword" }),
        },
    };

    private static MilldennMarketData Single() => new("crescent_coast", "zone_trigger_milldenn", new Point2(1, 2), 8)
    {
        stock_lots_min = 3,
        stock_lots_max = 5,
        lists =
        {
            new("potions", "shelf", 0, 0, 13, 1, 4, false, null, new() { "potion" }),
        },
    };
}
