using System;
using System.Collections.Generic;
using HarmonyLib;
using Il2Cpp;
using PocketCompendium.Core;
using PocketCompendium.Features.Fights.Model;
using UnityEngine;

namespace PocketCompendium.Features.Fights.Game;

/// <summary>
/// Reads hits and heals where the world is calculated, in the player's own world or as its host.
/// The hooks sit in the functions the game's own meter is fed from, so sums agree with it.
/// </summary>
internal sealed class HostFeed
{
    /// <summary>The cause of damage an enemy takes for hitting someone with thorns, or for being parried.</summary>
    public const string Thorns = "Thorns";

    /// <summary>The game's name for the skill, because its messages name none.</summary>
    public const string Sacrifice = "Divine Sacrifice";

    /// <summary>The kind of the game's number over a character that shows health and nothing else.</summary>
    public const int HealthPopup = 0;

    // One hit being calculated. Hits nest, because one can set off another.
    private sealed class Blow
    {
        public Entity Attacker;
        public Entity Victim;
        public Cause Cause;
        public int Landed;
        public bool Critical;
        public int HealthAfter;
    }

    private static HostFeed _current;

    private readonly FightRecorder _recorder;
    private readonly GroupWatch _group;
    private readonly SkillBook _skills;
    private readonly Action<Exception> _fail;
    private readonly Stack<Blow> _blows = new();
    private readonly Stack<string> _healing = new();
    private Entity _healed;
    private int _healedFull;
    private int _healedFrame = -1;
    private int _healedFrom;
    private uint _creditedId;
    private int _creditedFrame = -1;
    private bool _tickCritical;
    private uint _tickedId;
    private int _tickedFrame = -1;
    private int _ticked;
    private int _healthBefore;

    public HostFeed(FightRecorder recorder, GroupWatch group, SkillBook skills, Action<Exception> fail)
    {
        _recorder = recorder;
        _group = group;
        _skills = skills;
        _fail = fail;
    }

    // Without these three no hit can be told from another, so the feature stops.
    private static readonly Type[] Required = { typeof(DealDamagePatch), typeof(MeterDamagePatch), typeof(HitMessagePatch) };

    private static readonly (Type Patch, string WhatIsLost)[] Optional =
    {
        (typeof(MeterHealingPatch), "healer names in Fights"),
        (typeof(OverTimePatch), "damage and healing over time in Fights"),
        (typeof(ReceivedHealingPatch), "healing beyond full health in Fights"),
        (typeof(PopupPatch), "healing from potions in Fights"),
        (typeof(BloodPactPatch), "the health Blood Pact costs in Fights"),
        (typeof(DeathBloomPatch), "the health Death Bloom costs in Fights"),
        (typeof(TargetHealPatch), "the names of single target heals in Fights"),
        (typeof(AreaHealPatch), "the names of area heals in Fights"),
        (typeof(CadencePatch), "Final Cadence's name in Fights"),
        (typeof(DivineFavorPatch), "Divine Favor's healing in Fights"),
        (typeof(EmergencyHealPatch), "the name of a Paladin mercenary's emergency heal in Fights"),
    };

    /// <summary>Whether every hook is in place, so that nothing is missing from a fight.</summary>
    public bool Complete { get; private set; }

    public void Start()
    {
        _current = this;
        foreach (var patch in Required) Patching.Apply(patch);
        Complete = true;
        foreach (var (patch, whatIsLost) in Optional) Complete &= Patching.TryApply(patch, whatIsLost);
    }

    public void Stop()
    {
        if (_current == this) _current = null;
        NewFrame();
    }

    /// <summary>
    /// Each hit starts and ends within one frame. One the game left through an error would stay
    /// open and take the next hits for its own.
    /// </summary>
    public void NewFrame()
    {
        _blows.Clear();
        _healing.Clear();
        _healed = null;
        _tickCritical = false;
    }

