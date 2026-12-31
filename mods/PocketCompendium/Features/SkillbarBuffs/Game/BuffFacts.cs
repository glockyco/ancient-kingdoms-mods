using System.Collections.Generic;
using Il2Cpp;
using PocketCompendium.Core.Text;
using PocketCompendium.Features.SkillbarBuffs.Model;
using UnityEngine;

namespace PocketCompendium.Features.SkillbarBuffs.Game;

/// <summary>What a skill's button can show at one rank.</summary>
internal sealed class SkillFacts
{
    public string Name { get; init; }
    public string DisplayName { get; init; }
    public Sprite Icon { get; init; }
    public Reach Reach { get; init; }

    /// <summary>A debuff, whose time counts on the target.</summary>
    public bool OnTarget { get; init; }

    /// <summary>Null for an effect that cannot be kept up.</summary>
    public KeepUpBuff KeepUp { get; init; }
}

/// <summary>A food, drink, potion or relic and the buff it gives.</summary>
internal sealed class ItemFacts
{
    public string BuffName { get; init; }
    public string DisplayName { get; init; }
    public Sprite Icon { get; init; }
    public string CooldownCategory { get; init; }
    public float Cooldown { get; init; }
    public bool WorksInDungeons { get; init; }
    public bool DoubleExperience { get; init; }

    /// <summary>Whether its buff is worth renewing. Race illusions only change looks.</summary>
    public bool Reminds { get; init; }
}

/// <summary>
/// The effects behind skills and items, read once from the game's data and kept until the world
/// unloads.
/// </summary>
internal sealed class BuffFacts
{
    private readonly Dictionary<(string Name, int Rank), SkillFacts> _skills = new();
    private readonly Dictionary<int, ItemFacts> _items = new();

    /// <summary>The effect of a learned skill, or null when its button shows nothing.</summary>
    public SkillFacts Skill(string name, int rank, ScriptableSkill data)
    {
        if (_skills.TryGetValue((name, rank), out var facts)) return facts;
        facts = Read(name, rank, data);
        _skills[(name, rank)] = facts;
        return facts;
    }

    /// <summary>The buff of an item, or null when it gives none.</summary>
    public ItemFacts Item(Item item)
    {
        if (_items.TryGetValue(item.hash, out var facts)) return facts;
        facts = Read(item.data);
        _items[item.hash] = facts;
        return facts;
    }

    public void Clear()
    {
        _skills.Clear();
        _items.Clear();
    }

    /// <summary>
    /// Whether the effect has no end, or the game shows none.
    /// Source: server-scripts/UIBuffs.cs:Update.
    /// </summary>
    public static bool Endless(BuffSkill data, string name) =>
        data.isPermanent || name is "Rest" or "Serenity" || data.TryCast<PaladinAuraSkill>() != null;

    private static SkillFacts Read(string name, int rank, ScriptableSkill data)
    {
        var buff = data.TryCast<BuffSkill>();
        if (buff == null || rank <= 0 || GameFrames(buff)) return null;
        float duration = buff.GetBuffDuration(rank);
        // A cleanse or dispel acts at once and leaves nothing on anyone.
        if (duration <= 0f || buff.isCleanseSpell) return null;

        var icon = data.image;
        string shown = GameText.SkillName(data);
        if (buff.TryCast<TargetDebuffSkill>() != null || buff.TryCast<AreaDebuffSkill>() != null)
            return new SkillFacts { Name = name, DisplayName = shown, Icon = icon, Reach = Reach.You, OnTarget = true };

        if (ReachOf(buff) is not { } reach) return null;
        var keepUp = Reminders.CanKeepUp(duration, data.cooldown.Get(rank))
            ? new KeepUpBuff(name, buff.categoryBuff ?? string.Empty, reach, data.castRange.Get(rank),
                buff.isOnlyForMagicClasses, data.allowDungeon, HasDrawback(buff, rank))
            : null;
        return new SkillFacts { Name = name, DisplayName = shown, Icon = icon, Reach = reach, KeepUp = keepUp };
    }

