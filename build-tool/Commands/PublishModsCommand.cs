using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using BuildTool.Abstractions;
using BuildTool.Loader;
using BuildTool.Mods;
using BuildTool.Output;
using Spectre.Console.Cli;

namespace BuildTool.Commands;

public sealed class PublishModsCommand : AsyncCommand<PublishModsCommand.Settings>
{
    private const int ManifestSchemaVersion = 2;

    private readonly string _repoRoot;
    private readonly IProcessRunner _runner;
    private readonly CommandResultStore _resultStore;

    public PublishModsCommand()
        : this(Directory.GetCurrentDirectory(), new CliWrapProcessRunner(), new CommandResultStore())
    {
    }

    public PublishModsCommand(string repoRoot, IProcessRunner runner, CommandResultStore? resultStore = null)
    {
        _repoRoot = repoRoot;
        _runner = runner;
        _resultStore = resultStore ?? new CommandResultStore();
    }

    public sealed class Settings : BaseSettings { }

    internal Task<int> RunAsync(Settings settings, CancellationToken cancellationToken = default) =>
        ExecuteAsync(null!, settings, cancellationToken);

    public override async Task<int> ExecuteAsync(
        CommandContext context,
        Settings settings,
        CancellationToken cancellationToken)
    {
        var configPath = ModRegistry.PathIn(_repoRoot);
        DownloadConfig config;
        try
        {
            config = ModRegistry.Load(_repoRoot);
        }
        catch (Exception ex) when (ex is IOException or JsonException or InvalidDataException)
        {
            Console.Error.WriteLine($"Invalid mod download configuration: {ex.Message}");
            _resultStore.SetErrorDetails(new { configPath, message = ex.Message });
            return ExitCodes.InvalidUsage;
        }

        Console.WriteLine($"Publishing {config.Mods.Count} downloadable mods...");
        var artifacts = new List<PublishedMod>(config.Mods.Count);
        var staticRoot = Path.Combine(_repoRoot, "website", "static");
        var targetDir = Path.Combine(staticRoot, "mods");
        var stagingDir = Path.Combine(staticRoot, $".mods-{Guid.NewGuid():N}");

        try
        {
            Directory.CreateDirectory(stagingDir);
            var published = JsonSerializer.Deserialize<List<GitHubRelease>>(
                await RunGitHubAsync(new[] { "release", "list", "--limit", "1000", "--json", "tagName,isDraft" }, cancellationToken),
                ModRegistry.JsonOptions)!;
            foreach (var mod in config.Mods)
            {
                var (tag, version) = NewestRelease(mod, published) ?? throw new InvalidDataException(
                    $"GitHub has no published release of {mod.Id}. CONTRIBUTING.md describes how to release a mod.");
                foreach (var draft in published.Where(release => release.IsDraft && ModRegistry.VersionOf(mod, release.TagName) > version))
                    Console.WriteLine($"{draft.TagName} is still a draft, so the site keeps {tag}.");
                var releases = ModRegistry.SelectReleases(mod, version.ToString());

                // The website's buttons link the usual name, and the signed list names an address
                // per version, so a cached file can never pair with a newer list.
                var fileName = $"{mod.Project}.dll";
                var versionDir = Path.Combine(stagingDir, version.ToString());
                var path = Path.Combine(versionDir, fileName);
                Directory.CreateDirectory(versionDir);
                Console.WriteLine($"Fetching {fileName} from {tag}...");
                await RunGitHubAsync(new[] { "release", "download", tag, "--pattern", fileName, "--dir", versionDir }, cancellationToken);
                // GitHub signs what a release holds at the moment it is published and locks it, so this is
                // the file that was tried in the game.
                await RunGitHubAsync(new[] { "release", "verify-asset", tag, path }, cancellationToken);
                if (ModRegistry.ReadVersion(path) is var named && named != version.ToString())
                    throw new InvalidDataException($"{fileName} of {tag} names version {named}.");
                File.Copy(path, Path.Combine(stagingDir, fileName));

                using var stream = File.OpenRead(path);
                var sha256 = Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant();
                artifacts.Add(new PublishedMod(
                    mod.Id,
                    mod.Name,
                    version.ToString(),
                    mod.Description,
                    fileName,
                    $"/mods/{version}/{fileName}",
                    stream.Length,
                    sha256,
                    releases));
            }

            var loader = LoaderRelease.Load(Path.Combine(_repoRoot, "loader", LoaderRelease.FileName));
            if (loader != null) artifacts.Add(Listed(loader));

            WriteManifest(
                stagingDir,
                artifacts,
                Environment.GetEnvironmentVariable("UPDATE_SIGNING_KEY"),
                Path.Combine(_repoRoot, "mods", "Shared", "Updates", "release-key.txt"),
                Path.Combine(_repoRoot, "website", "mod-list"));
            ReplaceDirectory(stagingDir, targetDir);
        }
        catch (Exception ex) when (ex is IOException or InvalidDataException or JsonException or CryptographicException or ArgumentException or UnauthorizedAccessException)
        {
            Console.Error.WriteLine($"Could not publish mod downloads: {ex.Message}");
            _resultStore.SetErrorDetails(new { configPath, targetDir, message = ex.Message });
            return ExitCodes.CommandFailed;
        }
        finally
        {
            if (Directory.Exists(stagingDir))
                Directory.Delete(stagingDir, recursive: true);
        }

        _resultStore.SetData(new
        {
            manifestPath = Path.Combine(targetDir, "manifest.json"),
            publishedCount = artifacts.Count,
            downloads = artifacts.Select(artifact => artifact.DownloadPath).ToArray(),
        });
        Console.WriteLine($"Published {artifacts.Count} mods to {targetDir}");
        return ExitCodes.Success;
    }