    private static double Now => Time.unscaledTimeAsDouble;

    // Whether a hit has anything to do with the group. Hits between strangers don't count.
    private bool Concerns(Entity attacker, Entity victim) => _group.PersonOf(attacker) != null || _group.PersonOf(victim) != null;

    private void Open(Entity attacker, Entity victim, ScriptableSkill skill, DamageType type)
    {
        // A hit between strangers still opens, so that what it sets off isn't taken for the hit around it.
        var blow = new Blow();
        if (Concerns(attacker, victim))
        {
            blow.Attacker = attacker;
            blow.Victim = victim;
            blow.Cause = new Cause(_skills.KeyOf(skill), (DamageKind)(int)type);
        }
        _blows.Push(blow);
    }

    private void Close()
    {
        if (_blows.Count == 0) return;
        var blow = _blows.Pop();
        if (blow.Landed > 0) Report(blow.Attacker, blow.Victim, blow.Cause, blow.Landed, blow.Critical, blow.HealthAfter);
    }

    // The game credits the attacker's hit to the attacker, and thorns and parries to the one who was hit.
    private void Credit(Entity credited, int amount)
    {
        if (amount <= 0 || _blows.Count == 0) return;
        var blow = _blows.Peek();
        if (blow.Attacker == null) return;
        if (credited.netId == blow.Attacker.netId)
        {
            blow.Landed += amount;
            blow.HealthAfter = blow.Victim.health.current;
            return;
        }
        Report(credited, blow.Attacker, new Cause(Thorns, blow.Cause.Kind), amount, false, blow.Attacker.health.current);
    }

    private void HitMessage(Combat victim, int amount, DamageType type, float criticalSize, bool overTime, uint source)
    {
        // Damage over time has a hook of its own that also knows the effect. It follows this
        // message, which alone says whether the tick was critical.
        if (overTime)
        {
            _tickCritical = criticalSize > 0f;
            return;
        }
        if (_blows.Count > 0)
        {
            var blow = _blows.Peek();
            if (blow.Victim == null) return;
            var hit = victim.entity;
            if (hit.netId == blow.Victim.netId)
            {
                if (criticalSize > 0f) blow.Critical = true;
            }
            else if (hit.netId != blow.Attacker.netId && _group.IsMember(hit))
            {
                // A paladin's Sacrifice takes a share of the hit on an ally.
                _recorder.Took(Now, _group.PersonOf(hit), _group.FoeOf(blow.Attacker), blow.Cause, amount, false, hit.health.current, hit.health.max);
            }
            return;
        }

        // Outside a hit, a trap sends one without a source. A paladin's Sacrifice names the ally
        // whose damage over time it takes a share of.
        var entity = victim.entity;
        if (source == entity.netId || !_group.IsMember(entity)) return;
        string skill = source != 0 ? Sacrifice : null;
        _recorder.Took(Now, _group.PersonOf(entity), null, new Cause(skill, (DamageKind)(int)type), amount, false, entity.health.current, entity.health.max);
    }

    private void OverTime(Skills skills, Buff buff, int amount, bool isDamage)
    {
        var target = skills.entity;
        bool critical = _tickCritical;
        _tickCritical = false;
        int after = AfterTick(target, isDamage ? -amount : amount);
        uint sourceId = buff.damageSourceNetId;
        // Traps, burning ground, hazards of a zone, food and potions name no source, and the game
        // credits nobody. A source can also be gone, such as a dead monster whose poison goes on.
        Entity source = Il2CppMirror.NetworkServer.spawned.TryGetValue(sourceId, out var identity) && identity != null
            ? identity.GetComponent<Entity>()
            : null;
        if (!Concerns(source, target)) return;

        if (isDamage)
        {
            if (amount <= 0) return;
            var cause = new Cause(_skills.KeyOf(buff), KindOf(buff.data), true);
            if (sourceId == target.netId) Paid(target, cause, amount, after);
            else Report(source, target, cause, amount, critical, after);
            return;
        }

        int full = TakeHealed(target, amount);
        if (full <= 0) return;
        var healer = _group.PersonOf(source);
        var person = _group.IsMember(target) ? _group.PersonOf(target) : null;
        _recorder.Healed(Now, healer, person, new Cause(_skills.KeyOf(buff), DamageKind.Magic, true), amount, full - amount, false, after, target.health.max);
    }

