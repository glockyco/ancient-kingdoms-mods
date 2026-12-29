using System;
using System.IO;
using System.Text.Json;

namespace BuildTool.References;

/// <summary>
/// Which game version the files in <c>lib/game</c> were made from. They hold the names in the game's code
/// and in MelonLoader, without the code itself, so that every computer compiles the mods the same way.
/// </summary>
public sealed record GameReferences(string GameVersion, string GameAssemblySha512)
{
    public const string FileName = "game.json";

    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true,
    };

    public static string DirectoryIn(string repoRoot) => Path.Combine(repoRoot, "lib", "game");

    public static GameReferences Load(string directory)
    {
        var path = Path.Combine(directory, FileName);
        if (!File.Exists(path))
            throw new InvalidDataException($"{path} is missing. Run build-tool update-references.");
        return JsonSerializer.Deserialize<GameReferences>(File.ReadAllText(path), Options)
            ?? throw new InvalidDataException($"{path} is empty.");
    }

    public void Save(string directory) =>
        File.WriteAllText(Path.Combine(directory, FileName), JsonSerializer.Serialize(this, Options) + Environment.NewLine);
}
