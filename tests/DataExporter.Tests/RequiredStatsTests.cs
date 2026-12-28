using System;
using Xunit;

namespace DataExporter.Tests;

public class RequiredStatsTests
{
    private sealed class Combat
    {
        public int Damage { get; init; }
    }

    private sealed record Creature(string Name, Combat? Combat);

    [Fact]
    public void ACreatureWithoutStatsStopsTheExportAndIsNamed()
    {
        var hollow = new Creature("Hollow Knight", null);

        var error = Assert.Throws<InvalidOperationException>(() => RequiredStats.Of(hollow.Combat, hollow.Name).Damage);

        Assert.Equal("Hollow Knight has no Combat; cannot export its stats.", error.Message);
    }

    [Fact]
    public void ACreatureWhoseStatsAreZeroIsExported()
    {
        var harmless = new Creature("Butterfly", new Combat { Damage = 0 });

        Assert.Equal(0, RequiredStats.Of(harmless.Combat, harmless.Name).Damage);
    }
}
