#nullable enable

using System.Collections.Generic;
using Newtonsoft.Json;

namespace DataExporter.Models;

public sealed class MilldennMarketData
{
    public MilldennMarketData(string zone_id, string sub_zone_id, Point2 fountain, int stall_count_max)
    {
        this.zone_id = zone_id;
        this.sub_zone_id = sub_zone_id;
        this.fountain = fountain;
        this.stall_count_max = stall_count_max;
    }

    public string zone_id { get; }
    public string sub_zone_id { get; }
    public Point2 fountain { get; }
    public List<MilldennMarketStall> stalls { get; } = new();
    public int stall_count_min { get; init; } = MilldennMarketRules.StallCountMin;
    public int stall_count_max { get; }
    public int trader_level_min { get; init; } = MilldennMarketRules.TraderLevelMin;
    public int trader_level_max { get; init; } = MilldennMarketRules.TraderLevelMax;
    public int stock_lots_min { get; init; } = MilldennMarketRules.StockLotsMin;
    public int stock_lots_max { get; init; } = MilldennMarketRules.StockLotsMax;
    public int stock_seconds_min { get; init; } = MilldennMarketRules.StockSecondsMin;
    public int stock_seconds_max { get; init; } = MilldennMarketRules.StockSecondsMax;
    public int corpse_seconds { get; init; } = MilldennMarketRules.CorpseSeconds;
    public int call_seconds_min { get; init; } = MilldennMarketRules.CallSecondsMin;
    public int call_seconds_max { get; init; } = MilldennMarketRules.CallSecondsMax;
    public int price_percent_min { get; init; } = MilldennMarketRules.PricePercentMin;
    public int price_percent_max { get; init; } = MilldennMarketRules.PricePercentMax;
    public int find_time_constant_seconds { get; init; } = MilldennMarketRules.FindTimeConstantSeconds;
    public int capacity { get; init; } = MilldennMarketRules.Capacity;
    public Dictionary<string, MaterialOffer> materials { get; } = new();
    public int find_dt_first_seconds { get; init; } = MilldennMarketRules.FindDtFirstSeconds;
    public int exclusive_seconds { get; init; } = MilldennMarketRules.ExclusiveSeconds;
    public double dungeon_find_share { get; init; } = MilldennMarketRules.DungeonFindShare;
    public int find_blocks_category { get; init; } = MilldennMarketRules.FindBlocksCategory;
    public float buy_range { get; init; } = MilldennMarketRules.BuyRange;
    public List<MilldennMarketList> lists { get; } = new();
}

public sealed record MaterialOffer(int weight, int min_amount, int max_amount, int min_price, int max_price);

public sealed record MilldennMarketStall(int index, float x, float y, double staffed_probability);

/// <summary>
/// One shelf or find list. A shelf with <c>first_lot_only</c> is offered only as a stock's first
/// lot. A list with a <c>price_multiplier</c> charges that multiple of the item's price instead of
/// the rolled percentage.
/// </summary>
public sealed record MilldennMarketList(
    string id,
    string kind,
    [property: JsonProperty(NullValueHandling = NullValueHandling.Include)] int? shelf_index,
    int category,
    [property: JsonProperty(NullValueHandling = NullValueHandling.Include)] int? weight,
    int quantity_min,
    int quantity_max,
    bool first_lot_only,
    [property: JsonProperty(NullValueHandling = NullValueHandling.Include)] int? price_multiplier,
    List<string> item_ids);

internal static class MilldennMarketRules
{
    // Source: server-scripts/AmbientWorldPopulation.cs:PopulateMarketStands — Staffed stall count rolls from 5 through the number of stands.
    public const int StallCountMin = 5;
    // Source: server-scripts/AmbientWorldPopulation.cs:PopulateMarketStands — Market traders roll levels 10 through 50.
    public const int TraderLevelMin = 10, TraderLevelMax = 50;
    // Source: server-scripts/AmbientWorldPopulation.cs:PopulateMarketStands — A trader's corpse remains for 30 seconds before replacement.
    public const int CorpseSeconds = 30;
    // Source: server-scripts/AmbientAdventurer.cs:TickMarketStall — Traders schedule their next call 65 to 105 seconds later.
    public const int CallSecondsMin = 65, CallSecondsMax = 105;
    // Source: server-scripts/AmbientAdventurer.cs:UserCode_CmdBuyMilldennOffer__Int32__Int32__NetworkConnectionToClient — Buying requires a distance of at most 2.4 units.
    public const float BuyRange = 2.4f;
    // Source: server-scripts/MilldennMarketGoods.cs:Advance — Opening stock starts with three to five draws.
    public const int StockLotsMin = 3, StockLotsMax = 5;
    // Source: server-scripts/MilldennMarketGoods.cs:Advance,AfterSale — Each stall adds one offer every 180 through 300 seconds. A sale leaves the next arrival unchanged.
    public const int StockSecondsMin = 180, StockSecondsMax = 300;
    // Source: server-scripts/MilldennMarketGoods.cs:MakeLot — Ordinary goods cost 200 through 500 percent, rounded up.
    public const int PricePercentMin = 200, PricePercentMax = 500;
    // Source: server-scripts/MilldennMarketGoods.cs:Advance — Stalls drop the oldest lot at six offers.
    public const int Capacity = 6;
    // Source: server-scripts/MilldennMarketGoods.cs:24 — Opening rolls use a 240 second interval.
    public const int FindDtFirstSeconds = 240;
    // Source: server-scripts/MilldennMarketGoods.cs:TryOffer — The exponential find roll uses a time constant of 35100 seconds.
    public const int FindTimeConstantSeconds = 35100;
    // Source: server-scripts/MilldennMarketGoods.cs:TryOffer — The exclusive interval is the stall interval divided by 4500 seconds and the stall count.
    public const int ExclusiveSeconds = 4500;
    // Source: server-scripts/MilldennMarketGoods.cs:TryOffer — The lowest 5% of the boss find interval offers a dungeon find when that list has items.
    public const double DungeonFindShare = 0.05;
    // Source: server-scripts/MilldennMarketGoods.cs:MakeLot — A dungeon find costs 20 times the item's price.
    public const int DungeonFindPriceMultiplier = 20;
    // Source: server-scripts/MilldennMarketGoods.cs:TryOffer — An opening find blocks the equipment category during opening.
    public const int FindBlocksCategory = 4;
    // Source: server-scripts/MilldennMarketGoods.cs:TryOffer — Epic equipment is eligible on opening draw one and subsequent arrivals.
    public const int FirstLotOnlyShelf = 7;
    // Source: server-scripts/MilldennMarketGoods.cs:Category — Equipment shelves share category 4, provisions use 6 and sundries use 7.
    public static int ShelfCategory(int index) => index switch
    {
        8 => 6,
        9 => 7,
        _ => System.Math.Min(index, 4),
    };
    // Source: server-scripts/MilldennMarketGoods.cs:TryOffer — Every find list uses category 5.
    public const int FindCategory = 5;
    // Source: server-scripts/MilldennMarketGoods.cs:MakeLot — Category supplies the inclusive range before the item's stack cap.
    public static (int Min, int Max) QuantityRange(int category) => category switch
    {
        4 or FindCategory => (1, 1),
        7 => (1, 3),
        0 or 6 => (1, 4),
        1 or 2 => (1, 9),
        3 => (1, 3),
        _ => throw new System.ArgumentOutOfRangeException(nameof(category)),
    };
}