    // The game applies all ticks of a moment together after the last of these calls.
    private int AfterTick(Entity target, int change)
    {
        if (_tickedId != target.netId || _tickedFrame != Time.frameCount) _ticked = 0;
        _tickedId = target.netId;
        _tickedFrame = Time.frameCount;
        _ticked += change;
        return Mathf.Clamp(target.health.current + _ticked, 0, target.health.max);
    }

    // Health someone gave for their own skill belongs in a death's list, but no enemy took it.
    private void Paid(Entity payer, Cause cause, int amount, int after)
    {
        if (amount > 0 && _group.IsMember(payer)) _recorder.Paid(Now, _group.PersonOf(payer), cause, amount, after, payer.health.max);
    }

    private void Applied(Entity caster, ScriptableSkill skill) =>
        Paid(caster, new Cause(_skills.KeyOf(skill), DamageKind.Magic), _healthBefore - caster.health.current, caster.health.current);

    // Potions heal without a word to the meter. This message follows every heal, so what nothing
    // has reported by then came from one.
    private void Popup(Entity target, int amount, int type)
    {
        if (!_group.IsMember(target)) return;
        int landed;
        if (_healed != null && _healedFrame == Time.frameCount && _healed.netId == target.netId)
        {
            // A tick shows its number first, and its health comes later.
            landed = target.health.current - _healedFrom;
            if (landed <= 0) return;
            _healed = null;
        }
        else
        {
            if (type != HealthPopup || (_creditedId == target.netId && _creditedFrame == Time.frameCount)) return;
            landed = amount;
        }
        _recorder.Healed(Now, null, _group.PersonOf(target), new Cause(null, DamageKind.Magic), landed, 0, false, target.health.current, target.health.max);
    }

    private void Healed(Entity healer, int landed)
    {
        var target = _healed;
        if (target == null) return;
        int full = TakeHealed(target, landed);
        _creditedId = target.netId;
        _creditedFrame = Time.frameCount;
        var person = _group.PersonOf(healer);
        var receiver = _group.IsMember(target) ? _group.PersonOf(target) : null;
        if (person == null && receiver == null) return;
        _recorder.Healed(Now, person, receiver, new Cause(HealingSkill(healer), DamageKind.Magic), landed, full - landed, false, target.health.current, target.health.max);
    }

    // Healing outside a healing skill comes from a hit of the healer's own, such as life drain. The one
    // who is hit can heal inside the hit too, and that heal isn't the attacker's skill.
    private string HealingSkill(Entity healer)
    {
        if (_healing.Count > 0) return _healing.Peek();
        if (_blows.Count == 0) return null;
        var blow = _blows.Peek();
        return blow.Attacker != null && blow.Attacker.netId == healer.netId ? blow.Cause.Skill : null;
    }

    // Source: server-scripts/PlayerSkills.cs:TriggerDivineFavor — removes the buff, sets the Paladin's
    // health to full and credits the heal to them, without VirtueCombat.ReceivedHealing to name who was healed.
    private void DivineFavorStarts(Player paladin)
    {
        var skills = paladin.skills;
        _healing.Push(_skills.KeyOf(skills.buffs[skills.GetBuffIndexByName("Divine Favor")]));
        _healed = paladin;
        _healedFull = 0;
        _healedFrame = Time.frameCount;
    }

