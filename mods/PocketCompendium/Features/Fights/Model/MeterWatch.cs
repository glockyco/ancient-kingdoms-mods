using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>
/// Turns the totals of the game's meter into what was added since the last look. Anyone in the
/// party can reset the meter, and a mercenary that is called again starts from nothing.
/// </summary>
public sealed class MeterWatch
{
    private readonly Dictionary<uint, long> _last = new();

    /// <summary>
    /// The growth since the last call for <paramref name="id"/>. The first call gives 0, because
    /// what is there already happened before.
    /// </summary>
    public int Grown(uint id, long total)
    {
        bool known = _last.TryGetValue(id, out long last);
        _last[id] = total;
        if (!known) return 0;
        return (int)(total >= last ? total - last : total);
    }

    public void Clear() => _last.Clear();
}
