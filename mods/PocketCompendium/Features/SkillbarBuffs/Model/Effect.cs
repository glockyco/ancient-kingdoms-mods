using System;

namespace PocketCompendium.Features.SkillbarBuffs.Model;

/// <summary>One buff or debuff on someone. Times are in seconds on the server clock.</summary>
/// <param name="Slot">Effects with the same slot replace each other. Empty for none.</param>
/// <param name="Duration">The full duration it was applied with, bonuses included.</param>
/// <param name="Endless">It stays until something removes it, so it shows no time.</param>
public readonly record struct Effect(string Name, string Slot, double EndsAt, float Duration, bool Endless = false)
{
    // A reminder starts when this share of the duration is left, but not before this many seconds.
    private const float WarnShare = 0.1f;
    private const float WarnSeconds = 30f;

    public float Remaining(double now) => (float)Math.Max(0.0, EndsAt - now);

    public bool Active(double now) => Endless || EndsAt > now;

    /// <summary>The share of the duration left, for a frame that drains.</summary>
    public float Share(double now) => Endless || Duration <= 0f ? 1f : Math.Clamp(Remaining(now) / Duration, 0f, 1f);

    /// <summary>Recasting restarts the full duration, so a buff counts as ending only near its end.</summary>
    public bool EndsSoon(double now) => !Endless && Remaining(now) <= Math.Min(WarnSeconds, Duration * WarnShare);

    /// <summary>Whether it is the effect <paramref name="name"/> or holds the slot that one would take.</summary>
    public bool Fills(string name, string slot) =>
        Name == name || (!string.IsNullOrEmpty(slot) && Slot == slot);
}

public static class TimeText
{
    /// <summary>
    /// The time left as the game's buff bar rounds it, without the unit for seconds, so a button and
    /// the bar never disagree.
    /// Source: server-scripts/UIUtils.cs:FormatBuffTimeRemaining.
    /// </summary>
    public static string Short(float seconds)
    {
        if (seconds >= 129600f) return (int)Math.Ceiling(seconds / 86400f) + "d";
        if (seconds >= 5400f) return (int)Math.Ceiling(seconds / 3600f) + "h";
        if (seconds >= 90f) return (int)Math.Ceiling(seconds / 60f) + "m";
        return ((int)Math.Floor(Math.Max(0f, seconds))).ToString();
    }
}