    // Neither heal always happens: Divine Favor heals nobody at full health, and the mercenary can lack
    // the mana. A target left behind would claim the next number shown over it.
    private void RescueEnds()
    {
        _healing.TryPop(out _);
        _healed = null;
    }

    private int TakeHealed(Entity target, int landed)
    {
        bool known = _healed != null && _healedFrame == Time.frameCount && _healed.netId == target.netId;
        int full = known ? Mathf.Max(landed, _healedFull) : landed;
        _healed = null;
        return full;
    }

    private void Report(Entity source, Entity target, Cause cause, int amount, bool critical, int healthAfter)
    {
        var victim = _group.PersonOf(target);
        if (victim == null)
        {
            var foe = _group.FoeOf(target);
            var person = _group.PersonOf(source);
            if (foe != null && person != null) _recorder.Dealt(Now, person, foe, cause, amount, critical);
            return;
        }

        // What hits a pet isn't its owner's damage taken.
        if (!_group.IsMember(target)) return;
        if (_group.PersonOf(source) != null) return;
        _recorder.Took(Now, victim, _group.FoeOf(source), cause, amount, critical, healthAfter, target.health.max);
    }

    // Source: server-scripts/Skills.cs:GetOverTimeDamageType.
    private static DamageKind KindOf(BuffSkill data) =>
        data.isPoisonDebuff ? DamageKind.Poison
        : data.isFireDebuff ? DamageKind.Fire
        : data.isColdDebuff ? DamageKind.Cold
        : data.isDiseaseDebuff ? DamageKind.Disease
        : data.isMeleeDebuff ? DamageKind.Physical
        : DamageKind.Magic;

    private static void Guard(Action<HostFeed> read)
    {
        var feed = _current;
        if (feed == null) return;
        try
        {
            read(feed);
        }
        catch (Exception exception)
        {
            _current = null;
            feed._fail(exception);
        }
    }

    [HarmonyPatch(typeof(Combat), nameof(Combat.DealDamageAt))]
    private static class DealDamagePatch
    {
        [HarmonyPrefix]
        private static void Before(Combat __instance, Entity victim, ScriptableSkill skill, DamageType damageType) =>
            Guard(feed => feed.Open(__instance.entity, victim, skill, damageType));

        [HarmonyPostfix]
        private static void After() => Guard(feed => feed.Close());
    }

    [HarmonyPatch(typeof(Combat), nameof(Combat.RecordMeterDamage))]
    private static class MeterDamagePatch
    {
        [HarmonyPrefix]
        private static void Before(Combat __instance, int amount) => Guard(feed => feed.Credit(__instance.entity, amount));
    }

    [HarmonyPatch(typeof(Combat), nameof(Combat.RecordMeterHealing))]
    private static class MeterHealingPatch
    {
        [HarmonyPrefix]
        private static void Before(Combat __instance, int amount) => Guard(feed => feed.Healed(__instance.entity, amount));
    }

    [HarmonyPatch(typeof(Combat), nameof(Combat.RpcOnReceivedDamaged))]
    private static class HitMessagePatch
    {
        [HarmonyPrefix]
        private static void Before(Combat __instance, int amount, DamageType damageType, float criticSize, bool isDot, uint damageSourceNetId) =>
            Guard(feed => feed.HitMessage(__instance, amount, damageType, criticSize, isDot, damageSourceNetId));
    }

    [HarmonyPatch(typeof(Skills), nameof(Skills.RecordOverTimeMeterValue))]
    private static class OverTimePatch
    {
        [HarmonyPrefix]
        private static void Before(Skills __instance, Buff buff, int amount, bool isDamage) =>
            Guard(feed => feed.OverTime(__instance, buff, amount, isDamage));
    }

    [HarmonyPatch(typeof(VirtueCombat), nameof(VirtueCombat.ReceivedHealing))]
    private static class ReceivedHealingPatch
    {
        [HarmonyPostfix]
        private static void After(Entity target, int __result) => Guard(feed =>
        {
            feed._healed = target;
            feed._healedFull = __result;
            feed._healedFrame = Time.frameCount;
            feed._healedFrom = target != null ? target.health.current : 0;
        });
    }

