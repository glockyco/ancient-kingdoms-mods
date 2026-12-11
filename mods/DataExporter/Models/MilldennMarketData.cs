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
    public int lot_seconds_min { get; init; } = MilldennMarketRules.LotSecondsMin;
    public int lot_seconds_max { get; init; } = MilldennMarketRules.LotSecondsMax;
    public int sold_seconds_min { get; init; } = MilldennMarketRules.SoldSecondsMin;
    public int sold_seconds_max { get; init; } = MilldennMarketRules.SoldSecondsMax;
    public int corpse_seconds { get; init; } = MilldennMarketRules.CorpseSeconds;
    public int call_seconds_min { get; init; } = MilldennMarketRules.CallSecondsMin;
    public int call_seconds_max { get; init; } = MilldennMarketRules.CallSecondsMax;
    public int price_percent_min { get; init; } = MilldennMarketRules.PricePercentMin;
    public int price_percent_max { get; init; } = MilldennMarketRules.PricePercentMax;
    public int find_time_constant_seconds { get; init; } = MilldennMarketRules.FindTimeConstantSeconds;
    public int find_dt_max_seconds { get; init; } = MilldennMarketRules.FindDtMaxSeconds;
    public int find_dt_first_seconds { get; init; } = MilldennMarketRules.FindDtFirstSeconds;
    public double market_find_factor { get; init; } = MilldennMarketRules.MarketFindFactor;
    public float buy_range { get; init; } = MilldennMarketRules.BuyRange;
    public List<MilldennMarketList> lists { get; } = new();
}

public sealed record MilldennMarketStall(int index, float x, float y, double staffed_probability);

public sealed record MilldennMarketList(
    string id,
    string kind,
    [property: JsonProperty(NullValueHandling = NullValueHandling.Include)] int? shelf_index,
    int category,
    [property: JsonProperty(NullValueHandling = NullValueHandling.Include)] int? weight,
    int quantity_min,
    int quantity_max,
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
    // Source: server-scripts/AmbientAdventurer.cs:CmdBuyMarketLot — Buying requires a distance of at most 2.4 units.
    public const float BuyRange = 2.4f;
    // Source: server-scripts/MilldennMarketGoods.cs:Draw — Unsold lots last 180 through 300 seconds.
    public const int LotSecondsMin = 180, LotSecondsMax = 300;
    // Source: server-scripts/MilldennMarketLot.cs:AfterSale — Sold lots leave the stall empty for 120 through 300 seconds.
    public const int SoldSecondsMin = 120, SoldSecondsMax = 300;
    // Source: server-scripts/MilldennMarketGoods.cs:Draw — Prices round up after applying an integer multiplier of 200 through 500 percent.
    public const int PricePercentMin = 200, PricePercentMax = 500;
    // Source: server-scripts/MilldennMarketGoods.cs:RollFind — The elapsed time starts at 240 seconds and is clamped to 0 through 300 thereafter.
    public const int FindDtFirstSeconds = 240, FindDtMaxSeconds = 300;
    // Source: server-scripts/MilldennMarketGoods.cs:RollFind — The exponential find roll uses a time constant of 35100 seconds.
    public const int FindTimeConstantSeconds = 35100;
    // Source: server-scripts/MilldennMarketGoods.cs:RollFind — The market-only interval ends at 1.25 times the boss find threshold.
    public const double MarketFindFactor = 1.25;
    // Source: server-scripts/MilldennMarketGoods.cs:Pick — Item selection keeps the previous five picks for the stall.
    public const int RecentCount = 5;
    // Source: server-scripts/MilldennMarketGoods.cs:Draw — Equipment shelves share category 4, provisions use 6 and sundries use 7.
    public static int ShelfCategory(int index) => index switch
    {
        8 => 6,
        9 => 7,
        _ => System.Math.Min(index, 4),
    };
    // Source: server-scripts/MilldennMarketGoods.cs:Draw — Both find lists use category 5.
    public const int FindCategory = 5;
    // Source: server-scripts/MilldennMarketGoods.cs:Draw — Category supplies the inclusive range before the item's stack cap.
    public static (int Min, int Max) QuantityRange(int category) => category switch
    {
        4 or FindCategory => (1, 1),
        3 or 7 => (1, 3),
        0 or 6 => (1, 4),
        _ => (3, 9),
    };
}
