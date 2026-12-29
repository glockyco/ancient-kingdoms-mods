using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using AncientKingdomsMods.Shared.LoaderStartup;
using BuildTool.Abstractions;
using BuildTool.Configuration;
using BuildTool.Game;
using BuildTool.Output;
using BuildTool.References;
using Spectre.Console.Cli;

namespace BuildTool.Commands;

/// <summary>
/// Makes <c>lib/game</c> again from an installed game: every assembly a mod project references, reduced to
/// the names of its public types and members.
/// </summary>
public sealed partial class UpdateReferencesCommand : AsyncCommand<UpdateReferencesCommand.Settings>
{
    private readonly string _repoRoot;
    private readonly IProcessRunner _runner;
    private readonly CommandResultStore _resultStore;

    public UpdateReferencesCommand()
        : this(Directory.GetCurrentDirectory(), new CliWrapProcessRunner(), new CommandResultStore())
    {
    }

    public UpdateReferencesCommand(string repoRoot, IProcessRunner runner, CommandResultStore? resultStore = null)
    {
        _repoRoot = repoRoot;
        _runner = runner;
        _resultStore = resultStore ?? new CommandResultStore();
    }

    public sealed class Settings : BaseSettings
    {
        [CommandOption("--game <PATH>")]
        [Description("The game folder to read. Defaults to the install in Local.props.")]
        public string? Game { get; set; }
    }

    internal Task<int> RunAsync(Settings settings, CancellationToken cancellationToken = default) =>
        ExecuteAsync(null!, settings, cancellationToken);

    public override async Task<int> ExecuteAsync(CommandContext context, Settings settings, CancellationToken cancellationToken)
    {
        var target = GameReferences.DirectoryIn(_repoRoot);
        var staging = Path.Combine(_repoRoot, "lib", $".game-{Guid.NewGuid():N}");
        try
        {
            var game = settings.Game ?? InstalledGame();
            var hash = CheckAssembliesFitTheGame(game);
            var record = new GameReferences(GameVersion.Read(game), hash);

            await DotnetAsync(new[] { "tool", "restore" }, cancellationToken);
            Directory.CreateDirectory(staging);
            var files = ReferencedFiles();
            foreach (var file in files)
                await DotnetAsync(
                    new[] { "refasmer", "--public", "--omit-non-api-members", "true", "--output", Path.Combine(staging, file), Source(game, file) },
                    cancellationToken);
            record.Save(staging);

            Directory.CreateDirectory(target);
            foreach (var old in Directory.EnumerateFiles(target, "*.dll")) File.Delete(old);
            foreach (var made in Directory.EnumerateFiles(staging)) File.Move(made, Path.Combine(target, Path.GetFileName(made)), overwrite: true);

            Console.WriteLine($"Wrote {files.Count} references of game version {record.GameVersion} to {target}");
            _resultStore.SetData(new { record.GameVersion, record.GameAssemblySha512, files });
            return ExitCodes.Success;
        }
        catch (Exception ex) when (ex is IOException or InvalidDataException or InvalidOperationException or UnauthorizedAccessException)
        {
            Console.Error.WriteLine($"Could not update the game references: {ex.Message}");
            _resultStore.SetErrorDetails(new { message = ex.Message });
            return ExitCodes.CommandFailed;
        }
        finally
        {
            if (Directory.Exists(staging)) Directory.Delete(staging, recursive: true);
        }
    }

    private string InstalledGame()
    {
        var props = Path.Combine(_repoRoot, "Local.props");
        return (File.Exists(props) ? LocalConfigLoader.LoadGamePath(props) : null)
            ?? throw new InvalidDataException("Local.props names no game. Run build-tool setup or pass --game.");
    }

    // MelonLoader writes its assemblies when the game starts, so after an update they stay those of the
    // version before until the game ran once.
    private static string CheckAssembliesFitTheGame(string game)
    {
        using var stream = File.OpenRead(Path.Combine(game, "GameAssembly.dll"));
        var hash = Convert.ToHexString(SHA512.HashData(stream));
        var generated = GeneratorConfig.Load(
            Path.Combine(game, "MelonLoader", "Dependencies", "Il2CppAssemblyGenerator", "Config.cfg")).GameAssemblyHash;
        return string.Equals(hash, generated, StringComparison.OrdinalIgnoreCase)
            ? hash
            : throw new InvalidDataException(
                $"MelonLoader's assemblies in {game} are from another game build. Start the game once and run this again.");
    }

    private IReadOnlyList<string> ReferencedFiles()
    {
        var mods = Path.Combine(_repoRoot, "mods");
        return Directory.EnumerateFiles(mods, "*.csproj", SearchOption.AllDirectories)
            .Concat(Directory.EnumerateFiles(mods, "*.props", SearchOption.AllDirectories))
            .SelectMany(project => ReferencePattern().Matches(File.ReadAllText(project)))
            .Select(match => match.Groups[1].Value)
            .Distinct(StringComparer.Ordinal)
            .Order(StringComparer.Ordinal)
            .ToList();
    }

    private static string Source(string game, string file)
    {
        var folders = new[] { "net6", "Il2CppAssemblies" };
        return folders.Select(folder => Path.Combine(game, "MelonLoader", folder, file)).FirstOrDefault(File.Exists)
            ?? throw new InvalidDataException($"MelonLoader in {game} has no {file}.");
    }

    private async Task DotnetAsync(string[] arguments, CancellationToken cancellationToken)
    {
        var result = await _runner.RunAsync(
            new ProcessRequest(Program: "dotnet", Arguments: arguments, WorkingDirectory: _repoRoot),
            cancellationToken);
        if (result.ExitCode != 0)
            throw new InvalidDataException($"dotnet {string.Join(' ', arguments)} failed: {result.StandardError.Trim()} {result.StandardOutput.Trim()}");
    }

    [GeneratedRegex(@"\$\(GameReferencesPath\)([\w.-]+\.dll)", RegexOptions.CultureInvariant)]
    private static partial Regex ReferencePattern();
}
