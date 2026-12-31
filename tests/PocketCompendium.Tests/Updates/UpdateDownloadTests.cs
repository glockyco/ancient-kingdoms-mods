using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using AncientKingdomsMods.Shared.Updates;
using Xunit;

namespace PocketCompendium.Tests.Updates;

public sealed class UpdateDownloadTests : IDisposable
{
    // A slow website: the file arrives once the test releases it.
    private sealed class SlowSite : HttpMessageHandler
    {
        public readonly TaskCompletionSource Asked = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public readonly TaskCompletionSource Released = new(TaskCreationOptions.RunContinuationsAsynchronously);

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Asked.TrySetResult();
            await Released.Task.WaitAsync(cancellationToken);
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent(UpdateTestData.DllV103) };
        }
    }

    private static readonly ListedMod Listed = ModList.Parse(UpdateTestData.ListBytes()).Find(ModList.PocketCompendiumId)!;

    private readonly string _root = Path.Combine(Path.GetTempPath(), "pc-download-" + Guid.NewGuid().ToString("N"));
    private readonly SlowSite _site = new();
    private readonly CancellationTokenSource _work = new();
    private readonly UpdateFiles _files;
    private readonly UpdateClient _client;

    public UpdateDownloadTests()
    {
        _files = new UpdateFiles(Path.Combine(_root, "UserData"), Path.Combine(_root, "Mods"), Path.Combine(_root, "Plugins"), Path.Combine(_root, "MelonLoader"));
        _client = new UpdateClient(UpdateAnswer.Install, "https://example.test", "", _site);
    }

    public void Dispose()
    {
        _client.Dispose();
        _work.Dispose();
        if (Directory.Exists(_root)) Directory.Delete(_root, recursive: true);
    }

    [Fact]
    public async Task A_finished_download_waits_for_the_next_start()
    {
        var download = Staging.DownloadAsync(_client, Listed, _files, _work.Token);
        await _site.Asked.Task;
        _site.Released.SetResult();
        await download;

        Assert.True(Staging.HasStaged(_files));
    }

    [Fact]
    public async Task An_answer_that_changes_during_a_download_stops_it_and_nothing_waits()
    {
        var download = Staging.DownloadAsync(_client, Listed, _files, _work.Token);
        await _site.Asked.Task;
        _work.Cancel();

        // Not an UpdateException, which would count as a failed check.
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => download);
        Assert.False(Staging.HasStaged(_files));
    }
}
