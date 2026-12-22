#nullable enable

using System;
using System.Collections.Generic;
using DataExporter.Models;

namespace DataExporter.Exporters;

internal static class MilldennMarketRows
{
    public const string Shelf = "shelf", Finds = "finds", DungeonFinds = "dungeon_finds", MarketFinds = "market_finds";

    public readonly record struct Item(int MaxStack, long BuyPrice);
    public readonly record struct Lot(int Category, string ItemId, int Quantity, long Gold);

    /// <summary>One restock: its lots in offer order and the time it ends.</summary>
    public sealed record Drawn(IReadOnlyList<Lot> Lots, double EndsAt)
    {
        public override string ToString() => $"[{string.Join(", ", Lots)}] until {EndsAt}";

        public bool Equals(Drawn? other) =>
            other != null && EndsAt.Equals(other.EndsAt) && SameLots(Lots, other.Lots);

        public override int GetHashCode() => HashCode.Combine(Lots.Count, EndsAt);

        private static bool SameLots(IReadOnlyList<Lot> a, IReadOnlyList<Lot> b)
        {
            if (a.Count != b.Count) return false;
            for (var i = 0; i < a.Count; i++)
                if (a[i] != b[i]) return false;
            return true;
        }
    }

    public static double StaffedProbability(int index, int minimum, int maximum) =>
        (maximum - Math.Max(index, minimum - 1)) / (double)(maximum - minimum + 1);

    public static void ValidateReferences(MilldennMarketData data, IReadOnlyDictionary<string, Item> items)
    {
        foreach (var list in data.lists)
        {
            if (list.kind == Shelf && list.item_ids.Count == 0)
                throw new InvalidOperationException($"Milldenn Market shelf '{list.id}' is empty.");
            foreach (var id in list.item_ids)
                if (!items.ContainsKey(id))
                    throw new InvalidOperationException($"Milldenn Market list '{list.id}' refers to '{id}', absent from items.json.");
        }
    }

    /// <summary>The find list kind a find roll selects, or null for none.</summary>
    public static string? FindKind(MilldennMarketData data, double dt, float roll, int stallCount = 5)
    {
        var probability = 1 - Math.Exp(-dt / data.find_time_constant_seconds);
        if (roll < probability)
        {
            var dungeon = data.lists.Find(list => list.kind == DungeonFinds);
            return dungeon is { item_ids.Count: > 0 } && roll < probability * data.dungeon_find_share
                ? DungeonFinds
                : Finds;
        }
        return roll < probability + dt / (data.exclusive_seconds * stallCount) ? MarketFinds : null;
    }

    // Source: server-scripts/MilldennMarketGoods.cs:Tick,Advance,TryOffer,PickExclusive,Pick,MakeLot
    // Replay the full market on Unity's seeded stream. Other stalls consume random
    // numbers and reserve exclusives even when we inspect only the first stall.
    public sealed class Market
    {
        private sealed class Stall
        {
            public readonly List<Lot> Lots = new();
            public double Arrival;
            public int Interval;
        }

        private readonly Stall[] _stalls;
        private readonly Queue<string> _recent = new();
        private double? _next;

        public Market(int count)
        {
            if (count < 1) throw new ArgumentOutOfRangeException(nameof(count));
            _stalls = new Stall[count];
            for (var i = 0; i < count; i++) _stalls[i] = new Stall();
        }

        public Drawn Tick(MilldennMarketData data, IReadOnlyDictionary<string, Item> items,
            double now, Func<float> value, Func<int, int, int> range)
        {
            _next ??= now;
            while (_next.Value <= now)
            {
                var time = _next.Value;
                _next = double.MaxValue;
                foreach (var stall in _stalls)
                {
                    if (time >= stall.Arrival)
                    {
                        var opening = stall.Arrival == 0;
                        if (opening) stall.Interval = data.find_dt_first_seconds;
                        var count = opening ? range(data.stock_lots_min, data.stock_lots_max + 1) : 1;
                        for (var i = 0; i < count; i++)
                        {
                            var lot = Offer(data, items, stall, opening, i == 0, value, range);
                            if (lot == null) break;
                            if (stall.Lots.Count == data.capacity) stall.Lots.RemoveAt(0);
                            stall.Lots.Add(lot.Value);
                        }
                        stall.Interval = range(data.stock_seconds_min, data.stock_seconds_max + 1);
                        stall.Arrival = time + stall.Interval;
                    }
                    _next = Math.Min(_next.Value, stall.Arrival);
                }
            }
            return new Drawn(_stalls[0].Lots.ToArray(), _stalls[0].Arrival);
        }

