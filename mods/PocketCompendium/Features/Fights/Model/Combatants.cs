namespace PocketCompendium.Features.Fights.Model;

/// <summary>What a hit counts against, as the game's <c>DamageType</c> orders it.</summary>
public enum DamageKind
{
    Physical,
    Magic,
    Poison,
    Fire,
    Cold,
    Disease,
}

/// <summary>
/// Someone in the player's group. <see cref="Id"/> stays the same when a mercenary is called
/// again, although the game then gives it a new network identity.
/// </summary>
public sealed class Person
{
    public Person(string id, string name, string className)
    {
        Id = id;
        Name = name;
        ClassName = className;
    }

    public string Id { get; }
    public string Name { get; }
    public string ClassName { get; }
}

/// <summary>How an enemy ranks when a fight takes its name from the strongest one.</summary>
public enum FoeRank
{
    Ordinary,
    Elite,
    Fabled,
    Boss,
}

/// <summary>One enemy, told apart from others with its name by <see cref="Id"/>.</summary>
public sealed class Foe
{
    public Foe(uint id, string name, FoeRank rank, int maxHealth)
    {
        Id = id;
        Name = name;
        Rank = rank;
        MaxHealth = maxHealth;
    }

    public uint Id { get; }
    public string Name { get; }
    public FoeRank Rank { get; }
    public int MaxHealth { get; }
}

/// <summary>
/// What caused a hit or heal: a skill or effect by its key in the game's data, or null where the
/// game doesn't say, as for a guest.
/// </summary>
public readonly record struct Cause(string Skill, DamageKind Kind, bool OverTime = false);
