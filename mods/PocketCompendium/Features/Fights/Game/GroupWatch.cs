using System.Collections.Generic;
using Il2Cpp;
using Il2CppMirror;
using PocketCompendium.Core.Game;
using PocketCompendium.Features.Fights.Model;

namespace PocketCompendium.Features.Fights.Game;

/// <summary>
/// Knows who belongs to the player's group and who their enemies are, by network identity. Every
/// hit in the world asks, also those between strangers, so answers are kept until the group changes.
/// </summary>
internal sealed class GroupWatch
{
    private readonly List<Presence> _group = new();
    private readonly List<Entity> _members = new();
    private readonly List<uint> _ids = new();
    private readonly List<uint> _shownIds = new();
    private readonly Dictionary<uint, Person> _people = new();
    private readonly Dictionary<uint, Foe> _foes = new();

    // Kept over a mercenary's or party member's return, whose network identity is then a new one.
    private readonly Dictionary<string, Person> _known = new();

    public IReadOnlyList<Presence> Group => _group;

    /// <summary>The game's objects for <see cref="Group"/>, in the same order. Valid for this frame.</summary>
    public IReadOnlyList<Entity> Members => _members;

    public void Refresh(Player player)
    {
        _group.Clear();
        _members.Clear();
        _ids.Clear();
        AddPlayer(player);
        if (player.party.InParty())
        {
            var members = player.party.party.members;
            if (members != null)
                foreach (string name in members)
                    if (name != player.nameEntity && Player.onlinePlayers.TryGetValue(name, out var other) && other != null)
                        AddPlayer(other);
        }

        if (Same(_ids, _shownIds)) return;
        _shownIds.Clear();
        _shownIds.AddRange(_ids);
        _people.Clear();
        for (int index = 0; index < _ids.Count; index++) _people[_ids[index]] = _group[index].Person;
    }

    public void Clear()
    {
        _group.Clear();
        _members.Clear();
        _ids.Clear();
        _shownIds.Clear();
        _people.Clear();
        _foes.Clear();
    }

    /// <summary>
    /// The group member an entity's hits and heals count for, or null for anyone else. Pets and
    /// summons count for their owner, as in the game's meter (<c>Combat.RecordMeterValue</c>).
    /// </summary>
    public Person PersonOf(Entity entity)
    {
        if (entity == null) return null;
        uint id = entity.netId;
        if (_people.TryGetValue(id, out var person)) return person;

        var pet = entity.TryCast<Pet>();
        if (pet != null)
        {
            var summon = entity.TryCast<NecromancerMercenaryPet>();
            Entity owner = summon != null && summon.Networksummoner != null ? summon.Networksummoner
                : pet.isMercenary ? null : pet.Networkowner;
            if (owner != null) _people.TryGetValue(owner.netId, out person);
        }
        _people[id] = person;
        return person;
    }

    /// <summary>Whether the entity is a group member itself, not a pet that counts for one.</summary>
    public bool IsMember(Entity entity) => entity != null && _shownIds.Contains(entity.netId);

    public Foe FoeOf(Entity entity)
    {
        if (entity == null) return null;
        uint id = entity.netId;
        if (_foes.TryGetValue(id, out var foe)) return foe;

        var monster = entity.TryCast<Monster>();
        if (monster != null) foe = new Foe(id, monster.nameEntity, RankOf(monster), monster.health.max);
        else if (entity.TryCast<Npc>() != null) foe = new Foe(id, entity.nameEntity, FoeRank.Ordinary, entity.health.max);
        _foes[id] = foe;
        return foe;
    }

    /// <summary>
    /// Whether a living enemy of <paramref name="fight"/> is after someone in the group. The game
    /// freezes enemies the group left far behind, together with their target, so those don't count.
    /// </summary>
    public bool Pursued(Fight fight)
    {
        foreach (uint id in fight.Foes)
        {
            if (!NetworkClient.spawned.TryGetValue(id, out var identity) || identity == null) continue;
            var foe = identity.GetComponent<Entity>();
            if (foe == null || !foe.gameObject.activeInHierarchy || foe.health.current <= 0) continue;
            if (PersonOf(foe.Networktarget) != null) return true;
        }
        return false;
    }

    private void AddPlayer(Player player)
    {
        Add(player, player.nameEntity, player.className);
        AddMercenary(player, player.NetworkactiveMercenary);
        AddMercenary(player, player.NetworkactiveMercenary2);
        AddMercenary(player, player.NetworkactiveMercenary3);
        AddMercenary(player, player.NetworkactiveMercenary4);
    }

    private void AddMercenary(Player owner, Pet mercenary)
    {
        if (mercenary != null) Add(mercenary, owner.nameEntity + "/" + mercenary.nameEntity, mercenary.typeMonster);
    }

    private void Add(Entity entity, string id, string className)
    {
        if (!_known.TryGetValue(id, out var person)) _known[id] = person = new Person(id, entity.nameEntity, className);
        _group.Add(new Presence(person, entity.health.current > 0));
        _members.Add(entity);
        _ids.Add(entity.netId);
    }

    private static FoeRank RankOf(Monster monster) => GameAccess.TierOf(monster) switch
    {
        Tier.Fabled => FoeRank.Fabled,
        Tier.Elite => FoeRank.Elite,
        Tier.Boss => FoeRank.Boss,
        _ => FoeRank.Ordinary,
    };

    private static bool Same(List<uint> left, List<uint> right)
    {
        if (left.Count != right.Count) return false;
        for (int index = 0; index < left.Count; index++)
            if (left[index] != right[index])
                return false;
        return true;
    }
}
