using System;
using System.Collections.Generic;

namespace PocketCompendium.Core;

/// <summary>
/// Pocket Compendium's one Harmony instance. Features apply their patches the first time they are
/// enabled and leave them in place, because the patches pass through while a feature is off.
/// </summary>
internal static class Patching
{
    private static readonly HashSet<Type> Applied = new();
    private static HarmonyLib.Harmony _harmony;

    internal static void Initialize(HarmonyLib.Harmony harmony) => _harmony = harmony;

    internal static HarmonyLib.Harmony Harmony =>
        _harmony ?? throw new InvalidOperationException("Pocket Compendium patched before its Harmony instance was set.");

    /// <summary>
    /// Applies the Harmony attribute patches declared on <paramref name="patchClass"/> unless they are
    /// in place. A feature applies all its patches each time it starts, so one that a failure left out
    /// is tried again when the player turns the feature on again, and none is applied twice.
    /// </summary>
    internal static void Apply(Type patchClass)
    {
        if (Applied.Contains(patchClass)) return;
        Harmony.CreateClassProcessor(patchClass).Patch();
        Applied.Add(patchClass);
    }
}
