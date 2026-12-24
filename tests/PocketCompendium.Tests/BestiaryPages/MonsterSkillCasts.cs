using System;
using System.Collections.Generic;
using System.IO;
using PocketCompendium.Features.BestiaryPages.Skills;
using PocketCompendium.Features.BestiaryPages.Model;
using Newtonsoft.Json;

namespace PocketCompendium.Tests.BestiaryPages;

/// <summary>One exported monster skill, resolved at the monster's runtime rank.</summary>
internal sealed class MonsterSkillCast
{
    public string skill_id { get; set; } = "";
    public string monster_id { get; set; } = "";
    public MonsterDamageContext monster { get; set; } = new();
    public SkillDeliveryInput delivery { get; set; } = new();
    public SkillEffectInput input { get; set; } = new();
}

/// <summary>
/// Every exported monster skill from <c>Fixtures/monster-skill-casts.json</c>, which
/// <c>pnpm --filter website gen:monster-skill-casts</c> generates.
/// </summary>
internal static class MonsterSkillCasts
{
    // A field the skill input lacks fails the load, so the generator and SkillEffectInput stay in step.
    private static readonly JsonSerializerSettings Settings = new()
    {
        Converters = { new LinearValueConverter() },
        MissingMemberHandling = MissingMemberHandling.Error,
    };

    internal static List<MonsterSkillCast> Load()
    {
        using var stream = typeof(MonsterSkillCasts).Assembly.GetManifestResourceStream("monster-skill-casts.json")
            ?? throw new InvalidOperationException(
                "monster-skill-casts.json not embedded; run `pnpm --filter website gen:monster-skill-casts`.");
        using var reader = new StreamReader(stream);
        var casts = JsonConvert.DeserializeObject<List<MonsterSkillCast>>(reader.ReadToEnd(), Settings)
            ?? throw new InvalidOperationException("monster-skill-casts.json deserialized to null");
        foreach (var cast in casts)
            cast.input.monster = cast.monster;
        return casts;
    }
}
