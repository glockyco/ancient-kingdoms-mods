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

    [Fact]
    public void StockTakesOneShelfPerCategoryAndEndsWhenNoShelfIsLeft()
    {
        // Five lots wanted. Epic equipment wins the first pick, which uses up the equipment
        // category, so only potions and plants remain and the stock ends after three lots.
        var result = Draw(new(), Market(), NoFind,
            (3, 6, 5),
            (0, 13, 12), (0, 20, 19), (0, 31, 0), (0, 35, 34),
            (0, 1, 0), (200, 501, 200),
            (0, 13, 12), (0, 20, 19),
            (0, 1, 0), (1, 5, 2), (200, 501, 300),
            (0, 7, 0),
            (0, 1, 0), (3, 10, 9), (200, 501, 500),
            (180, 301, 300));
        Assert.Equal(new MilldennMarketRows.Drawn(new MilldennMarketRows.Lot[]
        {
            new(4, "axe", 1, 180),
            new(0, "potion", 2, 60),
            new(1, "herb", 9, 90),
        }, 300), result);
    }

    [Fact]
    public void EpicEquipmentIsOfferedOnlyAsTheFirstLot()
    {
        // Potions come first, so equipment can only come from the magic shelf afterwards.
        var result = Draw(new(), Market(), NoFind,
            (3, 6, 3),
            (0, 13, 0), (0, 20, 19), (0, 31, 30), (0, 35, 34),
            (0, 1, 0), (1, 5, 1), (200, 501, 200),
            (0, 7, 0), (0, 11, 0),
            (0, 1, 0), (200, 501, 250),
            (0, 7, 0),
            (0, 1, 0), (3, 10, 3), (200, 501, 200),
            (180, 301, 180));
        Assert.Equal(new[] { "potion", "sword", "herb" }, Ids(result));
    }

    [Theory]
    [InlineData(BossFind, "ring", 200)]
    [InlineData(MarketFind, "knot", 7200)]
    public void FindTakesTheFirstLotAndTheEquipmentCategory(float roll, string item, long gold)
    {
        var result = Draw(new(), Market(), roll,
            (3, 6, 3),
            (0, 1, 0), (200, 501, 200),
            (0, 13, 12), (0, 20, 19),
            (0, 1, 0), (1, 5, 1), (200, 501, 200),
            (0, 7, 0),
            (0, 1, 0), (3, 10, 3), (200, 501, 200),
            (180, 301, 180));
        Assert.Equal(new MilldennMarketRows.Lot(5, item, 1, gold), result.Lots[0]);
        Assert.Equal(new[] { item, "potion", "herb" }, Ids(result));
    }

    [Fact]
    public void DungeonFindCostsTwentyTimesThePriceWithoutARoll()
    {
        var result = Draw(new(), Market(), DungeonFind,
            (3, 6, 3),
            (0, 1, 0),
            (0, 13, 12), (0, 20, 19),
            (0, 1, 0), (1, 5, 1), (200, 501, 200),
            (0, 7, 0),
            (0, 1, 0), (3, 10, 3), (200, 501, 200),
            (180, 301, 180));
        Assert.Equal(new MilldennMarketRows.Lot(5, "crown", 1, 10000), result.Lots[0]);
    }

    [Fact]
    public void EmptyDungeonListLeavesTheWholeBossIntervalToBossFinds()
    {
        var data = Market();
        data.lists[4].item_ids.Clear();
        var result = Draw(new(), data, DungeonFind,
            (3, 6, 3),
            (0, 1, 0), (200, 501, 200),
            (0, 13, 12), (0, 20, 19),
            (0, 1, 0), (1, 5, 1), (200, 501, 200),
            (0, 7, 0),
            (0, 1, 0), (3, 10, 3), (200, 501, 200),
            (180, 301, 180));
        Assert.Equal("ring", result.Lots[0].ItemId);
    }

    [Fact]
    public void EmptySelectedFindListFallsThroughToShelves()
    {
        var data = Market();
        data.lists[3].item_ids.Clear();
        var result = Draw(new(), data, BossFind,
            (3, 6, 3),
            (0, 13, 0), (0, 20, 19), (0, 31, 30), (0, 35, 34),
            (0, 1, 0), (1, 5, 1), (200, 501, 200),
            (0, 7, 0), (0, 11, 11),
            (0, 1, 0), (3, 10, 3), (200, 501, 200),
            (0, 4, 0),
            (0, 1, 0), (200, 501, 200),
            (180, 301, 180));
        Assert.Equal(new[] { "potion", "herb", "sword" }, Ids(result));
    }

    [Fact]
    public void DuplicateItemSpendsItsRollsButIsLeftOut()
    {
        var data = Market();
        data.lists[1].item_ids[0] = "potion";
        var result = Draw(new(), data, NoFind,
            (3, 6, 3),
            (0, 13, 0), (0, 20, 19), (0, 31, 30), (0, 35, 34),
            (0, 1, 0), (1, 5, 1), (200, 501, 200),
            (0, 7, 0), (0, 11, 11),
            (0, 1, 0), (3, 10, 3), (200, 501, 200),
            (0, 4, 0),
            (0, 1, 0), (200, 501, 200),
            (180, 301, 180));
        Assert.Equal(new[] { "potion", "sword" }, Ids(result));
    }

    [Fact]
    public void RecentPickRerollsUnseenEntriesThenAvoidsTheLastPickWhenAllAreRecent()
    {
        var data = Single();
        data.lists[0].item_ids.Add("rod");
        var stock = new MilldennMarketRows.Stock();
        Assert.Equal("potion", Draw(stock, data, NoFind, (3, 6, 3), (0, 13, 0), (0, 2, 0),
            (1, 5, 1), (200, 501, 200), (180, 301, 180)).Lots[0].ItemId);
        Assert.Equal("rod", Draw(stock, data, NoFind, (3, 6, 3), (0, 13, 0), (0, 2, 0), (0, 1, 0),
            (1, 5, 1), (200, 501, 200), (180, 301, 180)).Lots[0].ItemId);
        Assert.Equal("potion", Draw(stock, data, NoFind, (3, 6, 3), (0, 13, 0), (0, 2, 1), (1, 2, 1),
            (1, 5, 1), (200, 501, 200), (180, 301, 180)).Lots[0].ItemId);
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

    private static string[] Ids(MilldennMarketRows.Drawn drawn) =>
        Array.ConvertAll(new List<MilldennMarketRows.Lot>(drawn.Lots).ToArray(), lot => lot.ItemId);

    private static MilldennMarketRows.Drawn Draw(MilldennMarketRows.Stock stock, MilldennMarketData data,
        float value, params (int Min, int Max, int Result)[] rolls)
    {
        var remaining = new Queue<(int Min, int Max, int Result)>(rolls);
        var findRolls = 0;
        var result = stock.Draw(data, Items, 0, () =>
        {
            findRolls++;
            return value;
        }, (min, max) =>
        {
            var roll = remaining.Dequeue();
            Assert.Equal((roll.Min, roll.Max), (min, max));
            return roll.Result;
        });
        Assert.Empty(remaining);
        Assert.Equal(1, findRolls);
        Assert.NotNull(result);
        return result;
    }

    // Weights: potions 13, plants 7, magic equipment 4, epic equipment 11 (first lot only).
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
