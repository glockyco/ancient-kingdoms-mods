using System;
using System.Collections.Generic;
using Il2Cpp;
using UnityEngine;

namespace PocketCompendium.Core.Ui;

/// <summary>
/// An object of the game's interface that the mod looks up by name. Neither the compiler nor
/// check-mod notices when the game renames one, so <see cref="ModStatus"/> reports each.
/// </summary>
public sealed class GameAnchor
{
    private readonly string _window;
    private readonly Func<Transform> _parent;

    /// <param name="window">The part of the game's interface it belongs to, for the report.</param>
    /// <param name="path">Its name, or its path below the parent.</param>
    /// <param name="parent">Where the game keeps it, or null for an object at the root of the scene.</param>
    public GameAnchor(string window, string path, Func<Transform> parent)
    {
        _window = window;
        Path = path;
        _parent = parent;
    }

    public string Path { get; }

    public string Name => _window + ": " + Path;

    /// <summary>Whether the game has the object, or null while its parent isn't there, such as outside a world.</summary>
    public bool? Found => _parent != null && _parent() == null ? null : Find() != null;

    /// <summary>The object where the game keeps it, or null.</summary>
    public Transform Find()
    {
        if (_parent != null)
        {
            var parent = _parent();
            return parent != null ? In(parent) : null;
        }

        var root = GameObject.Find(Path);
        return root != null ? root.transform : null;
    }

    /// <summary>The same object below another parent, such as a copy of its window or another slot.</summary>
    public Transform In(Transform parent) => parent.Find(Path);
}

/// <summary>Every object of the game's interface that the mod looks up by name.</summary>
public static class GameAnchors
{
    public static readonly GameAnchor Canvas = new("Scene", "Canvas", null);

    public static readonly GameAnchor Help = new("Minimap", "Help", Minimap);
    public static readonly GameAnchor HelpIcon = new("Minimap help button", "HelpIcon", Help.Find);
    public static readonly GameAnchor PlayersOnline = new("Minimap", "IconPlayersOnline", Minimap);
    public static readonly GameAnchor MinimapCircle = new("Minimap", "Minimap Circle", Minimap);
    public static readonly GameAnchor MinimapImage = new("Minimap", "Minimap Circle/Minimap Image", Minimap);

    public static readonly GameAnchor PlayerMark = new("Player", "MiniMapMark", LocalPlayer);

    public static readonly GameAnchor QuestLogTitle = new("Quest Log", "Title", QuestLog);
    public static readonly GameAnchor QuestLogTitleText = new("Quest Log", "Title/TitleText", QuestLog);
    public static readonly GameAnchor QuestLogCount = new("Quest Log", "NumberQuestsText", QuestLog);
    public static readonly GameAnchor QuestLogClose = new("Quest Log", "ButtonClose", QuestLog);
    public static readonly GameAnchor QuestLogQuests = new("Quest Log", "Quests", QuestLog);
    public static readonly GameAnchor QuestLogActive = new("Quest Log", "ActiveQuests", QuestLog);
    public static readonly GameAnchor QuestLogCompleted = new("Quest Log", "CompletedQuests", QuestLog);

    // All slots of a window are alike, so its first one stands for the rest.
    public static readonly GameAnchor ProfessionName = new("Professions slot", "NameProfession", ProfessionSlot);
    public static readonly GameAnchor ProfessionIcon = new("Professions slot", "0/icon", ProfessionSlot);
    public static readonly GameAnchor SkillbarBackground = new("Skillbar slot", "Background", SkillbarSlot);
    public static readonly GameAnchor SkillbarFrame = new("Skillbar slot", "Frame", SkillbarSlot);

    public static readonly IReadOnlyList<GameAnchor> All = new[]
    {
        Canvas, Help, HelpIcon, PlayersOnline, MinimapCircle, MinimapImage, PlayerMark,
        QuestLogTitle, QuestLogTitleText, QuestLogCount, QuestLogClose, QuestLogQuests, QuestLogActive, QuestLogCompleted,
        ProfessionName, ProfessionIcon, SkillbarBackground, SkillbarFrame,
    };

    private static Transform Minimap()
    {
        var map = UIMap.singleton;
        return map != null && map.panelMinimap != null ? map.panelMinimap.transform : null;
    }

    private static Transform LocalPlayer()
    {
        var player = Player.localPlayer;
        return player != null ? player.transform : null;
    }

    private static Transform QuestLog()
    {
        var quests = UIQuests.singleton;
        return quests != null && quests.panel != null ? quests.panel.transform : null;
    }

    private static Transform ProfessionSlot()
    {
        var professions = UIProfessions.singleton;
        return professions != null && professions.slotAdventuring != null ? professions.slotAdventuring.transform : null;
    }

    private static Transform SkillbarSlot()
    {
        var skillbar = UISkillbar.singleton;
        if (skillbar == null || skillbar.slots == null || skillbar.slots.Length == 0) return null;
        return skillbar.slots[0] != null ? skillbar.slots[0].transform : null;
    }
}
