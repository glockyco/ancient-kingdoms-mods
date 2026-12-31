using System.Collections.Generic;

namespace PocketCompendium.Features.SkillbarBuffs.Model;

/// <summary>Who one cast of a buff reaches.</summary>
public enum Reach
{
    You,

    /// <summary>One friendly target a cast, such as Thornspikes on the tank.</summary>
    OneFriend,

    /// <summary>Everyone friendly in range.</summary>
    Group,

    Mercenaries,
    Pet,
}

public enum MemberKind
{
    You,
    Mercenary,
    Pet,
    OtherPlayer,
}

/// <summary>A living member of the group.</summary>
/// <param name="Caster">Not a Warrior or Rogue, whom buffs for casters skip.</param>
/// <param name="Distance">Distance from the player in yards.</param>
public readonly record struct Member(MemberKind Kind, bool Caster, float Distance, IReadOnlyList<Effect> Effects);

// A plain class, as the game's assemblies hold types that break the compiler's record classes.
/// <summary>A buff a player can keep up, as a skill at its learned rank gives it.</summary>
/// <param name="hasDrawback">It lowers one of the player's values, so leaving it off is a choice.</param>
public sealed class KeepUpBuff(string name, string slot, Reach reach, float range, bool castersOnly, bool worksInDungeons, bool hasDrawback)
{
    public string Name { get; } = name;
    public string Slot { get; } = slot;
    public Reach Reach { get; } = reach;
    public float Range { get; } = range;
    public bool CastersOnly { get; } = castersOnly;
    public bool WorksInDungeons { get; } = worksInDungeons;
    public bool HasDrawback { get; } = hasDrawback;
}

/// <summary>What to remind of for one buff.</summary>
/// <param name="You">The player lacks the buff, or it ends soon.</param>
/// <param name="Others">How many others in reach lack it.</param>
/// <param name="EndsIn">Seconds until the buff ends when it is only ending soon.</param>
public readonly record struct Reminder(bool You, int Others, float? EndsIn)
{
    public bool Any => You || Others > 0;
}

public static class Reminders
{
    private const float KeepUpSeconds = 60f;

    /// <summary>Whether a buff can be kept up: it lasts a minute and is ready again before it ends.</summary>
    public static bool CanKeepUp(float duration, float cooldown) => duration >= KeepUpSeconds && cooldown <= duration;

    /// <summary>
    /// Who lacks <paramref name="buff"/>. Any effect in its slot counts, because casting it would
    /// only replace that one, and mercenaries give their versions of player buffs the same slot.
    /// Source: server-scripts/Pet.cs:HasBuffByNameOrCategory.
    /// </summary>
    public static Reminder Check(KeepUpBuff buff, IReadOnlyList<Member> group, double now, bool inDungeon)
    {
        if (inDungeon && !buff.WorksInDungeons) return default;
        if (buff.Reach == Reach.OneFriend) return CheckOneFriend(buff, group, now);

        bool you = false;
        int others = 0;
        float? endsIn = null;
        foreach (var member in group)
        {
            if (!Reaches(buff, member)) continue;
            var held = Held(buff, member, now);
            if (member.Kind == MemberKind.You)
            {
                if (held == null) you = true;
                else if (held.Value.EndsSoon(now))
                {
                    you = true;
                    endsIn = held.Value.Remaining(now);
                }
            }
            // The player's own copy ends with the others' from the same cast and announces it. Only
            // a buff the player never holds needs the warning from its holders.
            else if (held == null || (buff.Reach is Reach.Mercenaries or Reach.Pet && held.Value.EndsSoon(now)))
            {
                others++;
            }
        }

        return new Reminder(you, others, endsIn);
    }

    // It sits on one target at a time, so it is missing only when nobody has it.
    private static Reminder CheckOneFriend(KeepUpBuff buff, IReadOnlyList<Member> group, double now)
    {
        var longest = Longest(buff, group, now);
        if (longest == null) return new Reminder(true, 0, null);
        return longest.Value.EndsSoon(now) ? new Reminder(true, 0, longest.Value.Remaining(now)) : default;
    }

    private static Effect? Longest(KeepUpBuff buff, IReadOnlyList<Member> group, double now)
    {
        Effect? longest = null;
        foreach (var member in group)
        {
            var held = Held(buff, member, now);
            if (held != null && (longest == null || held.Value.Endless || held.Value.EndsAt > longest.Value.EndsAt))
                longest = held;
        }
        return longest;
    }

    private static bool Reaches(KeepUpBuff buff, Member member)
    {
        if (buff.CastersOnly && !member.Caster) return false;
        return buff.Reach switch
        {
            Reach.You => member.Kind == MemberKind.You,
            // Mercenary buffs reach every active mercenary at any distance.
            // Source: server-scripts/AreaBuffSkill.cs:TryApplyBuff.
            Reach.Mercenaries => member.Kind == MemberKind.Mercenary,
            Reach.Pet => member.Kind == MemberKind.Pet,
            _ => member.Kind == MemberKind.You || member.Distance <= buff.Range,
        };
    }

    private static Effect? Held(KeepUpBuff buff, Member member, double now)
    {
        Effect? held = null;
        foreach (var effect in member.Effects)
        {
            if (!effect.Active(now) || !effect.Fills(buff.Name, buff.Slot)) continue;
            if (held == null || effect.Endless || effect.EndsAt > held.Value.EndsAt) held = effect;
        }
        return held;
    }
}
