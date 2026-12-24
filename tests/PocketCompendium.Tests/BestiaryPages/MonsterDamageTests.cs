using System.Collections.Generic;
using PocketCompendium.Features.BestiaryPages.Model;
using PocketCompendium.Features.BestiaryPages.Skills;
using Xunit;

namespace PocketCompendium.Tests.BestiaryPages;

public class MonsterDamageTests
{
    private static SkillEffectInput Skill(string type, string term, double damage, double percent) => new()
    {
        skill_type = type,
        damage = new LinearValue(damage, 0),
        damage_percent = new LinearValue(percent, 0),
        monster_damage_terms = new List<string> { term },
        monster = new MonsterDamageContext { damage = 1620, magicDamage = 3150 },
    };

    [Theory]
    [InlineData(101, 0.5, 860)]
    [InlineData(55, 0.01, 17)]
    public void PercentageDamageScalesTheSumWithUnityFloatRounding(double damage, double percent, double expected)
    {
        Assert.Equal(expected, MonsterDamage.Amount(Skill("target_damage", "attack_power", damage, percent)));
    }

    [Fact]
    public void FrontalProjectilesIgnoreTheDamagePercentage()
    {
        Assert.Equal(3250, MonsterDamage.Amount(Skill("frontal_projectiles", "spell_power", 100, 0.5)));
    }

    [Fact]
    public void ZeroDamageControlDoesNotAddTheMonstersStats()
    {
        Assert.Null(MonsterDamage.Amount(Skill("area_damage", "spell_power", 0, 0)));
    }
}
