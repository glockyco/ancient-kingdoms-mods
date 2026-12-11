#nullable enable

using System;
using System.Collections.Generic;
using DataExporter.Models;

namespace DataExporter.Exporters;

internal static class MilldennMarketRows
{
    public const string Shelf = "shelf", Finds = "finds", MarketFinds = "market_finds";

    public readonly record struct Item(int MaxStack, long BuyPrice);
    public readonly record struct Lot(int Category, string ItemId, int Quantity, long Gold, double EndsAt);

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

    public static string? FindKind(MilldennMarketData data, double dt, float roll)
    {
        var probability = 1 - Math.Exp(-dt / data.find_time_constant_seconds);
        if (roll < probability)
            return Finds;
        return roll < probability * data.market_find_factor ? MarketFinds : null;
    }

    public sealed class Stock
    {
        private readonly string?[] _recent = new string?[MilldennMarketRules.RecentCount];
        private int _cursor;
        private double _lastDraw = double.NaN;

        public Lot? Draw(MilldennMarketData data, IReadOnlyDictionary<string, Item> items,
            double now, Func<float> value, Func<int, int, int> range)
        {
            var dt = double.IsNaN(_lastDraw) ? data.find_dt_first_seconds : Math.Clamp(now - _lastDraw, 0, data.find_dt_max_seconds);
            _lastDraw = now;
            var kind = FindKind(data, dt, value());
            MilldennMarketList? list = kind == null ? null : data.lists.Find(candidate => candidate.kind == kind);
            if (list == null || list.item_ids.Count == 0)
                list = PickShelf(data.lists, range);
            if (list == null)
                return null;

            var id = PickItem(list.item_ids, range);
            var item = items[id];
            var quantity = Math.Min(item.MaxStack, list.quantity_min == list.quantity_max
                ? list.quantity_min : range(list.quantity_min, list.quantity_max + 1));
            var percent = range(data.price_percent_min, data.price_percent_max + 1);
            var gold = (item.BuyPrice * quantity * percent + 99) / 100;
            var endsAt = now + range(data.lot_seconds_min, data.lot_seconds_max + 1);
            return new Lot(list.category, id, quantity, gold, endsAt);
        }

        private static MilldennMarketList? PickShelf(List<MilldennMarketList> lists, Func<int, int, int> range)
        {
            MilldennMarketList? chosen = null;
            var total = 0;
            foreach (var list in lists)
            {
                if (list.weight is not int weight || list.item_ids.Count == 0)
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
