using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace BuildTool.UnityDependencies;

public enum UnityDependenciesPreflightStatus
{
    Unknown,
    ReleaseAvailable,
    ReleaseMissing,
    CheckInconclusive,
}

public sealed record UnityDependenciesPreflightResult(
    UnityDependenciesPreflightStatus Status,
    string? UnityVersion = null,
    string? ReleaseUrl = null,
    string? Detail = null);

public sealed class UnityDependenciesPreflight
{
    private const string ReleaseUrlTemplate =
        "https://github.com/LavaGang/MelonLoader.UnityDependencies/releases/download/{0}/Managed.zip";
    private static readonly TimeSpan RequestTimeout = TimeSpan.FromSeconds(10);
    private static readonly Regex UnityVersionLine = new(
        @"^\s*UnityVersion\s*=\s*""(?<version>[^""]+)""\s*$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);
    // A serialized file header carries the full editor version, such as 6000.7.0f1. MelonLoader names
    // the dependency release without the release-type suffix.
    private static readonly Regex SerializedUnityVersion = new(
        @"(?<version>\d{4,}\.\d+\.\d+)[abfpx]\d+\0",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);
    private readonly HttpClient _httpClient;

    public UnityDependenciesPreflight(HttpClient? httpClient = null)
    {
        _httpClient = httpClient ?? new HttpClient
        {
            Timeout = RequestTimeout,
        };
    }

    public async Task<UnityDependenciesPreflightResult> CheckAsync(
        string melonLoaderPath,
        CancellationToken cancellationToken = default)
    {
        var generatorPath = Path.Combine(melonLoaderPath, "Dependencies", "Il2CppAssemblyGenerator");
        var configPath = Path.Combine(generatorPath, "Config.cfg");

        // Config.cfg names the Unity version whose dependencies are installed, which stays the old
        // version after an engine update. The game's own data names the version MelonLoader will need.
        string? installedVersion;
        string? gameVersion;
        try
        {
            installedVersion = ReadUnityVersion(configPath);
            gameVersion = ReadGameUnityVersion(Path.GetDirectoryName(Path.GetFullPath(melonLoaderPath))!);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            return new(
                UnityDependenciesPreflightStatus.CheckInconclusive,
                Detail: $"Could not read the Unity version: {ex.Message}");
        }

        var unityVersion = gameVersion ?? installedVersion;
        if (unityVersion is null)
            return new(UnityDependenciesPreflightStatus.Unknown);

        // MelonLoader reuses installed dependencies for the same version, and extracts an archive
        // already in its generator directory instead of downloading one. Either covers a Unity
        // version that has no upstream release yet.
        var dependenciesPath = Path.Combine(generatorPath, "UnityDependencies");
        if (installedVersion == unityVersion
            && Directory.Exists(dependenciesPath)
            && Directory.EnumerateFileSystemEntries(dependenciesPath).Any())
            return new(UnityDependenciesPreflightStatus.ReleaseAvailable, unityVersion, dependenciesPath);

        var localArchive = Path.Combine(generatorPath, $"UnityDependencies_{unityVersion}.zip");
        if (File.Exists(localArchive))
            return new(UnityDependenciesPreflightStatus.ReleaseAvailable, unityVersion, localArchive);

        var releaseUrl = string.Format(
            ReleaseUrlTemplate,
            Uri.EscapeDataString(unityVersion));

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutCts.CancelAfter(RequestTimeout);
        var requestCancellationToken = timeoutCts.Token;

        try
        {
            using var headRequest = new HttpRequestMessage(HttpMethod.Head, releaseUrl);
            AddHeaders(headRequest);
            using var headResponse = await _httpClient.SendAsync(
                headRequest,
                HttpCompletionOption.ResponseHeadersRead,
                requestCancellationToken);

            if (headResponse.StatusCode is HttpStatusCode.MethodNotAllowed
                or HttpStatusCode.NotImplemented)
            {
                return await CheckWithGetAsync(releaseUrl, unityVersion, requestCancellationToken);
            }

            return ResultForResponse(headResponse.StatusCode, unityVersion, releaseUrl);
        }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException or IOException)
        {
            return new(
                UnityDependenciesPreflightStatus.CheckInconclusive,
                unityVersion,
                releaseUrl,
                ex.Message);
        }
    }

    private async Task<UnityDependenciesPreflightResult> CheckWithGetAsync(
        string releaseUrl,
        string unityVersion,
        CancellationToken cancellationToken)
    {
        try
        {
            using var getRequest = new HttpRequestMessage(HttpMethod.Get, releaseUrl);
            getRequest.Headers.Range = new RangeHeaderValue(0, 0);
            AddHeaders(getRequest);
            using var getResponse = await _httpClient.SendAsync(
                getRequest,
                HttpCompletionOption.ResponseHeadersRead,
                cancellationToken);

            return ResultForResponse(getResponse.StatusCode, unityVersion, releaseUrl);
        }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException or IOException)
        {
            return new(
                UnityDependenciesPreflightStatus.CheckInconclusive,
                unityVersion,
                releaseUrl,
                ex.Message);
        }
    }

    private static string? ReadGameUnityVersion(string gamePath)
    {
        var dataPath = Directory.Exists(gamePath)
            ? Directory.EnumerateDirectories(gamePath, "*_Data").FirstOrDefault(
                path => File.Exists(Path.Combine(path, "globalgamemanagers")))
            : null;
        if (dataPath is null)
            return null;

        using var stream = File.OpenRead(Path.Combine(dataPath, "globalgamemanagers"));
        var header = new byte[256];
        var read = stream.Read(header, 0, header.Length);
        var match = SerializedUnityVersion.Match(System.Text.Encoding.ASCII.GetString(header, 0, read));
        return match.Success ? match.Groups["version"].Value : null;
    }

    private static string? ReadUnityVersion(string configPath)
    {
        if (!File.Exists(configPath))
            return null;

        foreach (var line in File.ReadLines(configPath))
        {
            var match = UnityVersionLine.Match(line);
            if (match.Success)
                return match.Groups["version"].Value.Trim();
        }

        return null;
    }

    private static void AddHeaders(HttpRequestMessage request)
    {
        request.Headers.UserAgent.ParseAdd(
            "AncientKingdomsBuildTool/1.0 (+https://github.com/glockyco/ancient-kingdoms-mods)");
    }

    private static UnityDependenciesPreflightResult ResultForResponse(
        HttpStatusCode statusCode,
        string unityVersion,
        string releaseUrl) =>
        statusCode == HttpStatusCode.NotFound
            ? new(UnityDependenciesPreflightStatus.ReleaseMissing, unityVersion, releaseUrl)
            : (int)statusCode is >= 200 and <= 299
                ? new(UnityDependenciesPreflightStatus.ReleaseAvailable, unityVersion, releaseUrl)
                : new(
                    UnityDependenciesPreflightStatus.CheckInconclusive,
                    unityVersion,
                    releaseUrl,
                    $"Upstream returned HTTP {(int)statusCode}.");
}
