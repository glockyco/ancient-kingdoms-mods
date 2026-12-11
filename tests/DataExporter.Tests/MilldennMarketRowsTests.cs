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
        ["ring"] = new(1, 100),
        ["knot"] = new(1, 3600),
    };

    [Fact]
    public void ReferencesRoundTripWithoutLosingOrderOrNulls()
    {
        var data = Market();
        data.lists[0].item_ids.AddRange(new[] { "rod", "potion" });
        var json = JObject.Parse(ExportJson.Serialize(data));
        Assert.Equal(JTokenType.Null, json["lists"]![1]!["shelf_index"]!.Type);
        Assert.Equal(JTokenType.Null, json["lists"]![1]!["weight"]!.Type);
        var copy = JsonConvert.DeserializeObject<MilldennMarketData>(json.ToString());
        Assert.NotNull(copy);
        MilldennMarketRows.ValidateReferences(copy, Items);
        Assert.Equal(new[] { "potion", "rod", "potion" }, copy.lists[0].item_ids);
        Assert.Equal(new[] { "ring" }, copy.lists[1].item_ids);
        Assert.Equal(new[] { "knot" }, copy.lists[2].item_ids);
        Assert.Equal("crescent_coast", copy.zone_id);
        Assert.Equal("zone_trigger_milldenn", copy.sub_zone_id);
    }

    [Fact]
    public void MissingItemNamesTheReferenceAndList()
    {
        var data = Market();
        data.lists[2].item_ids.Add("missing_knot");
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
    public void DuplicateEntriesKeepTheirOrdinalsAndQuantityIsCappedBeforePricing()
    {
        var data = Market();
        data.lists[0].item_ids.AddRange(new[] { "potion", "rod" });
        var result = Draw(new(), data, 1, (0, 13, 12), (0, 3, 2), (1, 5, 4), (200, 501, 201), (180, 301, 300));
        Assert.Equal(new MilldennMarketRows.Lot(0, "rod", 1, 23, 300), result);
    }

    [Theory]
    [InlineData(0, "ring", 200)]
    [InlineData(0.0075f, "knot", 7200)]
    public void FindDrawsPickFromTheSelectedListWithoutRollingQuantity(float roll, string item, long gold)
    {
        var result = Draw(new(), Market(), roll, (0, 1, 0), (200, 501, 200), (180, 301, 180));
        Assert.Equal(new MilldennMarketRows.Lot(5, item, 1, gold, 180), result);
    }

    [Theory]
    [InlineData(0, 1)]
    [InlineData(0.0075f, 2)]
    public void EmptySelectedFindListFallsThroughToShelves(float roll, int listIndex)
    {
        var data = Market();
        data.lists[listIndex].item_ids.Clear();
        var result = Draw(new(), data, roll, (0, 13, 0), (0, 1, 0), (1, 5, 1), (200, 501, 200), (180, 301, 180));
        Assert.Equal(new MilldennMarketRows.Lot(0, "potion", 1, 20, 180), result);
    }

    [Fact]
    public void RecentPickRerollsUnseenEntriesThenAvoidsTheLastPickWhenAllAreRecent()
    {
        var data = Market();
        data.lists[0].item_ids.Add("rod");
        var stock = new MilldennMarketRows.Stock();
        Assert.Equal("potion", Draw(stock, data, 1, (0, 13, 0), (0, 2, 0),
            (1, 5, 1), (200, 501, 200), (180, 301, 180)).ItemId);
        Assert.Equal("rod", Draw(stock, data, 1, (0, 13, 0), (0, 2, 0), (0, 1, 0),
            (1, 5, 1), (200, 501, 200), (180, 301, 180)).ItemId);
        Assert.Equal("potion", Draw(stock, data, 1, (0, 13, 0), (0, 2, 1), (1, 2, 1),
            (1, 5, 1), (200, 501, 200), (180, 301, 180)).ItemId);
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

    private static MilldennMarketRows.Lot Draw(MilldennMarketRows.Stock stock, MilldennMarketData data,
        float value, params (int Min, int Max, int Result)[] rolls)
    {
        var remaining = new Queue<(int Min, int Max, int Result)>(rolls);
        var usedFindRoll = false;
        var result = stock.Draw(data, Items, 0, () =>
        {
            Assert.False(usedFindRoll);
            usedFindRoll = true;
            return value;
        }, (min, max) =>
        {
            Assert.True(usedFindRoll);
            var roll = remaining.Dequeue();
            Assert.Equal((roll.Min, roll.Max), (min, max));
            return roll.Result;
        });
        Assert.Empty(remaining);
        Assert.True(result.HasValue);
        return result.Value;
    }

    private static MilldennMarketData Market() => new("crescent_coast", "zone_trigger_milldenn", new Point2(1, 2), 8)
    {
        lists =
        {
            new("potions", "shelf", 0, 0, 13, 1, 4, new() { "potion" }),
            new("finds", "finds", null, 5, null, 1, 1, new() { "ring" }),
            new("market_finds", "market_finds", null, 5, null, 1, 1, new() { "knot" }),
        },
    };
}
