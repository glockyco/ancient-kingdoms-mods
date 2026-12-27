using System.Linq;
using PocketCompendium.Core.Ui;
using Xunit;

namespace PocketCompendium.Tests.Core;

public sealed class PanelGroupsTests
{
    private readonly PanelGroups _groups = new();

    [Fact]
    public void A_panel_dropped_on_another_becomes_its_last_tab_and_comes_to_the_front()
    {
        _groups.Combine("Gathering", "Bosses", 256);
        _groups.Combine("Fights", "Bosses", 256);

        var group = Assert.Single(_groups.All);
        Assert.Equal(new[] { "Bosses", "Gathering", "Fights" }, group.Members);
        Assert.Equal("Fights", group.Front);
    }

    [Fact]
    public void A_dropped_group_brings_all_its_tabs()
    {
        _groups.Combine("Gathering", "Bosses", 256);
        _groups.Combine("Fights", "Professions", 256);

        _groups.Combine("Fights", "Gathering", 256);

        var group = Assert.Single(_groups.All);
        Assert.Equal(new[] { "Bosses", "Gathering", "Professions", "Fights" }, group.Members);
        Assert.Equal("Fights", group.Front);
    }

    [Fact]
    public void Dropping_a_panel_on_itself_or_its_own_group_changes_nothing()
    {
        _groups.Combine("Bosses", "Bosses", 256);
        Assert.Empty(_groups.All);

        _groups.Combine("Gathering", "Bosses", 256);
        _groups.Combine("Bosses", "Gathering", 256);

        Assert.Equal(new[] { "Bosses", "Gathering" }, Assert.Single(_groups.All).Members);
        Assert.Equal("Gathering", _groups.All[0].Front);
    }

    [Fact]
    public void Separating_the_front_tab_shows_the_one_before_it()
    {
        _groups.Combine("Gathering", "Bosses", 256);
        _groups.Combine("Fights", "Bosses", 256);

        _groups.Separate("Fights");

        Assert.Null(_groups.Of("Fights"));
        Assert.Equal("Gathering", _groups.Of("Bosses")!.Front);
    }

    [Fact]
    public void Separating_another_tab_keeps_the_front_one()
    {
        _groups.Combine("Gathering", "Bosses", 256);
        _groups.Combine("Fights", "Bosses", 256);

        _groups.Separate("Bosses");

        Assert.Equal("Fights", _groups.Of("Gathering")!.Front);
    }

    [Theory]
    [InlineData("Bosses", "Fights", "Gathering,Fights,Bosses")]
    [InlineData("Fights", "Bosses", "Fights,Bosses,Gathering")]
    [InlineData("Gathering", "Gathering", "Bosses,Gathering,Fights")]
    [InlineData("Gathering", "Professions", "Bosses,Gathering,Fights")]
    public void A_moved_tab_takes_the_other_ones_place(string moved, string place, string expected)
    {
        _groups.Combine("Gathering", "Bosses", 256);
        _groups.Combine("Fights", "Bosses", 256);

        _groups.MoveTo(moved, place);

        Assert.Equal(expected, string.Join(",", _groups.All[0].Members));
        Assert.Equal("Fights", _groups.All[0].Front);
    }

    [Fact]
    public void The_last_panel_of_a_group_stands_alone()
    {
        _groups.Combine("Gathering", "Bosses", 256);

        _groups.Separate("Gathering");

        Assert.Empty(_groups.All);
        Assert.Null(_groups.Of("Bosses"));
    }

    [Fact]
    public void A_closed_front_panel_gives_way_and_returns_when_opened_again()
    {
        _groups.Combine("Gathering", "Bosses", 256);
        var group = _groups.All[0];

        Assert.Equal("Bosses", group.Shown(id => id != "Gathering"));
        Assert.Equal("Gathering", group.Shown(_ => true));
        Assert.Null(group.Shown(_ => false));
    }

    [Fact]
    public void Groups_survive_saving()
    {
        _groups.Combine("Gathering", "Bosses", 256);
        _groups.Combine("Fights", "Professions", 256);
        _groups.BringForward("Bosses");
        _groups.All[0].Width = 306;

        var loaded = new PanelGroups();
        loaded.Load(_groups.Save());

        Assert.Equal(new[] { "Bosses", "Gathering" }, loaded.Of("Bosses")!.Members);
        Assert.Equal("Bosses", loaded.Of("Bosses")!.Front);
        Assert.Equal(306, loaded.Of("Bosses")!.Width);
        Assert.Equal("Fights", loaded.Of("Professions")!.Front);
        Assert.Equal(256, loaded.Of("Professions")!.Width);
    }

    [Fact]
    public void Broken_saves_leave_each_panel_in_one_group_at_most()
    {
        _groups.Load(new[] { "", null!, "Bosses", "*", "Bosses,Bosses", "Bosses, Gathering=wide", "Gathering,Fights,Professions=1=2" });

        Assert.Equal(new[] { "Bosses,Gathering", "Fights,Professions" }, _groups.All.Select(group => string.Join(",", group.Members)));
        Assert.Equal("Bosses", _groups.All[0].Front);

        _groups.Load(null!);
        Assert.Empty(_groups.All);
    }
}
