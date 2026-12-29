using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using BuildTool.Abstractions;
using BuildTool.Mods;
using BuildTool.Output;
using BuildTool.References;
using Spectre.Console.Cli;

namespace BuildTool.Commands;

/// <summary>
/// Builds the mod a release tag names from the checked-out tree and writes its DLL and release notes. GitHub
/// runs it for a pushed tag, and <c>publish-mods</c> later takes the DLL from the published release.
/// </summary>
public sealed class BuildReleaseCommand : AsyncCommand<BuildReleaseCommand.Settings>
{
    public const string NotesFile = "notes.md";
    public const string TitleFile = "title.txt";

    private readonly string _repoRoot;
    private readonly IProcessRunner _runner;
    private readonly CommandResultStore _resultStore;

    public BuildReleaseCommand()
        : this(Directory.GetCurrentDirectory(), new CliWrapProcessRunner(), new CommandResultStore())
    {
    }

    public BuildReleaseCommand(string repoRoot, IProcessRunner runner, CommandResultStore? resultStore = null)
    {
        _repoRoot = repoRoot;
        _runner = runner;
        _resultStore = resultStore ?? new CommandResultStore();
    }

    public sealed class Settings : BaseSettings
    {
        [CommandArgument(0, "<TAG>")]
        [Description("The release's tag, such as pocket-compendium-v1.0.1.")]
        public string Tag { get; set; } = "";

        [CommandOption("--output <PATH>")]
        [Description("The folder for the DLL, notes.md and title.txt. Defaults to .local/release.")]
        public string? Output { get; set; }
    }

    internal Task<int> RunAsync(Settings settings, CancellationToken cancellationToken = default) =>
        ExecuteAsync(null!, settings, cancellationToken);

    public override async Task<int> ExecuteAsync(CommandContext context, Settings settings, CancellationToken cancellationToken)
    {
        try
        {
            var mod = ModRegistry.Load(_repoRoot).Mods.FirstOrDefault(mod => ModRegistry.VersionOf(mod, settings.Tag) is not null)
                ?? throw new InvalidDataException($"{settings.Tag} names no mod of website/mod-downloads.json with a version.");
            var version = ModRegistry.VersionOf(mod, settings.Tag)!.ToString();
            var changes = ModRegistry.SelectReleases(mod, version)?.First(release => release.Version == version).Changes;

            var result = await _runner.RunAsync(
                new ProcessRequest(
                    Program: "dotnet",
                    // Mapping source paths keeps the build folder out of the DLL.
                    Arguments: new[]
                    {
                        "build", Path.Combine(_repoRoot, "mods", mod.Project, $"{mod.Project}.csproj"),
                        "-c", "Release", "--no-incremental", "-p:ContinuousIntegrationBuild=true",
                    }),
                cancellationToken);
            Console.WriteLine(result.StandardOutput);
            if (result.ExitCode != 0)
                throw new InvalidDataException($"{mod.Project} does not build. {result.StandardError}");

            var built = Path.Combine(_repoRoot, "mods", mod.Project, "bin", "Release", "net6.0", $"{mod.Project}.dll");
            if (ModRegistry.ReadVersion(built) is var named && named != version)
                throw new InvalidDataException($"The tag is {settings.Tag}, but {mod.Project} names version {named}.");
            var directory = GameReferences.DirectoryIn(_repoRoot);
            var gameVersion = GameReferences.Load(directory).GameVersion;
            var check = ModCheck.Run(built, directory);
            if (check.Problems.Count > 0)
                throw new InvalidDataException($"{mod.Project} does not fit game version {gameVersion}: {string.Join("; ", check.Problems)}.");

            var output = Path.GetFullPath(settings.Output ?? Path.Combine(".local", "release"), _repoRoot);
            Directory.CreateDirectory(output);
            var dll = Path.Combine(output, $"{mod.Project}.dll");
            File.Copy(built, dll, overwrite: true);
            File.WriteAllText(Path.Combine(output, NotesFile), Notes(mod, changes, gameVersion));
            var title = $"{mod.Name} {version}";
            File.WriteAllText(Path.Combine(output, TitleFile), title);
            Console.WriteLine($"Built {dll} for {settings.Tag}");
            _resultStore.SetData(new { dll, title, gameVersion });
            return ExitCodes.Success;
        }
        catch (Exception ex) when (ex is IOException or InvalidDataException or JsonException or UnauthorizedAccessException)
        {
            Console.Error.WriteLine($"Could not build the release: {ex.Message}");
            _resultStore.SetErrorDetails(new { settings.Tag, message = ex.Message });
            return ExitCodes.CommandFailed;
        }
    }

    private static string Notes(DownloadMod mod, IReadOnlyList<string>? changes, string gameVersion)
    {
        return (changes is null ? mod.Description : string.Join('\n', changes.Select(change => $"- {change}")))
            + $"\n\nBuilt for game version {gameVersion}. How to install it: https://ancient-kingdoms.compendiums.org/mods/install\n";
    }
}
