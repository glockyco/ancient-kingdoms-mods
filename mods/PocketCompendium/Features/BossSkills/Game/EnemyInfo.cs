using System.Collections.Generic;
using PocketCompendium.Features.BossSkills.Model;
using Il2Cpp;
using UnityEngine;

namespace PocketCompendium.Features.BossSkills.Game;

public sealed class TrackedSkill
{
    public int Index;
    public string Name = string.Empty;
    public Sprite Icon;
    public float TotalCooldown;
}

public readonly struct LiveSkill
{
    public readonly double CooldownEnd;

    public LiveSkill(double cooldownEnd)
    {
        CooldownEnd = cooldownEnd;
    }
}

public sealed class EnemyInfo
{
    public uint NetId;
    public string Name = string.Empty;
    public Color TierColor;
    public Sprite Portrait;
    public Monster Monster;
    public bool Engaged;
    public List<TrackedSkill> Skills = new();
}
