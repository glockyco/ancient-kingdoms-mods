#nullable disable
using System;
using System.Collections.Generic;

namespace PocketCompendium.Core.Settings;

/// <summary>The things a player watches in one list, such as monsters or herbs, saved with every change.</summary>
public sealed class WatchedKeys
{
    private readonly HashSet<string> _keys = new(StringComparer.Ordinal);
    private readonly Action<string[]> _save;

    /// <param name="saved">The keys a player watched before, or null.</param>
    /// <param name="save">Stores the watched keys in a fixed order.</param>
    public WatchedKeys(string[] saved, Action<string[]> save)
    {
        _save = save;
        foreach (string key in saved ?? Array.Empty<string>())
            if (!string.IsNullOrEmpty(key))
                _keys.Add(key);
    }

    /// <summary>Increments with every change, so a surface can skip unchanged frames.</summary>
    public int Version { get; private set; }

    public bool Contains(string key) => key != null && _keys.Contains(key);

    public void Toggle(string key)
    {
        if (string.IsNullOrEmpty(key)) return;
        if (!_keys.Remove(key)) _keys.Add(key);

        var keys = new string[_keys.Count];
        _keys.CopyTo(keys);
        Array.Sort(keys, StringComparer.Ordinal);
        _save(keys);
        Version++;
    }
}
