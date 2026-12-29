using System;
using System.Collections.Generic;
using HarmonyLib;
using Il2Cpp;
using Il2CppMirror;
using PocketCompendium.Core;
using PocketCompendium.Features.Fights.Model;
using UnityEngine;

namespace PocketCompendium.Features.Fights.Game;

/// <summary>
/// Reads hits and heals in someone else's world. The game sends each hit with its attacker, amount
/// and damage type, but without the skill. Heals come without the healer. How much landed, and who
/// healed how much, comes from the totals of the game's meter, which it sends for everyone.
/// </summary>
internal sealed class GuestFeed
{
    private static GuestFeed _current;

    private readonly FightRecorder _recorder;
    private readonly GroupWatch _group;
    private readonly Action<Exception> _fail;
    private readonly MeterWatch _damage = new();
    private readonly MeterWatch _healing = new();
    private readonly Dictionary<Person, GuestHits> _hits = new();
    private readonly Dictionary<Person, GuestWounds> _wounds = new();

    public GuestFeed(FightRecorder recorder, GroupWatch group, Action<Exception> fail)
    {
        _recorder = recorder;
        _group = group;
        _fail = fail;
    }

    /// <summary>Whether both hooks are in place, so that nothing is missing from a fight.</summary>
    public bool Complete { get; private set; }

    public void Start()
    {
        _current = this;
        Complete = Patching.TryApply(typeof(HitPatch), "hits in Fights in someone else's world");
        Complete &= Patching.TryApply(typeof(HealPatch), "heals in Fights in someone else's world");
    }

    public void Stop()
    {
        if (_current == this) _current = null;
        Clear();
    }

    public void Clear()
    {
        _damage.Clear();
        _healing.Clear();
        _hits.Clear();
        _wounds.Clear();
    }

    /// <summary>
    /// Counts what arrived since the last look. Runs after the group is known and before its deaths
    /// are, so that a death's list has its last hit.
    /// </summary>
    public void Update()
    {
        if (NetworkServer.active) return;
        double now = Now;
        for (int index = 0; index < _group.Members.Count; index++)
        {
            var member = _group.Members[index];
            var person = _group.Group[index].Person;
            uint id = member.netId;

            int dealt = _damage.Grown(id, member.combatMeter.meterDamageDone);
            HitsOf(person).Grow(now, dealt, (hit, landed) => _recorder.Dealt(hit.At, person, hit.Foe, hit.Cause, landed, hit.Critical));

            int healed = _healing.Grown(id, member.combatMeter.meterHealingDone);
            if (healed > 0) _recorder.Healed(now, person, null, new Cause(null, DamageKind.Magic), healed, 0, false, 0, 0);

            if (!_wounds.TryGetValue(person, out var wounds)) continue;
            int max = member.health.max;
            wounds.Settle(member.health.current, max, (wound, after) =>
            {
                if (wound.Heal) _recorder.Healed(wound.At, null, person, wound.Cause, wound.Amount, 0, wound.Critical, after, max);
                else if (wound.Own) _recorder.Paid(wound.At, person, wound.Cause, wound.Amount, after, max);
                else _recorder.Took(wound.At, person, wound.Foe, wound.Cause, wound.Amount, wound.Critical, after, max);
            });
        }
    }

    private static double Now => Time.unscaledTimeAsDouble;

    private void Hit(Entity target, int amount, DamageType type, bool critical, bool overTime, uint sourceId)
    {
        if (amount <= 0) return;
        var source = sourceId != 0 && NetworkClient.spawned.TryGetValue(sourceId, out var identity) && identity != null
            ? identity.GetComponent<Entity>()
            : null;
        var attacker = _group.PersonOf(source);
        var victim = _group.PersonOf(target);
        var cause = new Cause(null, (DamageKind)(int)type, overTime);
        if (victim == null)
        {
            var foe = attacker != null ? _group.FoeOf(target) : null;
            if (foe == null) return;
            HitsOf(attacker).Add(new SentHit(Now, foe, cause, amount, critical));
        }
        else if (_group.IsMember(target))
        {
            // Only a paladin's Sacrifice names an ally as the source, and it takes a share of the
            // ally's hit. The message doesn't say who struck.
            bool own = source != null && source.netId == target.netId;
            if (attacker != null && !own) cause = new Cause(HostFeed.Sacrifice, (DamageKind)(int)type);
            WoundsOf(victim).Add(new SentWound(Now, attacker == null ? _group.FoeOf(source) : null, cause, amount, false, critical, own));
        }
    }

    private void Heal(Entity target, int amount, bool critical)
    {
        if (amount > 0 && _group.IsMember(target))
            WoundsOf(_group.PersonOf(target)).Add(new SentWound(Now, null, new Cause(null, DamageKind.Magic), amount, true, critical));
    }

    private GuestHits HitsOf(Person person)
    {
        if (!_hits.TryGetValue(person, out var hits)) _hits[person] = hits = new GuestHits();
        return hits;
    }

    private GuestWounds WoundsOf(Person person)
    {
        if (!_wounds.TryGetValue(person, out var wounds)) _wounds[person] = wounds = new GuestWounds();
        return wounds;
    }

    private static void Guard(Action<GuestFeed> read)
    {
        var feed = _current;
        // The world's own process knows more, and HostFeed reads it.
        if (feed == null || NetworkServer.active) return;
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

    [HarmonyPatch(typeof(Combat), nameof(Combat.UserCode_RpcOnReceivedDamaged__Int32__DamageType__Single__Boolean__Boolean__Boolean__Int32__UInt32))]
    private static class HitPatch
    {
        [HarmonyPrefix]
        private static void Before(Combat __instance, int amount, DamageType damageType, float criticSize, bool isDot, uint damageSourceNetId) =>
            Guard(feed => feed.Hit(__instance.entity, amount, damageType, criticSize > 0f, isDot, damageSourceNetId));
    }

    [HarmonyPatch(typeof(Entity), nameof(Entity.UserCode_RpcPositivePopup__Int32__Boolean__Int32))]
    private static class HealPatch
    {
        [HarmonyPrefix]
        private static void Before(Entity __instance, int value, bool isCritic, int type)
        {
            if (type == HostFeed.HealthPopup) Guard(feed => feed.Heal(__instance, value, isCritic));
        }
    }
}
