using System.Collections.Generic;
using PocketCompendium.Core.Game;
using PocketCompendium.Core.Text;
using PocketCompendium.Features.BossSkills.Model;
using Il2Cpp;

namespace PocketCompendium.Features.BossSkills.Game;

public static class SkillReader
{
    public static bool HasTrackable(Monster monster)
    {
        var skills = monster.skills;
        if (skills == null || skills.skills == null) return false;

        for (int index = 1; index < skills.skills.Count; index++)
        {
            var data = skills.skills[index].data;
            if (data != null && !IsNonCastable(data)) return true;
        }

        return false;
    }

    public static void ReadTrackable(Monster monster, List<TrackedSkill> into)
    {
        into.Clear();

        var skills = monster.skills;
        if (skills == null || skills.skills == null) return;

        for (int index = 1; index < skills.skills.Count; index++)
        {
            Skill skill = skills.skills[index];
            var data = skill.data;
            if (data == null || IsNonCastable(data)) continue;

            into.Add(new TrackedSkill
            {
                Index = index,
                Name = GameText.SkillName(data),
                Icon = skill.image,
                TotalCooldown = skill.cooldown,
            });
        }
    }

    public static int CurrentSkill(Monster monster) => monster.skills != null ? monster.skills.currentSkill : -1;

    public static bool IsCasting(Monster monster) => monster.state == "CASTING";

    public static LiveSkill ReadLive(Monster monster, int index)
    {
        Skill skill = monster.skills.skills[index];
        return new LiveSkill(skill.cooldownEnd);
    }

    /// <summary>
    /// Reads what this process can see of the monster's special-cast gate. The cast mirrors the
    /// game's own unconditional cast in Monster.SelectNextCombatSkillIndex, so a monster without
    /// MonsterSkills is a defect, not a case.
    /// </summary>
    public static GateReading ReadGate(Monster monster)
    {
        var skills = monster.skills.Cast<MonsterSkills>();
        Skill basic = skills.skills[0];
        double cycle = basic.castTime + basic.cooldown + Tuning.RefractorySeconds;

        int current = skills.currentSkill;
        double specialCastEnd = IsCasting(monster) && current >= 1 && current < skills.skills.Count
            ? skills.skills[current].castTimeEnd
            : 0.0;

        bool longerReach = LongerReachReady(monster, skills);
        return GameAccess.HostsServer
            ? GateReading.FromServer(skills.nextSpecialCastTime, monster.startCombatTime, monster.basicOnlySkillTimeEnd, specialCastEnd, cycle, longerReach)
            : GateReading.FromObservation(specialCastEnd, cycle, longerReach);
    }

    // Source: server-scripts/Monster.cs:UpdateServer_MOVING. With the target visible but beyond the
    // reach of the skill the monster would use, a ready skill with a longer reach may start at once.
    private static bool LongerReachReady(Monster monster, MonsterSkills skills)
    {
        var target = monster.Networktarget;
        if (target == null || skills.skills.Count <= 1) return false;
        int current = skills.currentSkill >= 0 && skills.currentSkill < skills.skills.Count ? skills.currentSkill : 0;
        Skill check = skills.skills[current];
        if (Reaches(monster, target, check) || !monster.isTargetVisible(target)) return false;

        for (int index = 1; index < skills.skills.Count; index++)
        {
            Skill skill = skills.skills[index];
            if (skill.castRange > check.castRange && skills.CastCheckSelf(skill) && Reaches(monster, target, skill))
                return true;
        }

        return false;
    }

    // Source: server-scripts/TargetDamageSkill.cs:CheckDistance. The answer of the game's CheckTarget
    // and CheckDistance for a monster. Those also correct the caster's target, which on a host would
    // let this panel change whom a monster fights, so they are never called here.
    private static bool Reaches(Monster monster, Entity target, Skill skill)
    {
        var data = skill.data;
        float range = skill.castRange;
        if (data.TryCast<TargetDamageSkill>() != null)
        {
            if (monster.speed <= -5f) range *= 1.2f;
        }
        else if (data.TryCast<TargetBuffSkill>() is { } buff)
        {
            if (!buff.canBuffEnemies) return buff.canBuffSelf;
        }
        else if (data.TryCast<TargetHealSkill>() is { } heal)
        {
            return heal.canHealSelf;
        }
        else if (data.TryCast<TargetDebuffSkill>() == null && data.TryCast<TargetProjectileSkill>() == null)
        {
            // Skills around or in front of the monster start at any distance.
            return true;
        }

        return monster.CanAttack(target) && Il2Cpp.Utils.ClosestDistance(monster.collider, target.collider) <= range;
    }

    private static bool IsNonCastable(ScriptableSkill data)
    {
        if (data.TryCast<PassiveSkill>() != null) return true;

        var areaBuff = data.TryCast<AreaBuffSkill>();
        if (areaBuff != null && areaBuff.isAura) return true;

        var areaDebuff = data.TryCast<AreaDebuffSkill>();
        if (areaDebuff != null && areaDebuff.isAura) return true;

        return false;
    }
}
