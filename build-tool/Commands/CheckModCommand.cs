using System;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using BuildTool.Output;
using BuildTool.References;
using Spectre.Console.Cli;

namespace BuildTool.Commands;

/// <summary>Checks built mods against the game version in <c>lib/game</c>. See <see cref="ModCheck"/>.</summary>
public sealed class CheckModCommand : AsyncCommand<CheckModCommand.Settings>
{
    private readonly string _repoRoot;
    private readonly CommandResultStore _resultStore;

    public CheckModCommand()
        : this(Directory.GetCurrentDirectory(), new CommandResultStore())
    {
    }

    public CheckModCommand(string repoRoot, CommandResultStore? resultStore = null)
    {
        _repoRoot = repoRoot;
        _resultStore = resultStore ?? new CommandResultStore();
    }

    public sealed class Settings : BaseSettings
    {
        [CommandArgument(0, "[DLL]")]
        [Description("The built mods to check. Defaults to every Release build under mods/.")]
        public string[]? Files { get; set; }
    }

    internal Task<int> RunAsync(Settings settings, CancellationToken cancellationToken = default) =>
        ExecuteAsync(null!, settings, cancellationToken);

    public override Task<int> ExecuteAsync(CommandContext context, Settings settings, CancellationToken cancellationToken)
    {
        try
        {
            var directory = GameReferences.DirectoryIn(_repoRoot);
            var version = GameReferences.Load(directory).GameVersion;
            var files = settings.Files is { Length: > 0 } ? settings.Files : BuiltMods();
            if (files.Length == 0) throw new InvalidDataException("There is no built mod to check. Run build-tool build first.");

            var results = files.Select(file => (File: file, Result: ModCheck.Run(file, directory))).ToList();
            foreach (var (file, result) in results)
            {
                Console.WriteLine(
                    $"{Path.GetFileName(file)} on {version}: {result.References} game references and {result.Hooks} hooks, {result.Problems.Count} problems");
                foreach (var problem in result.Problems) Console.Error.WriteLine($"  {problem}");
            }

            var data = new { gameVersion = version, mods = results.Select(entry => new { entry.File, entry.Result.References, entry.Result.Hooks, entry.Result.Problems }) };
            if (results.Any(entry => entry.Result.Problems.Count > 0))
            {
                _resultStore.SetErrorDetails(data);
                return Task.FromResult(ExitCodes.CommandFailed);
            }

            _resultStore.SetData(data);
            return Task.FromResult(ExitCodes.Success);
        }
        catch (Exception ex) when (ex is IOException or InvalidDataException or BadImageFormatException)
        {
            Console.Error.WriteLine($"Could not check the mods: {ex.Message}");
            _resultStore.SetErrorDetails(new { message = ex.Message });
            return Task.FromResult(ExitCodes.CommandFailed);
        }
    }

    private string[] BuiltMods() =>
        Directory.EnumerateDirectories(Path.Combine(_repoRoot, "mods"))
            .Select(mod => Path.Combine(mod, "bin", "Release", "net6.0"))
            .Where(Directory.Exists)
            .SelectMany(output => Directory.EnumerateFiles(output, "*.dll"))
            .Order(StringComparer.Ordinal)
            .ToArray();
}
