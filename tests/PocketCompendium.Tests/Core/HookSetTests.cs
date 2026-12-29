using System;
using System.Collections.Generic;
using PocketCompendium.Core;
using Xunit;

namespace PocketCompendium.Tests.Core;

public sealed class HookSetTests
{
    private readonly HashSet<Type> _broken = new();
    private readonly List<Type> _patched = new();
    private readonly List<string> _log = new();
    private readonly HookSet _hooks;

    public HookSetTests() => _hooks = new HookSet(Patch, (message, _) => _log.Add(message));

    private void Patch(Type hook)
    {
        if (_broken.Contains(hook)) throw new MissingMethodException("Combat", "DealDamageAt");
        _patched.Add(hook);
    }

    private sealed class FirstHook { }

    private sealed class SecondHook { }

    [Fact]
    public void A_hook_is_applied_once_however_often_its_owner_starts()
    {
        _hooks.Apply(typeof(FirstHook));
        _hooks.Apply(typeof(FirstHook));

        Assert.True(_hooks.TryApply(typeof(FirstHook), "anything"));
        Assert.Equal(new[] { typeof(FirstHook) }, _patched);
    }

    [Fact]
    public void A_required_hook_that_fails_reaches_its_owner()
    {
        _broken.Add(typeof(FirstHook));

        Assert.Throws<MissingMethodException>(() => _hooks.Apply(typeof(FirstHook)));

        Assert.Equal(new[] { typeof(FirstHook) }, _hooks.Lost);
        Assert.Empty(_log);
    }

    [Fact]
    public void An_optional_hook_that_fails_is_logged_once_and_the_next_one_still_applies()
    {
        _broken.Add(typeof(FirstHook));

        for (int start = 0; start < 2; start++)
        {
            Assert.False(_hooks.TryApply(typeof(FirstHook), "kill notices"));
            Assert.True(_hooks.TryApply(typeof(SecondHook), "dungeon renewals"));
        }

        Assert.Contains("kill notices", Assert.Single(_log));
        Assert.Equal(new[] { typeof(FirstHook) }, _hooks.Lost);
        Assert.Equal(new[] { typeof(SecondHook) }, _hooks.Applied);
    }

    [Fact]
    public void A_hook_that_works_on_a_later_start_no_longer_counts_as_lost()
    {
        _broken.Add(typeof(FirstHook));
        _hooks.TryApply(typeof(FirstHook), "kill notices");
        _broken.Clear();

        Assert.True(_hooks.TryApply(typeof(FirstHook), "kill notices"));
        Assert.Empty(_hooks.Lost);
        Assert.Equal(new[] { typeof(FirstHook) }, _hooks.Applied);
    }
}
