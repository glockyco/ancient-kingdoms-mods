// Oblivious, because Pocket Compendium's game references hide the compiler's nullable attributes.
#nullable disable
using System;
using System.Threading;

namespace AncientKingdomsMods.Shared.Updates;

/// <summary>What the updater did in this start.</summary>
internal enum UpdateOutcome
{
    UpToDate,
    Installed,
    Downloading,
    Downloaded,
    CheckFailed,
    InstallFailed,
}

/// <summary>The updater's last report in this game process.</summary>
internal sealed class UpdateReport
{
    public UpdateReport(UpdateOutcome outcome, byte[] list, string signature, string version, string reason)
    {
        Outcome = outcome;
        List = list;
        Signature = signature;
        Version = version;
        Reason = reason;
    }

    public UpdateOutcome Outcome { get; }

    /// <summary>The verified mod list's bytes, when the check got that far.</summary>
    public byte[] List { get; }
    public string Signature { get; }

    /// <summary>The version the outcome is about: the one installed, downloading or failed.</summary>
    public string Version { get; }
    public string Reason { get; }
}

/// <summary>
/// Passes the updater's report to Pocket Compendium in the same game process. The two are separate
/// assemblies that each compile this file, so the report travels as framework types only. In the other
/// direction, Pocket Compendium stops the updater's check when the player changes the answer it runs for.
/// </summary>
internal static class UpdateHandoff
{
    private const string Key = "AncientKingdomsMods.Updates.Report";
    private const string WorkKey = "AncientKingdomsMods.Updates.Work";

    public static void Publish(UpdateOutcome outcome, VerifiedList list = null, string version = null, string reason = null) =>
        AppDomain.CurrentDomain.SetData(Key, new object[] { outcome.ToString(), list?.Bytes, list?.Signature, version, reason });

    /// <summary>Called by the updater before it checks, so <see cref="StopWork"/> can stop that check.</summary>
    public static void ShareWork(CancellationTokenSource work) => AppDomain.CurrentDomain.SetData(WorkKey, work);

    /// <summary>Stops the updater's check, if one runs, because the answer it runs for changed.</summary>
    public static void StopWork() => (AppDomain.CurrentDomain.GetData(WorkKey) as CancellationTokenSource)?.Cancel();

    /// <summary>The published report's own object, another one for each report. Null without a report.</summary>
    public static object Published => AppDomain.CurrentDomain.GetData(Key);

    /// <summary>
    /// The updater's report, or null when no updater ran in this process. A stopped check has no
    /// download, whatever it reported before or while it stopped.
    /// </summary>
    public static UpdateReport Read()
    {
        if (AppDomain.CurrentDomain.GetData(Key) is not object[] { Length: 5 } data) return null;
        if (data[0] is not string name || !Enum.TryParse(name, out UpdateOutcome outcome)) return null;
        if (outcome is UpdateOutcome.Downloading or UpdateOutcome.Downloaded
            && AppDomain.CurrentDomain.GetData(WorkKey) is CancellationTokenSource { IsCancellationRequested: true }) return null;
        return new UpdateReport(outcome, data[1] as byte[], data[2] as string, data[3] as string, data[4] as string);
    }
}