        private Lot? Offer(MilldennMarketData data, IReadOnlyDictionary<string, Item> items,
            Stall stall, bool opening, bool first, Func<float> value, Func<int, int, int> range)
        {
            if (first && FindKind(data, stall.Interval, value(), _stalls.Length) is string kind
                && data.lists.Find(row => row.kind == kind) is { } find
                && Pick(find, stall, data, range) is string found)
                return MakeLot(data, items[found], find, found, range);

            var used = 0;
            foreach (var lot in stall.Lots)
                if (opening || lot.Category == 2)
                    used |= 1 << (lot.Category == 5 ? data.find_blocks_category : lot.Category);
            var skipped = new HashSet<string>();
            while (true)
            {
                MilldennMarketList? chosen = null;
                var total = 0;
                foreach (var list in data.lists)
                {
                    if (list.weight is not int weight || list.item_ids.Count == 0 || skipped.Contains(list.id)
                        || (used & (1 << list.category)) != 0 || (list.first_lot_only && !first))
                        continue;
                    total += weight;
                    if (range(0, total) < weight) chosen = list;
                }
                if (chosen == null) return null;
                if (Pick(chosen, stall, data, range) is string id)
                    return MakeLot(data, items[id], chosen, id, range);
                skipped.Add(chosen.id);
            }
        }

        private string? Pick(MilldennMarketList list, Stall stall, MilldennMarketData data, Func<int, int, int> range)
        {
            var ids = list.item_ids;
            if (ids.Count == 0) return null;
            var exclusive = list.kind == MarketFinds;
            if (!exclusive && !data.materials.ContainsKey(ids[0]))
            {
                var candidate = ids[range(0, ids.Count)];
                if (!stall.Lots.Exists(lot => lot.ItemId == candidate)) return candidate;
            }
            var total = 0;
            string? picked = null;
            foreach (var id in ids)
            {
                if (exclusive ? _recent.Contains(id) || Array.Exists(_stalls, s => s.Lots.Exists(l => l.ItemId == id))
                    : stall.Lots.Exists(l => l.ItemId == id)) continue;
                var weight = data.materials.TryGetValue(id, out var item) ? item.weight : 1;
                total += weight;
                if (range(0, total) < weight) picked = id;
            }
            if (exclusive && picked != null)
            {
                _recent.Enqueue(picked);
                if (_recent.Count > ids.Count / 2) _recent.Dequeue();
            }
            return picked;
        }

        private static Lot MakeLot(MilldennMarketData data, Item item, MilldennMarketList list,
            string id, Func<int, int, int> range)
        {
            int amount, min, max;
            if (data.materials.TryGetValue(id, out var material))
            {
                amount = range(material.min_amount, material.max_amount + 1);
                (min, max) = (material.min_price, material.max_price);
            }
            else
            {
                amount = list.quantity_min == list.quantity_max ? list.quantity_min : range(list.quantity_min, list.quantity_max + 1);
                (min, max) = list.kind switch
                {
                    DungeonFinds => (20, 20),
                    Finds => (8, 15),
                    MarketFinds => (5, 10),
                    _ when list.shelf_index == 7 => (3, 6),
                    _ => (2, 5),
                };
            }
            var quantity = Math.Min(item.MaxStack, amount);
            var gold = (item.BuyPrice * quantity * range(100 * min, 100 * max + 1) + 99) / 100;
            return new Lot(list.category, id, quantity, gold);
        }
    }
}
