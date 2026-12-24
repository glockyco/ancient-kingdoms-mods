using System.Collections.Generic;
using Il2Cpp;
using PocketCompendium.Features.SkillbarBuffs.Game;
using UnityEngine;

namespace PocketCompendium.Features.SkillbarBuffs.Ui;

/// <summary>
/// Draws the debuffs others cast on a monster smaller and faded in the target and locked target
/// frames. The game sets each slot's icon colour on every update, so this changes the slot's scale
/// and a canvas group, which the game leaves alone.
/// Source: server-scripts/UITarget.cs:RefreshTargetBuffs.
/// </summary>
internal sealed class TargetDebuffs
{
    private const float OthersScale = 0.62f;
    private const float OthersAlpha = 0.5f;

    private readonly Dictionary<int, Slot> _slots = new();
    private readonly List<int> _dead = new();
    private int _shownCount = -1;
    private uint _shownTarget;

    private sealed class Slot
    {
        public Transform Transform;
        public CanvasGroup Group;
        public bool Reduced;
    }

    /// <summary>
    /// Marks the slots when <paramref name="refresh"/> is set, or at once when the target or the
    /// number of its effects changed, because the game then shows other effects in the same slots.
    /// </summary>
    public void Update(Player player, bool refresh)
    {
        var frame = UITarget.singleton;
        if (frame == null) return;

        var target = player.Networktarget;
        uint id = target != null ? target.netId : 0;
        int count = Children(frame.buffsPanel) * 1000 + Children(frame.targetLockbuffsPanel);
        if (!refresh && id == _shownTarget && count == _shownCount) return;
        _shownTarget = id;
        _shownCount = count;
        Mark(frame.buffsPanel, target, player);
        Mark(frame.targetLockbuffsPanel, frame.lockedTarget, player);
    }

    private static int Children(Transform panel) => panel != null ? panel.childCount : 0;

    /// <summary>Returns every slot to the game's look.</summary>
    public void Restore()
    {
        foreach (var slot in _slots.Values)
        {
            if (slot.Transform == null) continue;
            Set(slot, false);
            if (slot.Group != null) Object.Destroy(slot.Group);
        }
        _slots.Clear();
    }

    /// <summary>Forgets the slots of a world that unloaded.</summary>
    public void Forget() => _slots.Clear();

    private void Mark(Transform panel, Entity target, Player player)
    {
        if (panel == null || !panel.gameObject.activeInHierarchy) return;
        // On a friend every debuff matters, whoever cast it.
        var monster = target != null ? target.TryCast<Monster>() : null;
        var buffs = monster != null ? monster.skills.buffs : null;
        for (int index = 0; index < panel.childCount; index++)
        {
            bool others = buffs != null && index < buffs.Count && CastByOthers(buffs[index], player);
            var child = panel.GetChild(index);
            int id = child.GetInstanceID();
            if (!_slots.TryGetValue(id, out var slot) || slot.Transform == null)
            {
                if (!others) continue;
                Prune();
                slot = new Slot { Transform = child, Group = child.gameObject.AddComponent<CanvasGroup>() };
                _slots[id] = slot;
            }

            if (slot.Reduced != others) Set(slot, others);
        }
    }

    // A debuff has one entry whoever casts it, so one of the player's own skills counts as theirs
    // even after a mercenary or another player renewed it. An effect without a caster, such as a
    // boss's own weakness, keeps its look.
    private static bool CastByOthers(Buff buff, Player player)
    {
        uint caster = buff.damageSourceNetId;
        if (caster == 0 || caster == player.netId) return false;
        var data = buff.data;
        if (data.TryCast<TargetDebuffSkill>() == null && data.TryCast<AreaDebuffSkill>() == null) return false;
        int known = player.skills.GetSkillIndexByName(data.nameSkill);
        return known < 0 || player.skills.skills[known].level <= 0;
    }

    private static void Set(Slot slot, bool reduced)
    {
        slot.Reduced = reduced;
        slot.Transform.localScale = Vector3.one * (reduced ? OthersScale : 1f);
        if (slot.Group != null) slot.Group.alpha = reduced ? OthersAlpha : 1f;
    }

    private void Prune()
    {
        _dead.Clear();
        foreach (var (id, slot) in _slots)
            if (slot.Transform == null) _dead.Add(id);
        foreach (int id in _dead) _slots.Remove(id);
    }
}
