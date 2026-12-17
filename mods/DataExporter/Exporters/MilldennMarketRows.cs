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
    public static string? FindKind(MilldennMarketData data, double dt, float roll)
    {
        var probability = 1 - Math.Exp(-dt / data.find_time_constant_seconds);
        if (roll < probability)
        {
            var dungeon = data.lists.Find(list => list.kind == DungeonFinds);
            return dungeon is { item_ids.Count: > 0 } && roll < probability * data.dungeon_find_share
                ? DungeonFinds
                : Finds;
        }
        return roll < probability * data.market_find_factor ? MarketFinds : null;
    }

    public sealed class Stock
    {
        private readonly string?[] _recent = new string?[MilldennMarketRules.RecentCount];
        private int _cursor;
        private double _lastDraw = double.NaN;

        public Drawn? Draw(MilldennMarketData data, IReadOnlyDictionary<string, Item> items,
            double now, Func<float> value, Func<int, int, int> range)
        {
            var size = range(data.stock_lots_min, data.stock_lots_max + 1);
            var lots = new List<Lot>(size);
            var usedCategories = 0;

            var dt = double.IsNaN(_lastDraw) ? data.find_dt_first_seconds : Math.Clamp(now - _lastDraw, 0, data.find_dt_max_seconds);
            _lastDraw = now;
            var kind = FindKind(data, dt, value());
            var find = kind == null ? null : data.lists.Find(candidate => candidate.kind == kind);
            if (find is { item_ids.Count: > 0 })
            {
                lots.Add(MakeLot(data, items, find, PickItem(find.item_ids, range), range));
                usedCategories |= 1 << data.find_blocks_category;
            }

            while (lots.Count < size)
            {
                var shelf = PickShelf(data.lists, usedCategories, lots.Count == 0, range);
                if (shelf == null)
                    break;
                usedCategories |= 1 << shelf.category;
                var lot = MakeLot(data, items, shelf, PickItem(shelf.item_ids, range), range);
                if (!lots.Exists(existing => existing.ItemId == lot.ItemId))
                    lots.Add(lot);
            }

            if (lots.Count == 0)
                return null;
            return new Drawn(lots, now + range(data.stock_seconds_min, data.stock_seconds_max + 1));
        }

        private static Lot MakeLot(MilldennMarketData data, IReadOnlyDictionary<string, Item> items,
            MilldennMarketList list, string id, Func<int, int, int> range)
        {
            var item = items[id];
            var quantity = Math.Min(item.MaxStack, list.quantity_min == list.quantity_max
                ? list.quantity_min : range(list.quantity_min, list.quantity_max + 1));
            var gold = list.price_multiplier is int multiplier
                ? item.BuyPrice * multiplier
                : (item.BuyPrice * quantity * range(data.price_percent_min, data.price_percent_max + 1) + 99) / 100;
            return new Lot(list.category, id, quantity, gold);
        }

        private static MilldennMarketList? PickShelf(List<MilldennMarketList> lists, int usedCategories,
            bool firstLot, Func<int, int, int> range)
        {
            MilldennMarketList? chosen = null;
            var total = 0;
            foreach (var list in lists)
            {
                if (list.weight is not int weight || list.item_ids.Count == 0
                    || (usedCategories & (1 << list.category)) != 0 || (list.first_lot_only && !firstLot))
                    continue;
                total += weight;
                if (range(0, total) < weight)
                    chosen = list;
            }
            return chosen;
        }

        private string PickItem(List<string> ids, Func<int, int, int> range)
        {
            var id = ids[range(0, ids.Count)];
            if (Array.IndexOf(_recent, id) >= 0)
            {
                var unseen = 0;
                foreach (var candidate in ids)
                    if (Array.IndexOf(_recent, candidate) < 0 && range(0, ++unseen) == 0)
                        id = candidate;
                if (unseen == 0 && ids.Count > 1 && id == _recent[(_cursor + _recent.Length - 1) % _recent.Length])
                    id = ids[(ids.IndexOf(id) + range(1, ids.Count)) % ids.Count];
            }
            _recent[_cursor] = id;
            _cursor = (_cursor + 1) % _recent.Length;
            return id;
        }
    }
}
