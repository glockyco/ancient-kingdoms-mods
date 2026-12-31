using System.Collections.Generic;
using System.IO;
using System.Linq;
using AncientKingdomsMods.Shared;
using MelonLoader;
using MelonLoader.Utils;
using PocketCompendium.Core;
using PocketCompendium.Core.Feedback;
using PocketCompendium.Core.Features;
using PocketCompendium.Core.Settings;
using PocketCompendium.Core.Game;
using PocketCompendium.Core.Text;
using PocketCompendium.Core.Tracking;
using PocketCompendium.Core.Ui;
using PocketCompendium.Core.Updates;
using PocketCompendium.Features.Alerts;
using PocketCompendium.Features.AugmentMarks;
using PocketCompendium.Features.BestiaryCollection;
using PocketCompendium.Features.BestiaryCountdown;
using PocketCompendium.Features.BestiaryPages;
using PocketCompendium.Features.Fatecharms;
using PocketCompendium.Features.Fights;
using PocketCompendium.Features.Gathering;
using PocketCompendium.Features.BossList;
using PocketCompendium.Features.MapPins;
using PocketCompendium.Features.Professions;
using PocketCompendium.Features.BossSkills;
using PocketCompendium.Features.Sharing;
using PocketCompendium.Features.SkillbarBuffs;
using PocketCompendium.Features.WorldMarkers;

[assembly: MelonInfo(typeof(PocketCompendium.PocketCompendiumMod), "Pocket Compendium", "1.8.4", "WoW_Much")]
[assembly: MelonGame("ancientpixels", "ancientkingdoms")]
[assembly: HarmonyDontPatchAll]

namespace PocketCompendium;

public sealed class PocketCompendiumMod : MelonMod
{
    private readonly StopMessages _stopMessages = new();
    private readonly List<FramePart> _parts = new();
    private NoticeCard _noticeCard;
    private FeatureRegistry _features;
    private SettingsWindow _settings;
    private LayoutSettings _layout;
    private Tracker _tracker;
    private StartScreen _startScreen;
    private FramePart _worldPart;
    private FramePart _overlayPart;
    private FramePart _updatesPart;
    private FramePart _startScreenPart;
    private FramePart _settingsPart;
    private FramePart _panelMenuPart;
    private FramePart _panelOrderPart;
    private FramePart _panelCombiningPart;
    private FramePart _sharingPart;
    private FramePart _panelTabsPart;
    private FramePart _tooltipPart;
    private FramePart _noticePart;
    private FramePart _stopMessagesPart;
    private bool _inWorld;
    private bool _worldLogged;