    // The game draws its own frame on these buttons while they are active.
    // Source: server-scripts/UISkillbar.cs:RefreshSkillbarSlot.
    private static bool GameFrames(BuffSkill buff)
    {
        if (PlayerSkills.IsBardSong(buff)) return true;
        if (buff.TryCast<PaladinAuraSkill>() != null || buff.TryCast<NecromancerReaperFormSkill>() != null) return true;
        var target = buff.TryCast<TargetBuffSkill>();
        return target != null && target.isToggleStance;
    }

    // Source: server-scripts/TargetBuffSkill.cs:CorrectedTarget, server-scripts/AreaBuffSkill.cs:TryApplyBuff.
    private static Reach? ReachOf(BuffSkill buff)
    {
        if (buff.isPetSkill) return Reach.Pet;
        var target = buff.TryCast<TargetBuffSkill>();
        if (target != null) return target.canBuffOthers ? Reach.OneFriend : Reach.You;
        if (buff.TryCast<AreaBuffSkill>() == null) return null;
        return buff.isMercenarySkill ? Reach.Mercenaries : Reach.Group;
    }

    private static bool HasDrawback(BuffSkill buff, int rank) =>
        buff.healthMaxBonus.Get(rank) < 0 || buff.healthMaxPercentBonus.Get(rank) < 0f ||
        buff.manaMaxBonus.Get(rank) < 0 || buff.manaMaxPercentBonus.Get(rank) < 0f || buff.energyMaxBonus.Get(rank) < 0 ||
        buff.damageBonus.Get(rank) < 0 || buff.damagePercentBonus.Get(rank) < 0f ||
        buff.magicDamageBonus.Get(rank) < 0 || buff.magicDamagePercentBonus.Get(rank) < 0f ||
        buff.defenseBonus.Get(rank) < 0 || buff.magicResistBonus.Get(rank) < 0 || buff.poisonResistBonus.Get(rank) < 0 ||
        buff.fireResistBonus.Get(rank) < 0 || buff.coldResistBonus.Get(rank) < 0 || buff.diseaseResistBonus.Get(rank) < 0 ||
        buff.blockChanceBonus.Get(rank) < 0f || buff.accuracyBonus.Get(rank) < 0f || buff.criticalChanceBonus.Get(rank) < 0f ||
        buff.hasteBonus.Get(rank) < 0f || buff.spellHasteBonus.Get(rank) < 0f || buff.speedBonus.Get(rank) < 0f ||
        buff.healthPercentPerSecondBonus.Get(rank) < 0f || buff.healingPerSecondBonus.Get(rank) < 0 ||
        buff.manaPercentPerSecondBonus.Get(rank) < 0f || buff.manaPerSecondBonus.Get(rank) < 0 ||
        buff.energyPercentPerSecondBonus.Get(rank) < 0f || buff.energyPerSecondBonus.Get(rank) < 0 ||
        buff.strengthBonus.Get(rank) < 0 || buff.intelligenceBonus.Get(rank) < 0 || buff.dexterityBonus.Get(rank) < 0 ||
        buff.charismaBonus.Get(rank) < 0 || buff.wisdomBonus.Get(rank) < 0 || buff.constitutionBonus.Get(rank) < 0;

    private static ItemFacts Read(ScriptableItem data)
    {
        var usable = data != null ? data.TryCast<UsableItem>() : null;
        if (usable == null) return null;

        var buff = BuffOf(usable);
        if (buff == null || buff.isCleanseSpell || buff.buffTime.baseValue <= 0f) return null;
        var target = buff.TryCast<TargetBuffSkill>();
        return new ItemFacts
        {
            BuffName = buff.nameSkill,
            DisplayName = data.LocalizedName(),
            Icon = data.image,
            CooldownCategory = usable.cooldownCategory,
            Cooldown = usable.cooldown,
            WorksInDungeons = buff.allowDungeon,
            DoubleExperience = target != null && target.isDoubleExpSpell,
            Reminds = !buff.HasAppearanceIllusion,
        };
    }

    private static BuffSkill BuffOf(UsableItem item)
    {
        var food = item.TryCast<FoodItem>();
        if (food != null) return food.buffEffect;
        var potion = item.TryCast<PotionItem>();
        if (potion != null) return potion.buffEffect;
        var relic = item.TryCast<RelicItem>();
        return relic != null ? relic.buffEffect : null;
    }
}
