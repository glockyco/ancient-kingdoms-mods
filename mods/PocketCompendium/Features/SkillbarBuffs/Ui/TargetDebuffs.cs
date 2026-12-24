using System.Collections.Generic;
using Il2Cpp;
using PocketCompendium.Core.Ui;
using PocketCompendium.Features.SkillbarBuffs.Game;
using UnityEngine;

namespace PocketCompendium.Features.SkillbarBuffs.Ui;

/// <summary>
/// Tells the player's own debuffs on a monster from those of others in the target and locked target
/// frames: a gold light around the player's or a column of their own, and a fade on the others'.
/// The game fills its slots by position on every update. It leaves alone whether a slot is active
/// and its canvas group, so those hide and fade one.
/// Source: server-scripts/UITarget.cs:RefreshTargetBuffs.
/// </summary>
internal sealed class TargetDebuffs
{
    private const float OthersAlpha = 0.5f;
    private static readonly Color Light = new Color32(255, 200, 74, 255);
    private static readonly Color Line = new Color32(255, 233, 168, 255);

    private readonly Dictionary<int, Slot> _slots = new();
    private readonly List<int> _dead = new();
    private OwnDebuffColumn _targetColumn;
    private OwnDebuffColumn _lockedColumn;
    private int _shownCount = -1;
    private uint _shownTarget;

    private enum Owner
    {
        /// <summary>A buff, an effect without a caster, or another's cast of a skill the player has too.</summary>
        Neither,
        Player,
        Others,
    }

    private sealed class Slot
    {
        public Transform Transform;
        public CanvasGroup Group;
        public GameObject Frame;
    }

    /// <summary>
    /// Marks the slots when <paramref name="refresh"/> is set, or at once when the target or the
    /// number of its effects changed, because the game then shows other effects in the same slots.
    /// </summary>
    public void Update(Player player, bool refresh, OwnDebuffs own, bool fadeOthers)
    {
        var frame = UITarget.singleton;
        if (frame == null) return;

        // The frame also shows a monster under the pointer while nothing is selected.
        var target = player.Networktarget != null ? player.Networktarget : player.targetMouseOver;
        uint id = target != null ? target.netId : 0;
        int count = Children(frame.buffsPanel) * 1000 + Children(frame.targetLockbuffsPanel);
        if (!refresh && id == _shownTarget && count == _shownCount) return;
        _shownTarget = id;
        _shownCount = count;
        Mark(frame, frame.panel, frame.buffsPanel, ref _targetColumn, target, player, own, fadeOthers);
        Mark(frame, frame.targetLockPanel, frame.targetLockbuffsPanel, ref _lockedColumn, frame.lockedTarget, player, own, fadeOthers);
    }

    private static int Children(Transform panel) => panel != null ? panel.childCount : 0;

    /// <summary>Returns every slot to the game's look.</summary>
    public void Restore()
    {
        foreach (var slot in _slots.Values)
        {
            if (slot.Transform == null) continue;
            slot.Transform.gameObject.SetActive(true);
            if (slot.Group != null)
            {
                slot.Group.alpha = 1f;
                Object.Destroy(slot.Group);
            }
            if (slot.Frame != null) Object.Destroy(slot.Frame);
        }
        _targetColumn?.Destroy();
        _lockedColumn?.Destroy();
        Forget();
    }

    /// <summary>Forgets the slots of a world that unloaded.</summary>
    public void Forget()
    {
        _slots.Clear();
        _targetColumn = null;
        _lockedColumn = null;
        _shownCount = -1;
    }

    private void Mark(UITarget frame, GameObject frameRoot, Transform panel, ref OwnDebuffColumn column,
        Entity target, Player player, OwnDebuffs own, bool fadeOthers)
    {
        if (panel == null || !panel.gameObject.activeInHierarchy) return;
        // On a friend every debuff matters, whoever cast it.
        var monster = target != null ? target.TryCast<Monster>() : null;
        var buffs = monster != null ? monster.skills.buffs : null;
        if (column is { Alive: false }) column = null;
        column?.Begin();
        for (int index = 0; index < panel.childCount; index++)
        {
            var owner = buffs != null && index < buffs.Count ? OwnerOf(buffs[index], player) : Owner.Neither;
            bool marked = own == OwnDebuffs.Frame && owner == Owner.Player;
            bool moved = own == OwnDebuffs.Beside && owner == Owner.Player;
            bool faded = fadeOthers && owner == Owner.Others;
            var child = panel.GetChild(index);
            int id = child.GetInstanceID();
            if (!_slots.TryGetValue(id, out var slot) || slot.Transform == null)
            {
                if (!marked && !faded && !moved) continue;
                Prune();
                slot = new Slot { Transform = child };
                _slots[id] = slot;
            }

            if (moved)
            {
                if (column == null)
                {
                    column = new OwnDebuffColumn(frameRoot.transform, panel, frame.buffSlotTargetPrefab);
                    column.Begin();
                }
                column.Add(child.GetComponent<UIBuffSlotTarget>(), buffs[index]);
            }

            if (child.gameObject.activeSelf == moved) child.gameObject.SetActive(!moved);
            if (marked && slot.Frame == null) slot.Frame = GoldFrame(child);
            if (slot.Frame != null && slot.Frame.activeSelf != marked) slot.Frame.SetActive(marked);
            if (faded && slot.Group == null) slot.Group = child.gameObject.AddComponent<CanvasGroup>();
            if (slot.Group != null) slot.Group.alpha = faded ? OthersAlpha : 1f;
        }
        column?.End();
    }

    // A debuff has one entry whoever casts it. When someone else renews the player's, it is no longer
    // the player's, but it does not fade either, because the player's skill still depends on it.
    private static Owner OwnerOf(Buff buff, Player player)
    {
        uint caster = buff.damageSourceNetId;
        if (caster == 0) return Owner.Neither;
        var data = buff.data;
        if (data.TryCast<TargetDebuffSkill>() == null && data.TryCast<AreaDebuffSkill>() == null) return Owner.Neither;
        if (caster == player.netId) return Owner.Player;
        int known = player.skills.GetSkillIndexByName(data.nameSkill);
        return known < 0 || player.skills.skills[known].level <= 0 ? Owner.Others : Owner.Neither;
    }

    private static GameObject GoldFrame(Transform slot)
    {
        var frame = HudFactory.Rect("PC_OwnDebuff", slot.GetComponent<UIBuffSlotTarget>().outline.transform);
        HudFactory.Stretch(frame.transform, Vector2.zero, Vector2.zero);
        Around("bloom", frame, Shapes.IconBloom, Light);
        Around("line", frame, Shapes.IconLine, Line);
        return frame;
    }

    // The shapes are drawn for a skillbar icon. Anchors keep their proportions on the smaller slot.
    private static void Around(string name, GameObject frame, Sprite shape, Color color)
    {
        var image = HudFactory.Tinted(name, frame.transform, shape, color);
        image.preserveAspect = false;
        var rect = image.rectTransform;
        rect.anchorMin = new Vector2(-Shapes.IconReachShare, -Shapes.IconReachShare);
        rect.anchorMax = new Vector2(1f + Shapes.IconReachShare, 1f + Shapes.IconReachShare);
        rect.offsetMin = Vector2.zero;
        rect.offsetMax = Vector2.zero;
    }

    private void Prune()
    {
        _dead.Clear();
        foreach (var (id, slot) in _slots)
            if (slot.Transform == null) _dead.Add(id);
        foreach (int id in _dead) _slots.Remove(id);
    }
}