    public override void OnInitializeMelon()
    {
        Log.Initialize(LoggerInstance);
        Patching.Initialize(HarmonyInstance);

        _tracker = new Tracker();
        Watchlist.Load();
        _features = new FeatureRegistry();
        var bossList = new BossListFeature();
        var worldMarkers = new WorldMarkersFeature();
        var edgeArrows = new EdgeArrowsFeature(worldMarkers.EarlierEdgeArrows);
        var mapPins = new MapPinsFeature();
        var dungeonEntrances = new DungeonEntrancesFeature();
        var bestiaryCountdown = new BestiaryCountdownFeature();
        var alerts = new AlertsFeature();
        var bossSkills = new BossSkillsFeature();
        var skillbarBuffs = new SkillbarBuffsFeature();
        var bestiaryPages = new BestiaryPagesFeature();
        var dropsFound = new DropsFoundFeature();
        var fatecharms = new FatecharmsFeature();
        var augmentMarks = new AugmentMarksFeature();
        var fights = new FightsFeature();
        var gathering = new GatheringFeature();
        var professions = new ProfessionsFeature();
        var sharing = new SharingFeature();
        _features.Add(bossList);
        _features.Add(worldMarkers);
        _features.Add(edgeArrows);
        _features.Add(mapPins);
        _features.Add(dungeonEntrances);
        _features.Add(bestiaryCountdown);
        _features.Add(alerts);
        _features.Add(bossSkills);
        _features.Add(skillbarBuffs);
        _features.Add(bestiaryPages);
        _features.Add(dropsFound);
        _features.Add(fatecharms);
        _features.Add(augmentMarks);
        _features.Add(fights);
        _features.Add(gathering);
        _features.Add(professions);
        _features.Add(sharing);

        string build = ModBuild.Commit(typeof(PocketCompendiumMod).Assembly);
        var general = new GeneralSettings(bestiaryPages.EarlierUndiscoveredMonsters);
        _layout = new LayoutSettings();
        _noticeCard = new NoticeCard(_layout.Page);
        SetAsideDamagedSettings();
        _layout.Page.Action(
            "Notices",
            "Show example",
            "Shows an example card so you can move it where you want it.",
            _noticeCard.ShowExample);
        _features.StoppedAfterError += NoteStop;
        _tracker.StoppedAfterError += NoteStop;
        var updates = new UpdateService(Info.Version);
        _startScreen = new StartScreen(updates, _layout);
        _settings = new SettingsWindow(new[]
        {
            SettingsGroup.Shared(general.Page.Title, Icons.Sliders, general.Page, _layout.Page),
            SettingsGroup.Of("Respawns", Icons.Timer, bossList, mapPins, dungeonEntrances, worldMarkers, edgeArrows, alerts, sharing),
            SettingsGroup.Of("Bestiary", Icons.BookOpen, bestiaryPages, bestiaryCountdown, dropsFound),
            SettingsGroup.Of("Gathering", Icons.Basket, gathering),
            SettingsGroup.Of("Professions", Icons.Hammer, professions),
            SettingsGroup.Of("Combat", Icons.Swords, bossSkills, fights, skillbarBuffs, fatecharms, augmentMarks),
            SettingsGroup.Drawn(new UpdatesPage(updates)),
            SettingsGroup.Drawn(new AboutPage(Info.Version, build, _features.Features)),
        }, _layout);

        _worldPart = Part("World detection", UpdateWorld, () => _inWorld = false);
        _overlayPart = Part("Panel scaling", Overlay.Update, Overlay.ShowLayers);
        _updatesPart = Part("Updates", updates.Update);
        _startScreenPart = Part("Start menu cards", _startScreen.Update, _startScreen.Destroy);
        _settingsPart = Part("Settings window", _settings.Update, _settings.Retire);
        _panelMenuPart = Part("Panel menu", () => PanelMenu.Update(_inWorld), PanelMenu.Destroy);
        _panelOrderPart = Part("Raising panels", PanelHost.RaisePressed);
        _panelCombiningPart = Part("Combining panels", () => PanelTabs.Update(_inWorld), PanelTabs.Stop);
        _sharingPart = Part("Receiving shared respawns", sharing.Listen);
        _panelTabsPart = Part("Panel tabs", PanelTabs.Place, PanelTabs.Destroy);
        _tooltipPart = Part("Tooltips", Tooltip.Update, Tooltip.Dispose);
        _noticePart = Part("Notices", () => _noticeCard.Update(_inWorld), RetireNoticeCard);
        _stopMessagesPart = Part("Stop messages", ShowStopMessages);

        LoggerInstance.Msg($"Pocket Compendium {Info.Version}, build {build}. Switched on: {_features.SwitchedOn()}. {_layout.SettingsKey.Value} opens the settings.");
    }

    private void SetAsideDamagedSettings()
    {
        // Found by name, because a compiled reference would tie the mod to the Tomlet of one MelonLoader.
        var parse = System.Type.GetType("Tomlet.TomlParser, Tomlet")?.GetMethod("ParseFile")?.CreateDelegate<System.Func<string, object>>();
        if (parse == null)
        {
            Log.Warning("Could not check MelonPreferences.cfg, because this MelonLoader reads it another way.");
            return;
        }

        try
        {
            string kept = DamagedSettings.SetAside(Path.Combine(MelonEnvironment.UserDataDirectory, "MelonPreferences.cfg"), parse);
            if (kept == null) return;
            Log.Warning($"MelonPreferences.cfg was damaged and is now {kept}. Settings save again from the next start.");
            _noticeCard.Tell(
                "Your mod settings were reset",
                $"The settings file was damaged. Restart the game before you change a setting, or the change is lost. The old file is {kept} in the UserData folder.");
        }
        catch (System.Exception e) when (e is IOException or System.UnauthorizedAccessException)
        {
            Log.Warning("Could not rename the damaged MelonPreferences.cfg: " + e.Message);
        }
    }

    private FramePart Part(string title, System.Action update, System.Action cleanUp = null)
    {
        var part = new FramePart(title, update, cleanUp, Log.Error);
        part.StoppedAfterError += NoteStop;
        _parts.Add(part);
        return part;
    }

