#nullable enable
using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AncientKingdomsMods.Shared.LoaderStartup;

/// <summary>
/// What a start runs with: the game build, as the SHA-512 of <c>GameAssembly.dll</c> that MelonLoader's
/// generator compares, the loader build and the Mods folder's fingerprint.
/// </summary>
internal sealed record Setup(string Game, int Loader, string Mods);

/// <summary>A start that loaded mods and has not reached the world or quit yet.</summary>
internal sealed record PendingStart(Setup Setup, bool Generates);

/// <summary>How the starts with one setup ended, counted in a row.</summary>
internal sealed record FailedStarts(Setup Setup, int Crashes, int FailedGenerations);

/// <summary>A dialog the player has seen, which no later start with the same game and loader builds repeats.</summary>
internal sealed record ShownDialog(string Game, int Loader, StartupReason Reason);

/// <summary>
/// The start-up protection's memory between starts, in <c>UserData/PocketCompendium/Updates/startup.json</c>.
/// An unreadable file counts as empty, which at worst repeats a dialog or a generation.
/// </summary>
internal sealed record StartupState(PendingStart? Pending, FailedStarts? Failed, Setup? SafeMode, IReadOnlyList<ShownDialog> Shown)
{
    public const string FileName = "startup.json";

    public static StartupState Empty { get; } = new(null, null, null, Array.Empty<ShownDialog>());

    private static readonly JsonSerializerOptions Json = new() { WriteIndented = true, Converters = { new JsonStringEnumConverter() } };

    public static StartupState Load(string path)
    {
        try
        {
            if (!File.Exists(path)) return Empty;
            var stored = JsonSerializer.Deserialize<Stored>(File.ReadAllBytes(path), Json);
            if (stored == null) return Empty;
            return new StartupState(stored.Pending, stored.Failed, stored.SafeMode, stored.Shown ?? new List<ShownDialog>());
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException or NotSupportedException)
        {
            return Empty;
        }
    }

    public void Save(string path)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        string part = path + ".part";
        File.WriteAllBytes(part, JsonSerializer.SerializeToUtf8Bytes(new Stored { Pending = Pending, Failed = Failed, SafeMode = SafeMode, Shown = new List<ShownDialog>(Shown) }, Json));
        File.Move(part, path, overwrite: true);
    }

    // The file's shape, kept apart so the state's constructor stays the one way to make a state.
    private sealed class Stored
    {
        public PendingStart? Pending { get; set; }
        public FailedStarts? Failed { get; set; }
        public Setup? SafeMode { get; set; }
        public List<ShownDialog>? Shown { get; set; }
    }
}
