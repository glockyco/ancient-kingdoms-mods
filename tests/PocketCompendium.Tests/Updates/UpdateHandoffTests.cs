using System;
using System.Text;
using System.Threading;
using AncientKingdomsMods.Shared.Updates;
using Xunit;

namespace PocketCompendium.Tests.Updates;

public sealed class UpdateHandoffTests : IDisposable
{
    // The process keeps what the updater shares.
    public void Dispose() => UpdateHandoff.ShareWork(null!);

    [Fact]
    public void The_mod_reads_the_report_the_updater_published_in_the_same_process()
    {
        byte[] list = Encoding.UTF8.GetBytes("{}");
        UpdateHandoff.Publish(UpdateOutcome.InstallFailed, new VerifiedList(list, "signature", null!), "1.0.3", "denied");

        var report = UpdateHandoff.Read();

        Assert.NotNull(report);
        Assert.Equal(UpdateOutcome.InstallFailed, report.Outcome);
        Assert.Same(list, report.List);
        Assert.Equal("signature", report.Signature);
        Assert.Equal("1.0.3", report.Version);
        Assert.Equal("denied", report.Reason);

        // A later report replaces the earlier one, as a download that outlasted the wait reports again.
        UpdateHandoff.Publish(UpdateOutcome.Downloaded, version: "1.0.3");
        Assert.Equal(UpdateOutcome.Downloaded, UpdateHandoff.Read()!.Outcome);
        Assert.Null(UpdateHandoff.Read()!.List);
    }

    [Theory]
    [InlineData("Downloading")]
    [InlineData("Downloaded")]
    public void A_check_stopped_by_a_changed_answer_offers_no_download(string outcome)
    {
        using var work = new CancellationTokenSource();
        UpdateHandoff.ShareWork(work);
        UpdateHandoff.Publish(Enum.Parse<UpdateOutcome>(outcome), version: "1.0.3");
        Assert.NotNull(UpdateHandoff.Read());

        UpdateHandoff.StopWork();

        Assert.True(work.IsCancellationRequested);
        Assert.Null(UpdateHandoff.Read());

        // The check may finish just as it is stopped.
        UpdateHandoff.Publish(UpdateOutcome.Downloaded, version: "1.0.3");
        Assert.Null(UpdateHandoff.Read());
    }
}
