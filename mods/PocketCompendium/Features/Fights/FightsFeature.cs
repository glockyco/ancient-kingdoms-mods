using PocketCompendium.Core.Features;
using PocketCompendium.Core.Game;
using PocketCompendium.Features.Fights.Game;
using PocketCompendium.Features.Fights.Model;
using UnityEngine;

namespace PocketCompendium.Features.Fights;

/// <summary>
/// Records who did what in each fight and what led to each death, beside the game's meter, which
/// keeps totals only. It reads hits and heals and changes none.
/// </summary>
public sealed class FightsFeature : Feature
{
    private const float PursuitSeconds = 0.25f;

    private readonly FightRecorder _recorder = new();
    private readonly GroupWatch _group = new();
    private readonly SkillBook _skills = new();
    private readonly HostFeed _host;
    private readonly GuestFeed _guest;
    private bool _pursued;
    private float _nextPursuit;

    public FightsFeature()
        : base("Fights", "Fights", "Shows who did how much damage and healing in each fight, and what led to a death.")
    {
        var router = new HitRouter(_recorder, _group);
        _host = new HostFeed(_recorder, _group, router, _skills, Fail);
        _guest = new GuestFeed(_recorder, _group, router, Fail);
    }

    protected internal override void Enable()
    {
        _host.Start();
        _guest.Start();
    }

    protected internal override void Disable()
    {
        _host.Stop();
        _guest.Stop();
        _recorder.LeaveWorld();
        _group.Clear();
    }

    protected internal override void Update()
    {
        _host.NewFrame();
        var player = GameAccess.LocalPlayer;
        if (!GameAccess.InWorld || player == null) return;

        _group.Refresh(player);
        _guest.Update();
        if (_recorder.Current == null)
        {
            _pursued = false;
        }
        else if (Time.unscaledTime >= _nextPursuit)
        {
            _nextPursuit = Time.unscaledTime + PursuitSeconds;
            _pursued = _group.Pursued(_recorder.Current);
        }
        _recorder.Observe(Time.unscaledTimeAsDouble, _group.Group, _pursued);
    }

    protected internal override void OnSceneUnloaded(string sceneName)
    {
        if (sceneName != "World") return;
        _recorder.LeaveWorld();
        _guest.Clear();
        _group.Clear();
    }
}
