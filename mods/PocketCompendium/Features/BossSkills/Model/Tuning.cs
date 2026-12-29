namespace PocketCompendium.Features.BossSkills.Model;

public static class Tuning
{
    // Gate timing in seconds. These are the game's own values, not estimates.

    // Source: server-scripts/Monster.cs:EventStartUsingSpecialSkill. The game withholds specials this
    // long after startCombatTime.
    public const double SpecialWarmupSeconds = 5.0;

    // Source: server-scripts/Monster.cs:TryStartBossEliteBackReposition. A boss that moves behind its
    // target uses only basic attacks for the 2.5 seconds of the move and the 10 seconds after it.
    public const double BasicOnlySeconds = 12.5;

    // How long after the last hit the skill panel still counts a fight as running. The mod's own choice.
    public const double CombatGraceSeconds = 3.0;

    // Source: server-scripts/Monster.cs:StartRefractoryPeriod. The game holds a monster this long after
    // a basic attack, so a basic attack cycle is its cast plus its cooldown plus this.
    public const double RefractorySeconds = 0.5;

    // Source: server-scripts/MonsterSkills.cs:NextSkill. When it selects a skill, the next special comes
    // Random.Range(6, 12) seconds after the end of the cast. When it finds none, it looks again after
    // Random.Range(2, 4) seconds, so a new deadline at most four seconds ahead came from that branch. A
    // client of a remote server never receives the deadline, so it derives a window from the first bounds.
    public const double SpecialGateMinSeconds = 6.0;
    public const double SpecialGateMaxSeconds = 12.0;
    public const double SpecialRetryMaxSeconds = 4.0;

    // Discovery loop.
    public const float ScanIntervalSeconds = 0.2f;
    public const float DiscoveryRadius = 50f;
    public const int OverlapBufferSize = 64;

    // Panel. The default places its top-left corner right of and above the screen centre.
    public const float PanelWidth = 300f;
    public const float PanelDefaultX = 200f;
    public const float PanelDefaultY = 150f;
    public const float GroupSpacing = 8f;

    // Group / row layout (px).
    public const float HeaderHeight = 46f;
    public const float GateHeight = 60f;
    public const float RowHeight = 42f;
    public const float RowHeightCompact = 24f;
    public const float IconSize = 28f;
    public const float IconSizeCompact = 22f;
    public const float HeaderPortraitSize = 30f;
    public const float HeaderPortraitSizeCompact = 24f;
    public const float IconBorder = 2f;
    public const float ControlIconSize = 18f;
    public const float ControlGap = 4f;
    public const float RowBarHeight = 7f;
    public const float RowStateWidth = 44f;
    public const float RowCastWidth = 60f;
    public const float GateTrackHeight = 12f;
    // Fits "OUT OF FIGHT", the widest status, at the small text size.
    public const float GateStatusWidth = 88f;
    public const float GateReadoutWidth = 96f;
    public const float StripeHeight = 2f;
    public const float LineWidth = 1f;
    public const float Pad = 6f;
    public const float NameSize = 14f;
    public const float RowNameSize = 13f;
    public const float SmallSize = 11f;
    public const float StateSize = 12f;
}
