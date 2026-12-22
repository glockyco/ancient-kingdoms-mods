#nullable enable

using System;
using System.Collections.Generic;
using System.IO;
using Il2Cpp;
using MelonLoader;
using Newtonsoft.Json.Linq;
using DataExporter.Models;
using NativeBestiary = Il2CppSystem.Collections.Generic.IReadOnlyList<Il2Cpp.Monster>;
using NativeItems = Il2CppSystem.Collections.Generic.List<Il2Cpp.ScriptableItem>;
using Random = UnityEngine.Random;

namespace DataExporter.Exporters;

internal sealed class MilldennMarketExporter : BaseExporter
{
    private static readonly string[] ShelfIds =
    {
        "potions", "plants", "ores", "gems", "equipment_quality_0", "equipment_quality_1",
        "equipment_quality_2", "equipment_quality_3", "provisions", "sundries",
    };

    public MilldennMarketExporter(MelonLogger.Instance logger, string exportPath) : base(logger, exportPath) { }

    public override void Export()
    {
        var bosses = GameManager.singleton?.elitesBosses;
        if (bosses == null || bosses.Count == 0)
            throw new InvalidOperationException("Milldenn Market requires the loaded boss bestiary.");
        var bestiary = bosses.Cast<NativeBestiary>();

        var stands = AmbientWorldPopulation.marketStands;
        var fountain = AmbientWorldPopulation.marketFountain;
        // The fountain's authored zone boundary identifies the market's zone and sub-zone.
        var zone = GetZoneInfoFromPosition(fountain);
        if (string.IsNullOrEmpty(zone.ZoneId) || string.IsNullOrEmpty(zone.SubZoneId))
            throw new InvalidOperationException("Milldenn Market fountain has no zone or sub-zone.");
        var data = new MilldennMarketData(zone.ZoneId, zone.SubZoneId, new Point2(fountain.x, fountain.y), stands.Length);
        if (stands.Length < data.stall_count_min)
            throw new InvalidOperationException($"Milldenn Market has only {stands.Length} stands.");
        for (var i = 0; i < stands.Length; i++)
        {
            var stand = stands[i];
            data.stalls.Add(new(i, stand.x, stand.y,
                MilldennMarketRows.StaffedProbability(i, data.stall_count_min, data.stall_count_max)));
        }

        var items = ReadItems();
        var savedRandom = Random.state;
        try
        {
            MilldennMarketGoods.ResetCatalog();
            var shelves = MilldennMarketGoods.BuildCatalog(bestiary);
            var weights = MilldennMarketGoods.weights;
            if (shelves.Length != ShelfIds.Length || weights.Length != shelves.Length)
                throw new InvalidOperationException($"Milldenn Market expected {ShelfIds.Length} shelves with weights, got {shelves.Length} shelves and {weights.Length} weights.");
            for (var i = 0; i < shelves.Length; i++)
                data.lists.Add(ReadList(ShelfIds[i], MilldennMarketRows.Shelf, i,
                    MilldennMarketRules.ShelfCategory(i), weights[i], shelves[i],
                    firstLotOnly: i == MilldennMarketRules.FirstLotOnlyShelf));
            data.lists.Add(ReadList(MilldennMarketRows.Finds, MilldennMarketRows.Finds, null,
                MilldennMarketRules.FindCategory, null, MilldennMarketGoods.bossFinds));
            data.lists.Add(ReadList(MilldennMarketRows.DungeonFinds, MilldennMarketRows.DungeonFinds, null,
                MilldennMarketRules.FindCategory, null, MilldennMarketGoods.dungeonFinds,
                priceMultiplier: MilldennMarketRules.DungeonFindPriceMultiplier));
            data.lists.Add(ReadList(MilldennMarketRows.MarketFinds, MilldennMarketRows.MarketFinds, null,
                MilldennMarketRules.FindCategory, null, MilldennMarketGoods.marketFinds));
            foreach (var shelf in shelves)
                foreach (var item in shelf)
                    if (MilldennMarketGoods.materials.TryGetValue(item, out var offer))
                        data.materials[SanitizeId(item.name)] = new(offer.weight, offer.minAmount, offer.maxAmount, offer.minPrice, offer.maxPrice);
            MilldennMarketRows.ValidateReferences(data, items);
            VerifyDraws(data, items, bestiary);
        }
        finally
        {
            Random.state = savedRandom;
            MilldennMarketGoods.ResetCatalog();
        }
        WriteJson(data, "milldenn_market.json");
    }

    private static MilldennMarketList ReadList(string id, string kind, int? index, int category, int? weight, NativeItems stock,
        bool firstLotOnly = false, int? priceMultiplier = null)
    {
        if (stock == null)
            throw new InvalidOperationException($"Milldenn Market list '{id}' is missing.");
        var items = new List<string>(stock.Count);
        for (var i = 0; i < stock.Count; i++)
        {
            var item = stock[i];
            if (item == null || string.IsNullOrEmpty(item.name))
                throw new InvalidOperationException($"Milldenn Market list '{id}' has an unnamed item at index {i}.");
            items.Add(SanitizeId(item.name));
        }
        var (min, max) = MilldennMarketRules.QuantityRange(category);
        return new MilldennMarketList(id, kind, index, category, weight, min, max, firstLotOnly, priceMultiplier, items);
    }

