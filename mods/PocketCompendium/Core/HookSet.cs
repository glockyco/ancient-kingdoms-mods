#nullable disable
using System;
using System.Collections.Generic;

namespace PocketCompendium.Core;

/// <summary>
/// Applies each hook once and knows which are in place and which the game refused. A hook that
/// failed is tried again when its owner starts again.
/// </summary>
internal sealed class HookSet
{
    private readonly Action<Type> _patch;
    private readonly Action<string, Exception> _logError;
    private readonly HashSet<Type> _applied = new();
    private readonly HashSet<Type> _lost = new();

    /// <param name="patch">Applies the attribute patches of one class, or throws.</param>
    /// <param name="logError">Logs a message and its exception for problem reports.</param>
    public HookSet(Action<Type> patch, Action<string, Exception> logError)
    {
        _patch = patch;
        _logError = logError;
    }

    public IReadOnlyCollection<Type> Applied => _applied;

    /// <summary>The hooks that failed when they were last tried, required ones too.</summary>
    public IReadOnlyCollection<Type> Lost => _lost;

    /// <summary>Applies a hook its owner cannot work without, and throws when the game refuses it.</summary>
    public void Apply(Type patchClass)
    {
        if (_applied.Contains(patchClass)) return;

        try
        {
            _patch(patchClass);
        }
        catch
        {
            _lost.Add(patchClass);
            throw;
        }

        _lost.Remove(patchClass);
        _applied.Add(patchClass);
    }

    /// <summary>
    /// Applies a hook its owner can do without, so a game update that breaks it costs only
    /// <paramref name="whatIsLost"/>, which the log names once. Returns whether the hook is in place.
    /// </summary>
    public bool TryApply(Type patchClass, string whatIsLost)
    {
        bool known = _lost.Contains(patchClass);
        try
        {
            Apply(patchClass);
            return true;
        }
        catch (Exception exception)
        {
            if (!known) _logError($"Pocket Compendium runs without {whatIsLost}", exception);
            return false;
        }
    }
}
