#nullable enable

using System;

namespace DataExporter;

public static class RequiredStats
{
    /// <summary>
    /// A component whose values are exported. An object without it stops the export, because its
    /// stats would otherwise be published as 0. Mana and Energy are not required, because a
    /// creature without them has none to publish.
    /// </summary>
    public static T Of<T>(T? component, string owner) where T : class =>
        component ?? throw new InvalidOperationException($"{owner} has no {typeof(T).Name}; cannot export its stats.");
}
