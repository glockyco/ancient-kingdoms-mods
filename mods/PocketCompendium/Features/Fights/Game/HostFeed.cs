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
    private static bool _patched;

    private readonly FightRecorder _recorder;
    private readonly GroupWatch _group;
    private readonly SkillBook _skills;
    private readonly Action<Exception> _fail;
    private readonly Stack<Blow> _blows = new();
    private readonly Stack<string> _healing = new();
    private Entity _healed;
    private int _healedFull;
    private int _healedFrame = -1;
    private bool _tickCritical;

    public HostFeed(FightRecorder recorder, GroupWatch group, SkillBook skills, Action<Exception> fail)
    {
        _recorder = recorder;
        _group = group;
        _skills = skills;
        _fail = fail;
    }

    public void Start()
    {
        _current = this;
        if (_patched) return;
        _patched = true;
        foreach (var patch in new[]
                 {
                     typeof(DealDamagePatch), typeof(MeterDamagePatch), typeof(MeterHealingPatch), typeof(HitMessagePatch),
                     typeof(OverTimePatch), typeof(ReceivedHealingPatch), typeof(TargetHealPatch), typeof(AreaHealPatch), typeof(CadencePatch),
                 })
            Patching.Apply(patch);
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
            if (blow.Victim != null && criticalSize > 0f && victim.entity.netId == blow.Victim.netId) blow.Critical = true;
            return;
        }

        // Outside a hit, only a trap sends one without a source.
        if (source != 0) return;
        var entity = victim.entity;
        if (!_group.IsMember(entity)) return;
        int after = entity.health.current;
        _recorder.Took(Now, _group.PersonOf(entity), null, new Cause(null, (DamageKind)(int)type), amount, false, after, entity.health.max);
    }

    private void OverTime(Skills skills, Buff buff, int amount, bool isDamage)
    {
        var target = skills.entity;
        bool critical = _tickCritical;
        _tickCritical = false;
        uint sourceId = buff.damageSourceNetId;
        if (sourceId == 0) return;
        // The source can be gone, such as a dead monster whose poison goes on.
        Entity source = Il2CppMirror.NetworkServer.spawned.TryGetValue(sourceId, out var identity) && identity != null
            ? identity.GetComponent<Entity>()
            : null;
        if (!Concerns(source, target)) return;

        if (isDamage)
        {
            if (amount <= 0 || sourceId == target.netId) return;
            // The game subtracts the tick after this call.
            int after = Mathf.Max(0, target.health.current - amount);
            Report(source, target, new Cause(_skills.KeyOf(buff), KindOf(buff.data), true), amount, critical, after);
            return;
        }

        int full = TakeHealed(target, amount);
        if (full <= 0) return;
        var healer = _group.PersonOf(source);
        var person = _group.IsMember(target) ? _group.PersonOf(target) : null;
        _recorder.Healed(Now, healer, person, new Cause(_skills.KeyOf(buff), DamageKind.Magic, true), amount, full - amount, false,
            Mathf.Min(target.health.max, target.health.current + amount), target.health.max);
    }

    private void Healed(Entity healer, int landed)
    {
        var target = _healed;
        if (target == null) return;
        int full = TakeHealed(target, landed);
        var person = _group.PersonOf(healer);
        var receiver = _group.IsMember(target) ? _group.PersonOf(target) : null;
        if (person == null && receiver == null) return;
        // Healing outside a healing skill comes from a hit, such as life drain.
        string skill = _healing.Count > 0 ? _healing.Peek() : _blows.Count > 0 ? _blows.Peek().Cause.Skill : null;
        _recorder.Healed(Now, person, receiver, new Cause(skill, DamageKind.Magic), landed, full - landed, false, target.health.current, target.health.max);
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
        });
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
}
