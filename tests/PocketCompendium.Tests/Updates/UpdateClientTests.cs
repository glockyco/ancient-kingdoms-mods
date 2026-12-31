using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using AncientKingdomsMods.Shared.Updates;
using Xunit;

namespace PocketCompendium.Tests.Updates;

public sealed class UpdateClientTests
{
    private sealed class FakeSite : HttpMessageHandler
    {
        public readonly Dictionary<string, byte[]> Files = new();
        public readonly List<HttpRequestMessage> Requests = new();

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Requests.Add(request);
            var response = Files.TryGetValue(request.RequestUri!.AbsolutePath, out var body)
                ? new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent(body) }
                : new HttpResponseMessage(HttpStatusCode.NotFound);
            return Task.FromResult(response);
        }
    }

    private static (FakeSite Site, UpdateTestData.Key Key) Site(byte[]? dll = null, bool sign = true)
    {
        var site = new FakeSite();
        var key = new UpdateTestData.Key();
        byte[] list = UpdateTestData.ListBytes();
        site.Files["/mods/manifest.json"] = list;
        if (sign) site.Files["/mods/manifest.json.sig"] = Encoding.ASCII.GetBytes(key.Sign(list));
        site.Files["/mods/PocketCompendium.dll"] = dll ?? UpdateTestData.DllV103;
        return (site, key);
    }

    [Fact]
    public async Task A_signed_list_and_its_file_download()
    {
        var (site, key) = Site();
        using var client = new UpdateClient(UpdateAnswer.Install, "https://example.test", key.Public, site);

        var list = await client.FetchListAsync(TestContext.Current.CancellationToken);
        var mod = list.List.Find(ModList.PocketCompendiumId)!;
        byte[] file = await client.FetchFileAsync(mod, TestContext.Current.CancellationToken);

        Assert.Equal(UpdateTestData.DllV103, file);
    }

    [Fact]
    public async Task A_list_signed_with_another_key_is_refused()
    {
        var (site, _) = Site();
        using var otherKey = new UpdateTestData.Key();
        using var client = new UpdateClient(UpdateAnswer.Install, "https://example.test", otherKey.Public, site);

        var error = await Assert.ThrowsAsync<UpdateException>(() => client.FetchListAsync(TestContext.Current.CancellationToken));
        Assert.Contains("signature", error.Message);
    }

    [Fact]
    public async Task A_list_without_a_signature_is_refused()
    {
        var (site, key) = Site(sign: false);
        using var client = new UpdateClient(UpdateAnswer.Install, "https://example.test", key.Public, site);

        await Assert.ThrowsAsync<UpdateException>(() => client.FetchListAsync(TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task A_file_that_differs_from_the_list_is_refused()
    {
        var (site, key) = Site(dll: Encoding.ASCII.GetBytes("a different DLL"));
        using var client = new UpdateClient(UpdateAnswer.Install, "https://example.test", key.Public, site);
        var list = await client.FetchListAsync(TestContext.Current.CancellationToken);

        var error = await Assert.ThrowsAsync<UpdateException>(() =>
            client.FetchFileAsync(list.List.Find(ModList.PocketCompendiumId)!, TestContext.Current.CancellationToken));
        // With an inner exception, Pocket Compendium would offer the same file again.
        Assert.Null(error.InnerException);
    }

    [Fact]
    public async Task A_file_that_does_not_arrive_keeps_the_connection_error_so_the_offer_stays()
    {
        var (site, key) = Site();
        using var client = new UpdateClient(UpdateAnswer.Install, "https://example.test", key.Public, site);
        var list = await client.FetchListAsync(TestContext.Current.CancellationToken);
        site.Files.Remove("/mods/PocketCompendium.dll");

        var error = await Assert.ThrowsAsync<UpdateException>(() =>
            client.FetchFileAsync(list.List.Find(ModList.PocketCompendiumId)!, TestContext.Current.CancellationToken));
        Assert.NotNull(error.InnerException);
    }

    [Fact]
    public async Task A_loader_build_downloads_from_its_own_address_and_must_match_the_list()
    {
        var (site, key) = Site();
        byte[] zip = Encoding.ASCII.GetBytes("pretend loader zip");
        site.Files["/owner/repo/releases/download/tag/loader.zip"] = zip;
        using var client = new UpdateClient(UpdateAnswer.Install, "https://example.test", key.Public, site);
        var listed = new ListedLoader(2, "https://github.test/owner/repo/releases/download/tag/loader.zip", zip.Length, UpdateTestData.Sha256(zip), new[] { 112 }, new[] { "6000.7" });

        Assert.Equal(zip, await client.FetchLoaderAsync(listed, TestContext.Current.CancellationToken));
        Assert.Equal("github.test", site.Requests[^1].RequestUri!.Host);

        var other = new ListedLoader(2, listed.DownloadAddress, zip.Length, UpdateTestData.Sha256(new byte[] { 1 }), listed.Metadata, listed.Unity);
        await Assert.ThrowsAsync<UpdateException>(() => client.FetchLoaderAsync(other, TestContext.Current.CancellationToken));
    }

    // Sends one byte per read, each after a pause, and with stalls it stops after the first.
    private sealed class SlowBody : Stream
    {
        private readonly byte[] _bytes;
        private readonly TimeSpan _pause;
        private readonly Exception? _afterFirst;
        private readonly bool _stalls;
        private int _sent;

        public SlowBody(byte[] bytes, TimeSpan pause, bool stalls = false, Exception? afterFirst = null)
        {
            _bytes = bytes;
            _pause = pause;
            _stalls = stalls;
            _afterFirst = afterFirst;
        }

        public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default)
        {
            if (_sent == _bytes.Length) return 0;
            if (_sent == 1 && _afterFirst != null) throw _afterFirst;
            await Task.Delay(_sent == 1 && _stalls ? Timeout.InfiniteTimeSpan : _pause, cancellationToken);
            buffer.Span[0] = _bytes[_sent++];
            return 1;
        }

        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override void Flush() { }
        public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }

    private sealed class SlowSite : HttpMessageHandler
    {
        private readonly Stream _body;
        public SlowSite(Stream body) => _body = body;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StreamContent(_body) });
    }

    private static readonly byte[] SlowZip = Encoding.ASCII.GetBytes("a slow loader zip");

    private static Task<byte[]> FetchSlowly(Stream body, TimeSpan stallLimit)
    {
        var client = new UpdateClient(UpdateAnswer.Install, "https://example.test", "", new SlowSite(body), stallLimit);
        var listed = new ListedLoader(2, "https://github.test/loader.zip", SlowZip.Length, UpdateTestData.Sha256(SlowZip), new[] { 112 }, new[] { "6000.7" });
        return client.FetchLoaderAsync(listed, TestContext.Current.CancellationToken);
    }

    [Fact]
    public async Task A_slow_download_may_take_longer_than_the_stall_limit()
    {
        // 17 pauses of 100 ms add up to more than the limit of 1 second.
        Assert.Equal(SlowZip, await FetchSlowly(new SlowBody(SlowZip, TimeSpan.FromMilliseconds(100)), TimeSpan.FromSeconds(1)));
    }

    [Fact]
    public async Task A_download_that_stops_sending_data_fails()
    {
        var error = await Assert.ThrowsAsync<UpdateException>(() =>
            FetchSlowly(new SlowBody(SlowZip, TimeSpan.Zero, stalls: true), TimeSpan.FromMilliseconds(200)));
        Assert.Contains("no data arrived", error.Message);
    }

    [Fact]
    public async Task A_connection_that_breaks_during_a_download_is_a_failed_download()
    {
        // An IOException would read as a file that couldn't be kept.
        await Assert.ThrowsAsync<UpdateException>(() =>
            FetchSlowly(new SlowBody(SlowZip, TimeSpan.Zero, afterFirst: new IOException("reset")), TimeSpan.FromSeconds(5)));
    }

    [Fact]
    public async Task Requests_ask_for_their_file_and_send_nothing_about_the_player()
    {
        var (site, key) = Site();
        using var client = new UpdateClient(UpdateAnswer.Install, "https://example.test", key.Public, site);

        var list = await client.FetchListAsync(TestContext.Current.CancellationToken);
        await client.FetchFileAsync(list.List.Find(ModList.PocketCompendiumId)!, TestContext.Current.CancellationToken);

        Assert.Equal(
            new[] { "/mods/manifest.json", "/mods/manifest.json.sig", "/mods/PocketCompendium.dll" },
            site.Requests.ConvertAll(request => request.RequestUri!.PathAndQuery));
        Assert.All(site.Requests, request =>
        {
            Assert.Equal(HttpMethod.Get, request.Method);
            Assert.Empty(request.Headers);
        });
    }
}
