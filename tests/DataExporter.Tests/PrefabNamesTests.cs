using DataExporter;
using Xunit;

namespace DataExporter.Tests;

public class PrefabNamesTests
{
    private const uint Erasis = 1;
    private const uint Projection = 2;
    private const uint NotLoaded = 3;

    [Theory]
    [InlineData("Astral Projection", Erasis, "Astral Projection Erasis")]
    [InlineData("Astral Projection", Projection, "Astral Projection")]
    [InlineData("Guard Bjorn", Projection, "Guard Bjorn")]
    [InlineData("Astral Projection", NotLoaded, "Astral Projection")]
    public void OnlyAnotherPrefabsNameGivesWayToTheOwnPrefab(string objectName, uint assetId, string expected)
    {
        var prefabs = new PrefabNames();
        prefabs.Add(Erasis, "Astral Projection Erasis");
        prefabs.Add(Projection, "Astral Projection");

        Assert.Equal(expected, prefabs.NameOf(objectName, assetId));
    }
}
