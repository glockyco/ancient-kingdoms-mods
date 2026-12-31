using System;
using System.Collections.Generic;

namespace DataExporter;

/// <summary>
/// Names a placed object that carries the name of a prefab other than its own.
/// </summary>
/// <remarks>
/// A placement can be renamed in the scene, which is how one prefab gives several named characters, so its name
/// normally identifies it. When that name is another prefab's, it would put the placement on the other prefab's page.
/// </remarks>
public sealed class PrefabNames
{
    private readonly Dictionary<uint, string> _byAsset = new();
    private readonly HashSet<string> _names = new(StringComparer.Ordinal);

    public void Add(uint assetId, string name)
    {
        _byAsset.Add(assetId, name);
        _names.Add(name);
    }

    /// <summary>The name of a placement, given its object name and the asset id of the prefab it was made from.</summary>
    public string NameOf(string objectName, uint assetId) =>
        _names.Contains(objectName) && _byAsset.TryGetValue(assetId, out var own) ? own : objectName;
}
