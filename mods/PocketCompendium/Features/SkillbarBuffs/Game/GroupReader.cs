using System.Collections.Generic;
using Il2Cpp;
using Il2CppMirror;
using PocketCompendium.Features.SkillbarBuffs.Model;
using UnityEngine;

namespace PocketCompendium.Features.SkillbarBuffs.Game;

/// <summary>Reads the effects on the player, their group and their target.</summary>
internal sealed class GroupReader
{
    private static readonly IReadOnlyList<Effect> NoEffects = new List<Effect>();

    private readonly List<Effect> _mine = new();
    private readonly List<Member> _group = new();

    /// <summary>The effects on the player.</summary>
    public IReadOnlyList<Effect> Mine => _mine;

    /// <summary>The living player with everyone a buff could reach. Empty while the player is dead.</summary>
    public IReadOnlyList<Member> Group => _group;

    /// <summary>The effects on the target.</summary>
    public IReadOnlyList<Effect> Target { get; private set; } = NoEffects;

    /// <summary>Whether the target is another player, a mercenary or a pet.</summary>
    public bool TargetIsFriend { get; private set; }

    public void Refresh(Player player)
    {
        _mine.Clear();
        Read(player.skills.buffs, _mine);
        ReadTarget(player);
        ReadGroup(player);
    }

    public void Clear()
    {
        _mine.Clear();
        _group.Clear();
        Target = NoEffects;
        TargetIsFriend = false;
    }

    private void ReadTarget(Player player)
    {
        var target = player.Networktarget;
        var frame = UITarget.singleton;
        // The locked target keeps its frame while another target, such as a mercenary to heal, is selected.
        if ((target == null || target.netId == player.netId) && frame != null) target = frame.lockedTarget;

        TargetIsFriend = target != null && (target.TryCast<Player>() != null || target.TryCast<Pet>() != null);
        var skills = SkillsOf(target);
        if (skills == null)
        {
            Target = NoEffects;
            return;
        }

        var effects = new List<Effect>();
        Read(skills.buffs, effects);
        Target = effects;
    }

    private void ReadGroup(Player player)
    {
        _group.Clear();
        if (player.health.current <= 0) return;

        _group.Add(new Member(MemberKind.You, IsCaster(player.className), 0f, _mine));
        Vector2 centre = player.transform.position;
        AddMercenaries(player, centre);
        AddPet(player.NetworkactivePet, MemberKind.Pet, centre);
        AddParty(player, centre);
    }

    private void AddMercenaries(Player owner, Vector2 centre)
    {
        AddPet(owner.NetworkactiveMercenary, MemberKind.Mercenary, centre);
        AddPet(owner.NetworkactiveMercenary2, MemberKind.Mercenary, centre);
        AddPet(owner.NetworkactiveMercenary3, MemberKind.Mercenary, centre);
        AddPet(owner.NetworkactiveMercenary4, MemberKind.Mercenary, centre);
    }

    // The game's mercenaries skip familiars, and buffs for casters skip combat pets.
    // Source: server-scripts/Pet.cs:AnyoneNeedBuff.
    private void AddPet(Pet pet, MemberKind kind, Vector2 centre)
    {
        if (pet == null || pet.isFamiliar || pet.health.current <= 0) return;
        Add(kind, kind == MemberKind.Mercenary && IsCaster(pet.typeMonster), pet, centre);
    }

    // Only members this client has loaded are known, so one far away counts as nothing rather than
    // as lacking a buff.
    private void AddParty(Player player, Vector2 centre)
    {
        if (!player.party.InParty()) return;
        var members = player.party.party.members;
        if (members == null) return;
        foreach (string name in members)
        {
            if (name == player.nameEntity || !Player.onlinePlayers.TryGetValue(name, out var other)) continue;
            if (other == null) continue;
            if (other.health.current > 0) Add(MemberKind.OtherPlayer, IsCaster(other.className), other, centre);

            // Another player's mercenaries are out of reach of the player's mercenary-only buffs.
            AddOthers(other.NetworkactiveMercenary, centre);
            AddOthers(other.NetworkactiveMercenary2, centre);
            AddOthers(other.NetworkactiveMercenary3, centre);
            AddOthers(other.NetworkactiveMercenary4, centre);
        }
    }

    private void AddOthers(Pet mercenary, Vector2 centre)
    {
        if (mercenary == null || mercenary.health.current <= 0) return;
        Add(MemberKind.OtherPlayer, IsCaster(mercenary.typeMonster), mercenary, centre);
    }

    private void Add(MemberKind kind, bool caster, Entity entity, Vector2 centre)
    {
        var skills = SkillsOf(entity);
        if (skills == null) return;
        var effects = new List<Effect>();
        Read(skills.buffs, effects);
        _group.Add(new Member(kind, caster, Vector2.Distance(centre, entity.transform.position), effects));
    }

    private static bool IsCaster(string className) => className is not ("Warrior" or "Rogue");

    internal static Skills SkillsOf(Entity entity)
    {
        if (entity == null) return null;
        var player = entity.TryCast<Player>();
        if (player != null) return player.skills;
        var pet = entity.TryCast<Pet>();
        if (pet != null) return pet.skills;
        var monster = entity.TryCast<Monster>();
        if (monster != null) return monster.skills;
        var npc = entity.TryCast<Npc>();
        return npc != null ? npc.skills : null;
    }

    private static void Read(SyncList<Buff> buffs, List<Effect> into)
    {
        for (int index = 0; index < buffs.Count; index++)
        {
            Buff buff = buffs[index];
            var data = buff.data;
            string name = data.nameSkill;
            into.Add(new Effect(name, data.categoryBuff ?? string.Empty, buff.buffTimeEnd, buff.buffTime, BuffFacts.Endless(data, name)));
        }
    }
}
