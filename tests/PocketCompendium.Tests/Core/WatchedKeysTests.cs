using System.Collections.Generic;
using PocketCompendium.Core.Settings;
using Xunit;

namespace PocketCompendium.Tests.Core;

public sealed class WatchedKeysTests
{
    private readonly List<string[]> _saves = new();

    private WatchedKeys Load(params string[] saved) => new(saved, _saves.Add);

    [Fact]
    public void A_toggle_watches_and_a_second_one_stops()
    {
        var keys = Load("Ruby Ore");
        int before = keys.Version;

        keys.Toggle("Blue Herb");
        Assert.True(keys.Contains("Blue Herb"));
        keys.Toggle("Blue Herb");

        Assert.False(keys.Contains("Blue Herb"));
        Assert.True(keys.Contains("Ruby Ore"));
        Assert.Equal(before + 2, keys.Version);
        Assert.Equal(new[] { new[] { "Blue Herb", "Ruby Ore" }, new[] { "Ruby Ore" } }, _saves);
    }

    [Fact]
    public void Saved_keys_keep_their_case_and_empty_ones_are_dropped()
    {
        var keys = Load("Ruby Ore", "", null!);

        Assert.False(keys.Contains("ruby ore"));
        Assert.False(keys.Contains(""));
        Assert.Empty(_saves);
    }

    [Fact]
    public void Nothing_saved_and_no_key_change_nothing()
    {
        var keys = new WatchedKeys(null, _saves.Add);

        keys.Toggle(null);
        keys.Toggle("");

        Assert.False(keys.Contains(null));
        Assert.Equal(0, keys.Version);
        Assert.Empty(_saves);
    }
}