    private Dictionary<string, MilldennMarketRows.Item> ReadItems()
    {
        var rows = JArray.Parse(File.ReadAllText(Path.Combine(ExportPath, "items.json")));
        var items = new Dictionary<string, MilldennMarketRows.Item>(rows.Count, StringComparer.Ordinal);
        foreach (var row in rows)
        {
            var id = row.Value<string>("id") ?? throw new InvalidOperationException("items.json: missing entity id.");
            var stack = row.Value<int?>("max_stack") ?? throw new InvalidOperationException($"items.json: '{id}' has no stack limit.");
            var price = row.Value<long?>("buy_price") ?? throw new InvalidOperationException($"items.json: '{id}' has no buy price.");
            items.Add(id, new(stack, price));
        }
        return items;
    }

    private void VerifyDraws(MilldennMarketData data, IReadOnlyDictionary<string, MilldennMarketRows.Item> items, NativeBestiary bestiary)
    {
        // A dungeon find needs a roll in the lowest 5% of the boss find interval, so its first
        // seed can lie far beyond the ordinary ones.
        const int ordinarySeeds = 8, maxSeeds = 1 << 18;
        var untestedFinds = new HashSet<string>(StringComparer.Ordinal);
        foreach (var list in data.lists)
            if (list.kind != MilldennMarketRows.Shelf && list.item_ids.Count > 0)
                untestedFinds.Add(list.kind);
        var checkedSeeds = 0;
        for (var seed = 0; seed < maxSeeds && (seed < ordinarySeeds || untestedFinds.Count != 0); seed++)
        {
            Random.InitState(seed);
            Random.Range(data.stock_lots_min, data.stock_lots_max + 1);
            var kind = MilldennMarketRows.FindKind(data, data.find_dt_first_seconds, Random.value);
            var coversFind = kind != null && untestedFinds.Remove(kind);
            if (seed >= ordinarySeeds && !coversFind)
                continue;
            VerifySeed(data, items, bestiary, seed, seed < ordinarySeeds ? 8 : 1);
            checkedSeeds++;
        }
        if (untestedFinds.Count != 0)
            throw new InvalidOperationException($"Milldenn Market parity found no seed in 0..{maxSeeds - 1} for: {string.Join(", ", untestedFinds)}.");
        Logger.Msg($"Milldenn Market draw parity passed for {checkedSeeds} seeds, including every non-empty find list.");
    }

    private static void VerifySeed(MilldennMarketData data, IReadOnlyDictionary<string, MilldennMarketRows.Item> items,
        NativeBestiary bestiary, int seed, int draws)
    {
        var expected = new MilldennMarketRows.Drawn[draws];
        MilldennMarketGoods.ResetCatalog();
        Random.InitState(seed);
        double now = 0;
        const int stallCount = 5;
        for (var i = 0; i < draws; i++)
        {
            MilldennMarketGoods.Tick(stallCount, now, bestiary);
            var stock = MilldennMarketGoods.Current(0);
            if (stock.Count == 0)
                throw new InvalidOperationException($"Milldenn Market parity seed {seed}, draw {i + 1}: game drew an empty stock.");
            var lots = new List<MilldennMarketRows.Lot>(stock.Count);
            // The new trailing bool changes native array padding. Ask IL2CPP to
            // index and box each element so interop never guesses the stride.
            var offers = new Il2CppSystem.Array(stock.lots.Pointer);
            for (var j = 0; j < stock.Count; j++)
            {
                var lot = offers.GetValue(j).Unbox<MilldennMarketLot>();
                if (!GameManager.cacheItems.TryGetValue(lot.itemHash, out var item) || item == null)
                    throw new InvalidOperationException($"Milldenn Market parity seed {seed}, draw {i + 1}: game returned unknown item hash {lot.itemHash}.");
                lots.Add(new(lot.category, SanitizeId(item.name), lot.quantity, lot.gold));
            }
            expected[i] = new(lots, stock.nextArrival);

            now = stock.nextArrival;
        }

        MilldennMarketGoods.ResetCatalog();
        Random.InitState(seed);
        var model = new MilldennMarketRows.Market(stallCount);
        now = 0;
        for (var i = 0; i < draws; i++)
        {
            var actual = model.Tick(data, items, now, static () => Random.value, Random.Range);
            if (actual == null || !actual.Equals(expected[i]))
                throw new InvalidOperationException($"Milldenn Market parity seed {seed}, draw {i + 1}: game {expected[i]}, model {actual}.");
            now = expected[i].EndsAt;
        }
    }
}
