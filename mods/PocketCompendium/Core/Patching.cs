using System;

namespace PocketCompendium.Core;

/// <summary>
/// Pocket Compendium's one Harmony instance. Features apply their patches the first time they are
/// enabled and leave them in place, because the patches pass through while a feature is off.
/// </summary>
internal static class Patching
{
    private static HookSet _hooks;

    internal static void Initialize(HarmonyLib.Harmony harmony) =>
        _hooks = new HookSet(patchClass => harmony.CreateClassProcessor(patchClass).Patch(), Log.Error);

    internal static HookSet Hooks =>
        _hooks ?? throw new InvalidOperationException("Pocket Compendium patched before its Harmony instance was set.");

    /// <inheritdoc cref="HookSet.Apply"/>
    internal static void Apply(Type patchClass) => Hooks.Apply(patchClass);

    /// <inheritdoc cref="HookSet.TryApply"/>
    internal static bool TryApply(Type patchClass, string whatIsLost) => Hooks.TryApply(patchClass, whatIsLost);
}
