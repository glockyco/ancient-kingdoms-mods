using System;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using AncientKingdomsMods.Shared.LoaderStartup;
using BuildTool.Abstractions;
using BuildTool.Configuration;
using BuildTool.Loader;
using BuildTool.Output;
using Spectre.Console.Cli;

namespace BuildTool.Commands;

/// <summary>
/// Builds the fixed MelonLoader zip from the game install's working loader, the updater plugin and update
/// code built in Release, and the repository's <c>loader/</c> folder. See <see cref="LoaderPackage"/>.
/// </summary>
public sealed class PackageLoaderCommand : AsyncCommand<PackageLoaderCommand.Settings>
{
    private readonly string _repoRoot;
    private readonly LocalConfig _config;
    private readonly IProcessRunner _runner;
    private readonly CommandResultStore _resultStore;

    public PackageLoaderCommand()
        : this(
            Directory.GetCurrentDirectory(),
            LocalConfigLoader.Load(Path.Combine(Directory.GetCurrentDirectory(), "Local.props")),
            new CliWrapProcessRunner(),
            new CommandResultStore())
    {
    }

    public PackageLoaderCommand(string repoRoot, LocalConfig config, IProcessRunner runner, CommandResultStore? resultStore = null)
    {
        _repoRoot = repoRoot;
        _config = config;
        _runner = runner;
        _resultStore = resultStore ?? new CommandResultStore();
    }

    public sealed class Settings : BaseSettings
    {
        [CommandOption("--output <PATH>")]
        [Description("Where to write the zip. Defaults to .local/loader/AncientKingdoms-MelonLoader-Unity<version>.zip.")]
        public string? Output { get; set; }

        [CommandOption("--release <TAG>")]
        [Description("Record the zip in loader/release.json as the asset of this GitHub release tag, which publish-mods lists.")]
        public string? Release { get; set; }
    }

    internal Task<int> RunAsync(Settings settings, CancellationToken cancellationToken = default) =>
        ExecuteAsync(null!, settings, cancellationToken);

    public override async Task<int> ExecuteAsync(CommandContext context, Settings settings, CancellationToken cancellationToken)
    {
        var projects = new[] { "PocketCompendiumUpdater", "PocketCompendiumUpdateCore" };
        foreach (var project in projects)
        {
            var projectPath = Path.Combine(_repoRoot, "mods", project, $"{project}.csproj");
            Console.WriteLine($"Building {project}...");
            var result = await _runner.RunAsync(
                new ProcessRequest(
                    Program: "dotnet",
                    // Mapped source paths keep the build folder out of the DLL, as for published mods.
                    Arguments: new[] { "build", projectPath, "-c", "Release", "--no-incremental", "-p:ContinuousIntegrationBuild=true" }),
                cancellationToken);
            if (result.ExitCode != 0)
            {
                Console.Error.WriteLine(result.StandardOutput);
                Console.Error.WriteLine(result.StandardError);
                _resultStore.SetErrorDetails(new { project, result.ExitCode });
                return ExitCodes.CommandFailed;
            }
        }

        string Built(string project, string file) => Path.Combine(_repoRoot, "mods", project, "bin", "Release", "net6.0", file);
        var inputs = new LoaderPackageInputs(
            _config.GamePath,
            _repoRoot,
            Built("PocketCompendiumUpdater", "PocketCompendiumUpdater.dll"),
            Built("PocketCompendiumUpdateCore", "PocketCompendium.UpdateCore.dll"));

        try
        {
            string output = settings.Output ?? DefaultOutput();
            var package = LoaderPackage.Build(inputs, Path.GetFullPath(output, _repoRoot));
            Console.WriteLine($"Loader build {package.Build}: {package.Path}");
            Console.WriteLine($"  {package.SizeBytes} bytes, SHA-256 {package.Sha256}");
            if (settings.Release != null)
            {
                var build = LoaderBuild.Load(Path.Combine(_repoRoot, "loader", LoaderBuild.FileName));
                var shipped = MelonLoaderInternals.Shipped;
                var release = LoaderRelease.Of(package, $"{shipped.Major}.{shipped.Minor}.{shipped.Build}", build.Metadata, build.Unity, settings.Release);
                string path = Path.Combine(_repoRoot, "loader", LoaderRelease.FileName);
                release.Save(path);
                Console.WriteLine($"  Recorded as {release.Url} in {path}");
            }
            _resultStore.SetData(package);
            return ExitCodes.Success;
        }
        catch (Exception ex) when (ex is IOException or InvalidDataException or FormatException or UnauthorizedAccessException)
        {
            Console.Error.WriteLine($"Could not package the loader: {ex.Message}");
            _resultStore.SetErrorDetails(new { gamePath = _config.GamePath, message = ex.Message });
            return ExitCodes.CommandFailed;
        }
    }

    // Named after the newest Unity version the build supports, as the release assets are.
    private string DefaultOutput()
    {
        var build = LoaderBuild.Load(Path.Combine(_repoRoot, "loader", LoaderBuild.FileName));
        return Path.Combine(".local", "loader", $"AncientKingdoms-MelonLoader-Unity{build.Unity.Max(Version.Parse)}.zip");
    }
}