    /// <summary>
    /// The loader's entry in the mod list. It carries every field a mod's entry has, because Pocket
    /// Compendium 1.6.4 and older read them from every entry, and its address is absolute, because the
    /// zip is a GitHub release asset.
    /// </summary>
    internal static PublishedMod Listed(LoaderRelease loader) => new(
        ModRegistry.LoaderId,
        "Fixed MelonLoader",
        loader.Version,
        "MelonLoader with the fixes Ancient Kingdoms needs.",
        Path.GetFileName(new Uri(loader.Url).LocalPath),
        loader.Url,
        loader.SizeBytes,
        loader.Sha256,
        Build: loader.Build,
        Metadata: loader.Metadata,
        Unity: loader.Unity);

    internal static string SerializeManifest(List<PublishedMod> artifacts) =>
        JsonSerializer.Serialize(new DownloadManifest(ManifestSchemaVersion, artifacts), ModRegistry.JsonOptions) + Environment.NewLine;

    /// <summary>
    /// Writes the list of the mods. With the key it also signs the list and keeps both files in
    /// <paramref name="signedDir"/>, which Git tracks. Without the key it takes the signature from there when it
    /// belongs to the same list, so that GitHub can build the site and the key never leaves the maintainer's computer.
    /// </summary>
    internal static void WriteManifest(
        string stagingDir,
        List<PublishedMod> artifacts,
        string? signingKeyPath,
        string publicKeyPath,
        string signedDir)
    {
        var manifestPath = Path.Combine(stagingDir, "manifest.json");
        var signaturePath = Path.Combine(stagingDir, "manifest.json.sig");
        var signedManifest = Path.Combine(signedDir, "manifest.json");
        var signedSignature = Path.Combine(signedDir, "manifest.json.sig");
        var manifest = SerializeManifest(artifacts);
        File.WriteAllText(manifestPath, manifest);
        if (string.IsNullOrEmpty(signingKeyPath))
        {
            if (File.Exists(signedManifest) && File.ReadAllText(signedManifest) == manifest)
                File.Copy(signedSignature, signaturePath);
            else
                Console.WriteLine("Mod list is unsigned, because website/mod-list holds another list. Run pnpm publish:mods in website/ with UPDATE_SIGNING_KEY and commit the folder.");
            return;
        }

        if (!File.Exists(publicKeyPath))
            throw new InvalidDataException($"Release public key is missing at {publicKeyPath}. Run build-tool update-key --private <path> first.");

        var pem = File.ReadAllText(signingKeyPath);
        if (!PemEncoding.TryFind(pem, out var fields) || !pem.AsSpan()[fields.Label].SequenceEqual("PRIVATE KEY"))
            throw new InvalidDataException($"UPDATE_SIGNING_KEY must name an RSA private key in PKCS#8 PEM format: {signingKeyPath}.");

        using var key = RSA.Create();
        key.ImportFromPem(pem);
        if (!string.Equals(
                Convert.ToBase64String(key.ExportSubjectPublicKeyInfo()),
                File.ReadAllText(publicKeyPath).Trim(),
                StringComparison.Ordinal))
            throw new InvalidDataException($"UPDATE_SIGNING_KEY does not match the release public key at {publicKeyPath}.");

        var signature = key.SignData(File.ReadAllBytes(manifestPath), HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        File.WriteAllText(signaturePath, Convert.ToBase64String(signature));
        Directory.CreateDirectory(signedDir);
        File.Copy(manifestPath, signedManifest, overwrite: true);
        File.Copy(signaturePath, signedSignature, overwrite: true);
    }

    /// <summary>
    /// The newest version of each mod that is published on GitHub. A tag's build waits there as a draft until
    /// someone tried it in the game, and a draft never reaches the site.
    /// </summary>
    internal static (string Tag, Version Version)? NewestRelease(DownloadMod mod, IEnumerable<GitHubRelease> releases) =>
        releases
            .Where(release => !release.IsDraft)
            .Select(release => (Tag: release.TagName, Version: ModRegistry.VersionOf(mod, release.TagName)))
            .Where(release => release.Version is not null)
            .OrderByDescending(release => release.Version)
            .Select(release => ((string, Version)?)(release.Tag, release.Version!))
            .FirstOrDefault();

    private async Task<string> RunGitHubAsync(string[] arguments, CancellationToken cancellationToken)
    {
        var result = await _runner.RunAsync(
            new ProcessRequest(Program: "gh", Arguments: arguments, WorkingDirectory: _repoRoot),
            cancellationToken);
        if (result.ExitCode != 0)
            throw new InvalidDataException($"gh {string.Join(' ', arguments)} failed: {result.StandardError.Trim()}");
        return result.StandardOutput;
    }

    private static void ReplaceDirectory(string stagingDir, string targetDir)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(targetDir)!);
        if (!Directory.Exists(targetDir))
        {
            Directory.Move(stagingDir, targetDir);
            return;
        }

        var backupDir = $"{targetDir}.old-{Guid.NewGuid():N}";
        Directory.Move(targetDir, backupDir);
        try
        {
            Directory.Move(stagingDir, targetDir);
            Directory.Delete(backupDir, recursive: true);
        }
        catch
        {
            if (!Directory.Exists(targetDir) && Directory.Exists(backupDir))
                Directory.Move(backupDir, targetDir);
            throw;
        }
    }

    internal sealed record GitHubRelease(string TagName, bool IsDraft);

    private sealed record DownloadManifest(int SchemaVersion, List<PublishedMod> Mods);

    internal sealed record PublishedMod(
        string Id,
        string Name,
        string Version,
        string Description,
        string FileName,
        string DownloadPath,
        long SizeBytes,
        string Sha256,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] List<RegistryRelease>? Releases = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? Build = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<int>? Metadata = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<string>? Unity = null);
}