    [HarmonyPatch(typeof(Entity), nameof(Entity.RpcPositivePopup))]
    private static class PopupPatch
    {
        [HarmonyPrefix]
        private static void Before(Entity __instance, int __0, int __2) => Guard(feed => feed.Popup(__instance, __0, __2));
    }

    [HarmonyPatch(typeof(NecromancerBloodPactSkill), nameof(NecromancerBloodPactSkill.Apply))]
    private static class BloodPactPatch
    {
        [HarmonyPrefix]
        private static void Before(Entity caster) => Guard(feed => feed._healthBefore = caster.health.current);

        [HarmonyPostfix]
        private static void After(NecromancerBloodPactSkill __instance, Entity caster) => Guard(feed => feed.Applied(caster, __instance));
    }

    [HarmonyPatch(typeof(NecromancerDeathBloomSkill), nameof(NecromancerDeathBloomSkill.Apply))]
    private static class DeathBloomPatch
    {
        [HarmonyPrefix]
        private static void Before(Entity caster) => Guard(feed => feed._healthBefore = caster.health.current);

        [HarmonyPostfix]
        private static void After(NecromancerDeathBloomSkill __instance, Entity caster) => Guard(feed => feed.Applied(caster, __instance));
    }

    [HarmonyPatch(typeof(TargetHealSkill), nameof(TargetHealSkill.Apply))]
    private static class TargetHealPatch
    {
        [HarmonyPrefix]
        private static void Before(TargetHealSkill __instance) => Guard(feed => feed._healing.Push(feed._skills.KeyOf(__instance)));

        [HarmonyPostfix]
        private static void After() => Guard(feed => feed._healing.TryPop(out _));
    }

    [HarmonyPatch(typeof(AreaHealSkill), nameof(AreaHealSkill.Apply))]
    private static class AreaHealPatch
    {
        [HarmonyPrefix]
        private static void Before(AreaHealSkill __instance) => Guard(feed => feed._healing.Push(feed._skills.KeyOf(__instance)));

        [HarmonyPostfix]
        private static void After() => Guard(feed => feed._healing.TryPop(out _));
    }

    [HarmonyPatch(typeof(BardFinalCadenceSkill), nameof(BardFinalCadenceSkill.Apply))]
    private static class CadencePatch
    {
        [HarmonyPrefix]
        private static void Before(BardFinalCadenceSkill __instance) => Guard(feed => feed._healing.Push(feed._skills.KeyOf(__instance)));

        [HarmonyPostfix]
        private static void After() => Guard(feed => feed._healing.TryPop(out _));
    }

    [HarmonyPatch(typeof(PlayerSkills), nameof(PlayerSkills.TriggerDivineFavor))]
    private static class DivineFavorPatch
    {
        [HarmonyPrefix]
        private static void Before(Player player) => Guard(feed => feed.DivineFavorStarts(player));

        [HarmonyPostfix]
        private static void After() => Guard(feed => feed.RescueEnds());
    }

    // Source: server-scripts/PaladinMercenarySkills.cs:TryEmergencyHeal — asks VirtueCombat.ReceivedHealing
    // for emergencyHeal's amount before it decides whether to heal, and credits the heal to the mercenary.
    [HarmonyPatch(typeof(PaladinMercenarySkills), nameof(PaladinMercenarySkills.TryEmergencyHeal))]
    private static class EmergencyHealPatch
    {
        [HarmonyPrefix]
        private static void Before(PaladinMercenarySkills __instance) => Guard(feed => feed._healing.Push(feed._skills.KeyOf(__instance.emergencyHeal)));

        [HarmonyPostfix]
        private static void After() => Guard(feed => feed.RescueEnds());
    }
}
