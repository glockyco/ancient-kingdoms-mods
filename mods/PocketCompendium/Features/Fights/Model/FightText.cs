using System;
using System.Globalization;

namespace PocketCompendium.Features.Fights.Model;

/// <summary>Numbers and times as the Fights window writes them.</summary>
public static class FightText
{
    /// <summary>The game's separator between thousands. Set once the game is up.</summary>
    public static string Separator { get; set; } = ",";

    public static string Number(double value) =>
        Math.Round(value, MidpointRounding.AwayFromZero).ToString("N0", CultureInfo.InvariantCulture).Replace(",", Separator);

    public static string Percent(double portion) => Math.Round(portion * 100.0, MidpointRounding.AwayFromZero).ToString("0", CultureInfo.InvariantCulture) + "%";

    /// <summary>A length as minutes and seconds, such as 4:05, or hours where it has any.</summary>
    public static string Clock(double seconds)
    {
        int whole = (int)Math.Round(seconds, MidpointRounding.AwayFromZero);
        return whole >= 3600
            ? $"{whole / 3600}:{whole / 60 % 60:00}:{whole % 60:00}"
            : $"{whole / 60}:{whole % 60:00}";
    }

    /// <summary>What the numbers above leave out, one line each, or null when nothing is missing.</summary>
    /// <param name="guest">Whether someone else hosts the world.</param>
    /// <param name="complete">Whether everything the window reads from the game still works.</param>
    public static string Footer(bool guest, bool complete)
    {
        const string names = "Skill names only show in your own world.";
        const string missing = "Some damage or healing may be missing since the last game update.";
        if (complete) return guest ? names : null;
        return guest ? names + "\n" + missing : missing;
    }

    public static string Seconds(double seconds) => seconds.ToString("0.0", CultureInfo.InvariantCulture) + " s";

    /// <summary>How long ago a fight started, such as "5 minutes ago".</summary>
    public static string Ago(double seconds)
    {
        int minutes = (int)(seconds / 60.0);
        if (minutes < 1) return "less than a minute ago";
        if (minutes < 60) return minutes == 1 ? "1 minute ago" : minutes + " minutes ago";
        int hours = minutes / 60;
        return hours == 1 ? "1 hour ago" : hours + " hours ago";
    }
}
