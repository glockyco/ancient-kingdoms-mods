// Oblivious, because Pocket Compendium's game references hide the compiler's nullable attributes.
#nullable disable
using System;
using System.IO;
// The one place that may use the network. NetworkBan.props refuses it everywhere else.
#pragma warning disable RS0030
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace AncientKingdomsMods.Shared.Updates;

/// <summary>A check or download that failed, with the reason the MelonLoader log records.</summary>
internal sealed class UpdateException : Exception
{
    public UpdateException(string message, Exception inner = null) : base(message, inner) { }
}

/// <summary>The mod list after its signature verified.</summary>
internal sealed class VerifiedList
{
    public VerifiedList(byte[] bytes, string signature, ModList list)
    {
        Bytes = bytes;
        Signature = signature;
        List = list;
    }

    public byte[] Bytes { get; }
    public string Signature { get; }
    public ModList List { get; }
}

/// <summary>
/// Downloads the mod list and mod files. Each request asks for one file and sends nothing else: no
/// identifier, version or setting, and no User-Agent. It needs an answer of the player that permits it.
/// </summary>
internal sealed class UpdateClient : IDisposable
{
    // A slow download may take as long as it needs, and only one that stops sending data fails.
    private static readonly TimeSpan DefaultStallLimit = TimeSpan.FromMinutes(1);

    private readonly HttpClient _http;
    private readonly TimeSpan _stallLimit;
    private readonly string _site;
    private readonly string _publicKey;

    /// <exception cref="InvalidOperationException">The player has not answered, or said no.</exception>
    public UpdateClient(UpdateAnswer? answer, string site, string publicKey, HttpMessageHandler handler = null, TimeSpan? stallLimit = null)
    {
        if (!answer.AllowsContact()) throw new InvalidOperationException("the player has not agreed to contact the website");
        _http = handler == null ? new HttpClient() : new HttpClient(handler);
        // FetchAsync applies the stall limit instead, because this one would cover the whole download.
        _http.Timeout = Timeout.InfiniteTimeSpan;
        _stallLimit = stallLimit ?? DefaultStallLimit;
        _site = site.TrimEnd('/');
        _publicKey = publicKey;
    }

    public async Task<VerifiedList> FetchListAsync(CancellationToken cancellation = default)
    {
        byte[] bytes;
        string signature;
        try
        {
            bytes = await FetchAsync(_site + "/mods/manifest.json", cancellation).ConfigureAwait(false);
            signature = Encoding.ASCII.GetString(await FetchAsync(_site + "/mods/manifest.json.sig", cancellation).ConfigureAwait(false));
        }
        catch (Exception e) when (Failed(e, cancellation))
        {
            throw new UpdateException("the website could not be reached: " + e.Message, e);
        }
        if (!ListSignature.Verifies(bytes, signature, _publicKey))
            throw new UpdateException("the mod list's signature does not verify");
        try
        {
            return new VerifiedList(bytes, signature.Trim(), ModList.Parse(bytes));
        }
        catch (FormatException e)
        {
            throw new UpdateException(e.Message, e);
        }
    }

    /// <summary>The mod's file, after its SHA-256 matched the one the verified list names.</summary>
    public async Task<byte[]> FetchFileAsync(ListedMod mod, CancellationToken cancellation = default)
    {
        byte[] file;
        try
        {
            file = await FetchAsync(_site + mod.DownloadPath, cancellation).ConfigureAwait(false);
        }
        catch (Exception e) when (Failed(e, cancellation))
        {
            throw new UpdateException($"{mod.Version} could not be downloaded: " + e.Message, e);
        }
        if (!string.Equals(ListSignature.Sha256(file), mod.Sha256, StringComparison.OrdinalIgnoreCase))
            throw new UpdateException($"the downloaded {mod.Version} differs from the one the mod list names");
        return file;
    }

    /// <summary>The loader build's zip, after its SHA-256 matched the one the verified list names.</summary>
    public async Task<byte[]> FetchLoaderAsync(ListedLoader loader, CancellationToken cancellation = default)
    {
        byte[] file;
        try
        {
            file = await FetchAsync(loader.DownloadAddress, cancellation).ConfigureAwait(false);
        }
        catch (Exception e) when (Failed(e, cancellation))
        {
            throw new UpdateException($"MelonLoader build {loader.Build} could not be downloaded: " + e.Message, e);
        }
        if (!string.Equals(ListSignature.Sha256(file), loader.Sha256, StringComparison.OrdinalIgnoreCase))
            throw new UpdateException($"the downloaded MelonLoader build {loader.Build} differs from the one the mod list names");
        return file;
    }

    public void Dispose() => _http.Dispose();

    private async Task<byte[]> FetchAsync(string address, CancellationToken cancellation)
    {
        using var stalled = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
        stalled.CancelAfter(_stallLimit);
        try
        {
            using var response = await _http.GetAsync(address, HttpCompletionOption.ResponseHeadersRead, stalled.Token).ConfigureAwait(false);
            response.EnsureSuccessStatusCode();
            using var body = await response.Content.ReadAsStreamAsync(stalled.Token).ConfigureAwait(false);
            using var file = new MemoryStream();
            var buffer = new byte[81920];
            int read;
            while ((read = await body.ReadAsync(buffer, stalled.Token).ConfigureAwait(false)) > 0)
            {
                file.Write(buffer, 0, read);
                stalled.CancelAfter(_stallLimit);
            }
            return file.ToArray();
        }
        catch (OperationCanceledException e) when (!cancellation.IsCancellationRequested)
        {
            throw new TimeoutException($"no data arrived for {_stallLimit.TotalSeconds:0} seconds", e);
        }
    }

    // A connection that breaks during the download throws IOException. A cancelled request passes through,
    // because nobody waits for its result.
    private static bool Failed(Exception e, CancellationToken cancellation) =>
        e is HttpRequestException or TimeoutException or IOException && !cancellation.IsCancellationRequested;
}
