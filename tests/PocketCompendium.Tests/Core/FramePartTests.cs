using System;
using System.Collections.Generic;
using PocketCompendium.Core.Features;
using Xunit;

namespace PocketCompendium.Tests.Core;

public sealed class FramePartTests
{
    private readonly List<(string Message, Exception Exception)> _log = new();

    private FramePart Part(Action update, Action? cleanUp = null) =>
        new("Panel menu", update, cleanUp!, (message, exception) => _log.Add((message, exception)));

    [Fact]
    public void A_part_that_throws_is_logged_once_and_never_runs_again()
    {
        int runs = 0;
        int stops = 0;
        var error = new InvalidOperationException("broken");
        var part = Part(() =>
        {
            if (++runs == 3) throw error;
        });
        part.StoppedAfterError += _ => stops++;

        for (int frame = 0; frame < 10; frame++) part.Update();

        Assert.Equal(3, runs);
        Assert.Equal(1, stops);
        Assert.True(part.Failed);
        Assert.Equal(new[] { ("Panel menu stopped after an error", (Exception)error) }, _log);
        Assert.False(part.TurnOnAgain());
    }

    [Fact]
    public void The_parts_after_a_broken_one_still_run_in_the_same_frame()
    {
        int later = 0;
        var parts = new[] { Part(() => throw new InvalidOperationException()), Part(() => later++) };

        for (int frame = 0; frame < 2; frame++)
            foreach (var part in parts)
                part.Update();

        Assert.Equal(2, later);
        Assert.False(parts[1].Failed);
    }

    [Fact]
    public void A_broken_part_cleans_up_before_its_stop_is_announced()
    {
        var order = new List<string>();
        var part = Part(() => throw new InvalidOperationException(), () => order.Add("clean up"));
        part.StoppedAfterError += stopped => order.Add(stopped.Title);

        part.Update();
        part.Update();

        Assert.Equal(new[] { "clean up", "Panel menu" }, order);
    }

    [Fact]
    public void A_clean_up_that_throws_too_is_logged_and_the_stop_still_announced()
    {
        bool announced = false;
        var part = Part(() => throw new InvalidOperationException(), () => throw new NotSupportedException());
        part.StoppedAfterError += _ => announced = true;

        part.Update();

        Assert.True(announced);
        Assert.Equal("Panel menu could not clean up after stopping", _log[1].Message);
        Assert.IsType<NotSupportedException>(_log[1].Exception);
    }
}
