using Il2Cpp;
using PocketCompendium.Core.Features;
using PocketCompendium.Core.Game;
using PocketCompendium.Core.Ui;
using PocketCompendium.Features.Fights.Game;
using PocketCompendium.Features.Fights.Model;
using PocketCompendium.Features.Fights.Ui;
using UnityEngine;

namespace PocketCompendium.Features.Fights;

/// <summary>
/// Records who did what in each fight and what led to each death, beside the game's meter, which
/// keeps totals only. It reads hits and heals and changes none.
/// </summary>
public sealed class FightsFeature : Feature
{
    // Who is in the group and alive changes rarely, and every look reads some 50 of the game's values.
    private const float LookSeconds = 0.1f;
    private const float RefreshSeconds = 0.5f;

    private readonly FightRecorder _recorder = new();
    private readonly GroupWatch _group = new();
    private readonly SkillBook _skills = new();
    private readonly HostFeed _host;
    private readonly GuestFeed _guest;
    private readonly FightsSettings _settings;
    private readonly MeterNames _meterNames = new();
    private readonly DeathWindowButton _deathButton;
    private FightsPanel _panel;
    private int _shownVersion = -1;
    private float _shownWidth;
    private float _shownHeight;
    private float _nextRefresh;
    private float _nextLook;

    public FightsFeature()
        : base("Fights", "Fights", "Shows who did how much damage and healing in each fight, and what led to a death.")
    {
        _host = new HostFeed(_recorder, _group, _skills, Fail);
        _guest = new GuestFeed(_recorder, _group, Fail);
        _settings = new FightsSettings(Settings);
        _deathButton = new DeathWindowButton(ShowMyDeath);
        PanelMenu.Register(new PanelToggle("Fights", () => Icons.ChartBars, () => Running, _settings.Shown, _settings.Save, _settings.Panel));
    }

    protected internal override void Enable()
    {
        _panel = new FightsPanel(_settings, this, _recorder, new FightLook(_skills),
            () => GameAccess.HostsServer ? _host.Complete : _guest.Complete);
        _host.Start();
        _guest.Start();
    }

    protected internal override void Disable()
    {
        _host.Stop();
        _guest.Stop();
        _recorder.LeaveWorld();
        _group.Clear();
        _meterNames.Detach();
        _deathButton.Destroy();
        _panel?.Destroy();
        _panel = null;
    }

    protected internal override void Update()
    {
        _host.NewFrame();
        var player = GameAccess.LocalPlayer;
        if (!GameAccess.InWorld || player == null)
        {
            if (_panel.Exists) _panel.SetVisible(false);
            return;
        }

        if (Time.unscaledTime >= _nextLook)
        {
            _nextLook = Time.unscaledTime + LookSeconds;
            Look(player);
        }
        UpdateOpenings();
        UpdateWindow();
    }

    private void Look(Player player)
    {
        _group.Refresh(player);
        _guest.Update();
        bool pursued = _recorder.Current != null && _group.Pursued(_recorder.Current);
        _recorder.Observe(Time.unscaledTimeAsDouble, _group.Group, pursued);
        _meterNames.Attach();
        _deathButton.Update(_settings.DeathButton.Value && MyDeath(out _) != null);
    }

    private void UpdateOpenings()
    {
        var key = _settings.WindowKeyControl;
        if (key != null && key.wasPressedThisFrame && !UIUtils.AnyInputActive())
        {
            // Behind another tab the window is open but out of sight, so the key shows it.
            bool seen = _settings.Shown.Value && PanelTabs.InFront(_settings.Panel);
            if (seen) _settings.Show(false);
            else Open();
        }

        var clicked = _meterNames.Clicked(out bool healing);
        var person = clicked != null ? _group.PersonOf(clicked) : null;
        if (person == null) return;
        _panel.ShowPerson(person.Id, healing);
        Open();
    }

    private void UpdateWindow()
    {
        if (!_settings.Shown.Value || !PanelTabs.InFront(_settings.Panel))
        {
            if (_panel.Exists) _panel.SetVisible(false);
            return;
        }
        if (!_panel.Exists)
        {
            FightText.Separator = Utils.nfi.NumberGroupSeparator;
            _panel.Create();
            _shownVersion = -1;
        }
        _panel.SetVisible(true);
        _panel.UpdateInput(out bool changed);

        // A running fight changes with every hit, faster than anyone reads.
        var size = _settings.Panel;
        bool due = _recorder.Version != _shownVersion && Time.unscaledTime >= _nextRefresh;
        if (!changed && !due && _shownVersion >= 0 && size.Width == _shownWidth && size.MaxHeight == _shownHeight) return;
        _shownVersion = _recorder.Version;
        _shownWidth = size.Width;
        _shownHeight = size.MaxHeight;
        _nextRefresh = Time.unscaledTime + RefreshSeconds;
        _panel.Rebuild(Time.unscaledTimeAsDouble);
    }

    private void Open()
    {
        _settings.Show(true);
        PanelTabs.BringForward(_settings.Panel);
        _shownVersion = -1;
    }

    private void ShowMyDeath()
    {
        var death = MyDeath(out var fight);
        if (death == null) return;
        _panel.ShowDeath(fight, death);
        Open();
    }

    // The player's latest death, while they are dead.
    private Death MyDeath(out Fight fight)
    {
        fight = null;
        var player = GameAccess.LocalPlayer;
        if (player == null || player.health.current > 0) return null;
        var me = _group.PersonOf(player);
        fight = _recorder.Current;
        var death = LastDeath(fight, me);
        for (int index = _recorder.Finished.Count - 1; death == null && index >= 0; index--)
        {
            fight = _recorder.Finished[index];
            death = LastDeath(fight, me);
        }
        return death;
    }

    private static Death LastDeath(Fight fight, Person person)
    {
        if (fight == null || person == null) return null;
        var deaths = fight.Ledger.Deaths;
        for (int index = deaths.Count - 1; index >= 0; index--)
            if (deaths[index].Person.Id == person.Id)
                return deaths[index];
        return null;
    }

    protected internal override void OnSceneUnloaded(string sceneName)
    {
        if (sceneName != "World") return;
        _recorder.LeaveWorld();
        _guest.Clear();
        _group.Clear();
        _meterNames.Detach();
        _deathButton.Destroy();
        _panel?.SetVisible(false);
        _shownVersion = -1;
    }
}
