using Il2Cpp;
using PocketCompendium.Features.Fights.Model;

namespace PocketCompendium.Features.Fights.Game;

/// <summary>Counts a hit as damage dealt or taken, by who in the group it came from or went to.</summary>
internal sealed class HitRouter
{
    private readonly FightRecorder _recorder;
    private readonly GroupWatch _group;

    public HitRouter(FightRecorder recorder, GroupWatch group)
    {
        _recorder = recorder;
        _group = group;
    }

    /// <summary>Whether a hit has anything to do with the group. Hits between strangers don't count.</summary>
    public bool Concerns(Entity attacker, Entity victim) => _group.PersonOf(attacker) != null || _group.PersonOf(victim) != null;

    public void Report(double now, Entity source, Entity target, Cause cause, int amount, bool critical, int healthAfter)
    {
        var victim = _group.PersonOf(target);
        if (victim == null)
        {
            var foe = _group.FoeOf(target);
            var person = _group.PersonOf(source);
            if (foe != null && person != null) _recorder.Dealt(now, person, foe, cause, amount, critical);
            return;
        }

        // What hits a pet isn't its owner's damage taken.
        if (!_group.IsMember(target)) return;
        if (_group.PersonOf(source) != null) return;
        _recorder.Took(now, victim, _group.FoeOf(source), cause, amount, critical, healthAfter, target.health.max);
    }
}
