#nullable disable
using System;

namespace PocketCompendium.Core.Features;

/// <summary>
/// One of the shared steps that run every frame beside the features, such as the tooltip or the panel
/// menu. A step that throws stops for the session, so the features and the other steps go on.
/// </summary>
public sealed class FramePart : IStoppable
{
    private readonly Action _update;
    private readonly Action _cleanUp;
    private readonly Action<string, Exception> _logError;

    /// <param name="title">The part's name on the notice card, as in "Panel menu stopped".</param>
    /// <param name="update">The step. Pass one delegate for the session, because it runs every frame.</param>
    /// <param name="cleanUp">Removes what the part left on screen after it failed.</param>
    /// <param name="logError">Logs a message and its exception for problem reports.</param>
    public FramePart(string title, Action update, Action cleanUp, Action<string, Exception> logError)
    {
        Title = title;
        _update = update;
        _cleanUp = cleanUp;
        _logError = logError;
    }

    public string Title { get; }

    /// <summary>Set after the part threw. It stays off until the game restarts.</summary>
    public bool Failed { get; private set; }

    public bool CanTurnOnAgain => false;

    public bool TurnOnAgain() => false;

    /// <summary>Raised once, after the part threw and cleaned up.</summary>
    public event Action<IStoppable> StoppedAfterError;

    /// <summary>Runs the step, or nothing after it failed.</summary>
    public void Update()
    {
        if (Failed) return;

        try
        {
            _update();
        }
        catch (Exception exception)
        {
            Failed = true;
            _logError($"{Title} stopped after an error", exception);
            CleanUp();
            StoppedAfterError?.Invoke(this);
        }
    }

    private void CleanUp()
    {
        if (_cleanUp == null) return;

        try
        {
            _cleanUp();
        }
        catch (Exception exception)
        {
            _logError($"{Title} could not clean up after stopping", exception);
        }
    }
}
