namespace PocketCompendium.Features.SkillbarBuffs.Model;

public enum FrameKind
{
    None,

    /// <summary>A ring that drains: the effect is active.</summary>
    Active,

    /// <summary>Glowing: the player lacks the buff, or with a time, it ends soon.</summary>
    Missing,

    /// <summary>Glowing in another colour: only others lack the buff.</summary>
    OthersMissing,
}

/// <summary>What a button or a row icon shows.</summary>
/// <param name="Share">How much of a draining frame is left.</param>
/// <param name="Count">How many others lack the buff, 0 to show no number.</param>
public readonly record struct ButtonLook(FrameKind Frame, float Share, string Time, int Count)
{
    public static readonly ButtonLook Nothing = new(FrameKind.None, 0f, string.Empty, 0);

    /// <summary>
    /// Combines the time left with a reminder. The reminder decides the frame, and a full one, because
    /// a frame that drains is almost gone when a buff is about to end.
    /// </summary>
    public static ButtonLook Of(Effect? active, Reminder reminder, double now, bool showTime)
    {
        string time = showTime && active is { Endless: false } running ? TimeText.Short(running.Remaining(now)) : string.Empty;
        if (reminder.You)
            return new ButtonLook(FrameKind.Missing, 1f, reminder.EndsIn is { } endsIn ? TimeText.Short(endsIn) : string.Empty, reminder.Others);
        if (reminder.Others > 0)
            return new ButtonLook(FrameKind.OthersMissing, 1f, time, reminder.Others);
        return showTime && active is { } effect ? new ButtonLook(FrameKind.Active, effect.Share(now), time, 0) : Nothing;
    }
}
