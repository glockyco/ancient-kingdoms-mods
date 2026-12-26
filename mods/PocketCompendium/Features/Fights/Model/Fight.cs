using System.Collections.Generic;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>One fight, from its first hit.</summary>
public sealed class Fight
{
    private readonly Dictionary<uint, Foe> _foes = new();
    private Foe _strongest;

    public Fight(double startedAt)
    {
        StartedAt = startedAt;
        LastHitAt = startedAt;
    }

    public double StartedAt { get; }
    public double LastHitAt { get; private set; }
    public Ledger Ledger { get; } = new();
    public IReadOnlyCollection<uint> Foes => _foes.Keys;

    /// <summary>The strongest enemy's name: a boss, then a fabled, an elite, then the most health.</summary>
    public string Name => _strongest?.Name;

    public bool HasBoss => _strongest?.Rank == FoeRank.Boss;

    public double Since(double now) => now - StartedAt;

    public void Meet(Foe foe)
    {
        if (!_foes.TryAdd(foe.Id, foe)) return;
        if (_strongest == null || (foe.Rank, foe.MaxHealth).CompareTo((_strongest.Rank, _strongest.MaxHealth)) > 0)
            _strongest = foe;
        Ledger.HasBoss = HasBoss;
    }

    public void HitAt(double now)
    {
        if (now <= LastHitAt) return;
        LastHitAt = now;
        Ledger.Length = Since(now);
    }
}
