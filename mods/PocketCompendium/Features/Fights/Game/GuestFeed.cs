using System;
using HarmonyLib;
using Il2Cpp;
using Il2CppMirror;
using PocketCompendium.Core;
using PocketCompendium.Features.Fights.Model;
using UnityEngine;

namespace PocketCompendium.Features.Fights.Game;

/// <summary>
/// Reads hits and heals in someone else's world. The game sends each hit with its attacker, amount
/// and damage type, but without the skill. Heals come without the healer, so who healed how much
/// comes from the totals of the game's meter, which it sends for everyone.
/// </summary>
internal sealed class GuestFeed
{
    private const float MeterSeconds = 0.2f;

    // The type Entity.RpcPositivePopup has for health. The others are mana, energy and both.
    private const int HealthPopup = 0;

    private static GuestFeed _current;
    private static bool _patched;

    private readonly FightRecorder _recorder;
    private readonly GroupWatch _group;
    private readonly HitRouter _router;
    private readonly Action<Exception> _fail;
    private readonly HealthWatch _health = new();
    private readonly MeterWatch _meter = new();
    private float _nextMeter;

    public GuestFeed(FightRecorder recorder, GroupWatch group, HitRouter router, Action<Exception> fail)
    {
        _recorder = recorder;
        _group = group;
        _router = router;
        _fail = fail;
    }

    public void Start()
    {
        _current = this;
        if (_patched) return;
        _patched = true;
        Patching.Apply(typeof(HitPatch));
        Patching.Apply(typeof(HealPatch));
    }

    public void Stop()
    {
        if (_current == this) _current = null;
        Clear();
    }

    public void Clear()
    {
        _health.Clear();
        _meter.Clear();
    }

    /// <summary>Reads what everyone healed since the last look. Runs every frame after the group is known.</summary>
    public void Update()
    {
        if (NetworkServer.active || Time.unscaledTime < _nextMeter) return;
        _nextMeter = Time.unscaledTime + MeterSeconds;
        for (int index = 0; index < _group.Members.Count; index++)
        {
            var member = _group.Members[index];
            int healed = _meter.Grown(member.netId, member.combatMeter.meterHealingDone);
            if (healed > 0) _recorder.Healed(Now, _group.Group[index].Person, null, new Cause(null, DamageKind.Magic), healed, 0, false, 0, 0);
        }
    }

    private static double Now => Time.unscaledTimeAsDouble;

    private void Hit(Entity target, int amount, DamageType type, bool critical, bool overTime, uint sourceId)
    {
        var source = sourceId != 0 && NetworkClient.spawned.TryGetValue(sourceId, out var identity) && identity != null
            ? identity.GetComponent<Entity>()
            : null;
        if (!_router.Concerns(source, target)) return;
        var (landed, after) = _health.Hit(Now, target.netId, target.health.current, amount);
        if (landed > 0) _router.Report(Now, source, target, new Cause(null, (DamageKind)(int)type, overTime), landed, critical, after);
    }

    private void Heal(Entity target, int amount, bool critical)
    {
        if (!_group.IsMember(target)) return;
        int max = target.health.max;
        var (landed, after) = _health.Heal(Now, target.netId, target.health.current, max, amount);
        _recorder.Healed(Now, null, _group.PersonOf(target), new Cause(null, DamageKind.Magic), landed, 0, critical, after, max);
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
            if (type == HealthPopup) Guard(feed => feed.Heal(__instance, value, isCritic));
        }
    }
}
