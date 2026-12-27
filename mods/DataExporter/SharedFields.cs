#nullable enable

using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace DataExporter;

/// <summary>
/// Checks that objects with the same name have the same values. <see cref="Verify"/> lists every
/// difference in one error, so that one export is enough to find them all.
/// </summary>
public sealed class SharedFields
{
    private readonly List<string> _differences = new();

    /// <param name="objects">Each object's row, with its placement ID or "template".</param>
    public T Take<T>(string name, IReadOnlyList<(string Source, T Row)> objects) where T : class
    {
        var rows = objects.Select(entry => (entry.Source, Json: JObject.FromObject(entry.Row))).ToList();
        foreach (var property in rows[0].Json.Properties())
        {
            var values = rows
                .GroupBy(row => row.Json[property.Name]!.ToString(Formatting.None), row => row.Source)
                .ToList();
            if (values.Count > 1)
                _differences.Add($"{name}.{property.Name}: "
                    + string.Join("; ", values.Select(value => $"{value.Key} at {string.Join(", ", value)}")));
        }
        return objects[0].Row;
    }

    public void Verify()
    {
        if (_differences.Count > 0)
            throw new InvalidOperationException(
                "Objects with the same name have different values in these fields. Export the fields per placement or variant:\n"
                + string.Join("\n", _differences));
    }
}
