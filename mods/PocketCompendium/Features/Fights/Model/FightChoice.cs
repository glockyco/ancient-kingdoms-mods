using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>
/// Which fight the window shows. It follows the newest one until the player steps back, and the
/// sum of all fights comes after the newest.
/// </summary>
public sealed class FightChoice
{
    private readonly FightRecorder _recorder;
    private Fight _picked;
    private bool _all;

    public FightChoice(FightRecorder recorder) => _recorder = recorder;

    /// <summary>
    /// Whether the sum of all fights is shown. It also shows while every fight so far was too short
    /// to be listed, because the window would otherwise say that there were none.
    /// </summary>
    public bool All => _all || (Count == 0 && _recorder.All.Shares.Count > 0);

    /// <summary>The shown fight, or null for all of them or before the first.</summary>
    public Fight Fight
    {
        get
        {
            if (All) return null;
            // The oldest fight makes room for a new one, also while it is shown.
            if (_picked != null && IndexOf(_picked) < 0) _picked = null;
            return _picked ?? Newest;
        }
    }

    /// <summary>The place of <see cref="Fight"/> among <see cref="Count"/>, from 1.</summary>
    public int Place => IndexOf(Fight) + 1;

    public int Count => _recorder.Finished.Count + (_recorder.Current != null ? 1 : 0);
    /// <summary>Whether the newest fight is shown, or there is none yet.</summary>
    public bool Latest => !All && Fight == Newest;

    public bool CanGoBack => All ? Count > 0 : Place > 1;
    public bool CanGoOn => !All && Count > 0;

    private Fight Newest => _recorder.Current ?? (_recorder.Finished.Count > 0 ? _recorder.Finished[^1] : null);

    public void Back()
    {
        if (!CanGoBack) return;
        if (All) Follow();
        else _picked = At(Place - 2);
    }

    public void On()
    {
        if (!CanGoOn) return;
        int next = Place;
        if (next == Count) _all = true;
        else if (next == Count - 1) _picked = null;
        else _picked = At(next);
    }

    /// <summary>Shows the newest fight, and each new one as it starts.</summary>
    public void Follow()
    {
        _all = false;
        _picked = null;
    }

    /// <summary>Shows one fight and stays there.</summary>
    public void Show(Fight fight)
    {
        _all = false;
        _picked = fight == Newest ? null : fight;
    }

    private Fight At(int index) => index < _recorder.Finished.Count ? _recorder.Finished[index] : _recorder.Current;

    private int IndexOf(Fight fight)
    {
        if (fight == null) return -1;
        if (fight == _recorder.Current) return _recorder.Finished.Count;
        IReadOnlyList<Fight> finished = _recorder.Finished;
        for (int index = finished.Count - 1; index >= 0; index--)
            if (finished[index] == fight)
                return index;
        return -1;
    }
}