    /// <summary>What works right now, for a check against a new game version. Call it on the game's thread.</summary>
    public ModStatus Status() => new()
    {
        Version = Info.Version,
        Features = _features.Features
            .Select(feature => new FeatureStatus(feature.Id, feature.Title, feature.Switch.Value, feature.Running, feature.Failed)).ToList(),
        FrameParts = _parts.Select(part => new PartStatus(part.Title, part.Failed)).ToList(),
        HooksApplied = HookNames(Patching.Hooks.Applied),
        HooksLost = HookNames(Patching.Hooks.Lost),
        Tracker = new TrackerStatus(_tracker.Ready, _tracker.Failed, _tracker.Exact, _tracker.Version, _tracker.Session, _tracker.Monsters.Count),
        ErrorCount = SessionRecord.ErrorCount,
        Anchors = GameAnchors.All.Select(anchor => new AnchorStatus(anchor.Name, anchor.Found)).ToList(),
    };

    // Several hooks in Fights are nested, so a name keeps its owner, as in HostFeed.PopupPatch.
    private static List<string> HookNames(IEnumerable<System.Type> hooks) => hooks
        .Select(hook => hook.DeclaringType != null ? hook.DeclaringType.Name + "." + hook.Name : hook.Name)
        .OrderBy(name => name, System.StringComparer.Ordinal).ToList();

    public override void OnUpdate()
    {
        // Errors logged in this frame carry its world.
        _worldPart.Update();
        _overlayPart.Update();
        _updatesPart.Update();
        _startScreenPart.Update();

        // The window updates first, so a click on it never reaches a panel below. The panel menu
        // follows, as it opens over the panels.
        _settingsPart.Update();
        _panelMenuPart.Update();
        _panelOrderPart.Update();
        _panelCombiningPart.Update();
        // The tracker refreshes before the features that read it.
        _tracker.Update(_features.TrackerWanted);
        _sharingPart.Update();
        _features.Update();
        _panelTabsPart.Update();
        // After the features, which set this frame's hover texts.
        _tooltipPart.Update();

        // A feature can stop before the player exists, so its card waits for the player.
        _noticePart.Update();
        if (_noticePart.Failed) _stopMessagesPart.Update();
    }

    private void UpdateWorld()
    {
        SessionRecord.Observe(GameAccess.NetworkActive);
        _inWorld = GameAccess.InWorld && GameAccess.LocalPlayer != null;
        if (_inWorld) LogWorldEntry();
    }

    private void NoteStop(IStoppable part)
    {
        if (_noticePart.Failed) _stopMessages.Add(part);
        else _noticeCard.Add(part);
    }

    // The game's own messages name what the card no longer can.
    private void RetireNoticeCard()
    {
        foreach (var part in _noticeCard.Waiting) _stopMessages.Add(part);
        _noticeCard.Destroy();
    }

    private void ShowStopMessages()
    {
        if (_inWorld) _stopMessages.Show(GameAccess.LocalPlayer);
    }

    // A log then shows the world and setting of the errors that follow.
    private void LogWorldEntry()
    {
        if (_worldLogged) return;
        _worldLogged = true;
        LoggerInstance.Msg($"Entered world {SessionRecord.WorldsEntered}. Playing: {ProblemReport.SettingText(SetupReader.Setting())}.");
    }

    public override void OnSceneWasUnloaded(int buildIndex, string sceneName)
    {
        // Source: server-scripts/MadMageTowerScenes.cs:Create — each Chambers of Chaos run loads and unloads a private scene, so only the World scene ends the tracker session.
        if (sceneName == "World") _tracker.EndSession();
        _features.OnSceneUnloaded(sceneName);
        PanelMenu.OnSceneUnloaded(sceneName);
        if (sceneName == "World") _worldLogged = false;
    }

    public override void OnDeinitializeMelon()
    {
        _features.StopAll();
        _tracker.EndSession();
        _settings.Destroy();
        PanelMenu.Destroy();
        PanelTabs.Destroy();
        _startScreen.Destroy();
        Overlay.Dispose();
        Tooltip.Dispose();
        Icons.Dispose();
        Shapes.Dispose();
        HudFactory.Dispose();
        Theme.Dispose();
    }
}
