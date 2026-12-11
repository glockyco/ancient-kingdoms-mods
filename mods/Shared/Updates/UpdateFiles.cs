// Oblivious, because Pocket Compendium's game references hide the compiler's nullable attributes.
#nullable disable
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace AncientKingdomsMods.Shared.Updates;

/// <summary>Where Pocket Compendium, its updater and the files between them live in the game folder.</summary>
internal sealed class UpdateFiles
{
    public const string ModFile = "PocketCompendium.dll";
    public const string ModName = "Pocket Compendium";
    public const string PluginFile = "PocketCompendiumUpdater.dll";

    public UpdateFiles(string userDataDirectory, string modsDirectory, string pluginsDirectory, string melonLoaderDirectory)
    {
        Folder = Path.Combine(userDataDirectory, "PocketCompendium", "Updates");
        ModsFolder = modsDirectory;
        Installed = Path.Combine(modsDirectory, ModFile);
        Plugin = Path.Combine(pluginsDirectory, PluginFile);
        LoaderFolder = Path.Combine(melonLoaderDirectory, "PocketCompendium");
        GameFolder = Path.GetDirectoryName(Path.GetFullPath(melonLoaderDirectory));
        GeneratorConfig = Path.Combine(melonLoaderDirectory, "Dependencies", "Il2CppAssemblyGenerator", "Config.cfg");
    }

    public string ModsFolder { get; }

    /// <summary>
    /// Every copy of Pocket Compendium in the Mods folder: the usual file and any DLL that names
    /// itself Pocket Compendium. A browser saves a second download as "PocketCompendium (1).dll", and
    /// MelonLoader loads only one copy, the first by name, which can be the older one.
    /// </summary>
    public IReadOnlyList<string> Copies()
    {
        if (!Directory.Exists(ModsFolder)) return Array.Empty<string>();
        return Directory.EnumerateFiles(ModsFolder, "*.dll")
            .Where(path => string.Equals(path, Installed, StringComparison.OrdinalIgnoreCase) || MelonInfoReader.Name(path) == ModName)
            .OrderBy(path => path, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    public string Folder { get; }
    public string Settings => Path.Combine(Folder, "settings.json");

    /// <summary>A verified download waiting for the next start.</summary>
    public string Staged => Path.Combine(Folder, ModFile);

    /// <summary>The SHA-256 the signed list named for <see cref="Staged"/>.</summary>
    public string StagedHash => Path.Combine(Folder, ModFile + ".sha256");

    /// <summary>The update code Pocket Compendium writes when its copy is newer than the installed ones.</summary>
    public string UpdateCode => Path.Combine(Folder, UpdateCodeCopies.FileName);

    /// <summary>
    /// What the MelonLoader zip adds for Pocket Compendium: its own copy of the update code and the loader
    /// build's <c>loader.json</c>. Only the zip and a loader update write there.
    /// </summary>
    public string LoaderFolder { get; }

    /// <summary>The update code the MelonLoader zip carries.</summary>
    public string LoaderUpdateCode => Path.Combine(LoaderFolder, UpdateCodeCopies.FileName);

    /// <summary>The game folder, which holds <c>MelonLoader</c>, <c>Plugins</c> and <c>version.dll</c>.</summary>
    public string GameFolder { get; }

    /// <summary>MelonLoader's assembly generator state.</summary>
    public string GeneratorConfig { get; }

    /// <summary>Where a loader build waits and what installing it leaves for later.</summary>
    public string LoaderUpdates => Path.Combine(Folder, "loader");

    /// <summary>A verified loader zip waiting to be installed.</summary>
    public string StagedLoader => Path.Combine(LoaderUpdates, "melonloader.zip");

    /// <summary>The build number and SHA-256 the signed list named for <see cref="StagedLoader"/>.</summary>
    public string StagedLoaderInfo => Path.Combine(LoaderUpdates, "melonloader.json");

    /// <summary>Loaded files an install renamed to <c>.old</c>, which the next start deletes.</summary>
    public string LoaderOldFiles => Path.Combine(LoaderUpdates, "old-files.txt");

    /// <summary>Files the helper moves into place once the game has closed.</summary>
    public string LoaderPending => Path.Combine(LoaderUpdates, "pending");

    /// <summary>The helper script that moves <see cref="LoaderPending"/> into place.</summary>
    public string LoaderHelper => Path.Combine(LoaderUpdates, "install.cmd");

    /// <summary>Where an update puts Pocket Compendium, under its usual name.</summary>
    public string Installed { get; }
    public string Plugin { get; }

    /// <summary>Writes beside the target and then moves, so a reader never sees half a file.</summary>
    public static void WriteAtomically(string path, byte[] bytes)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        string temporary = path + ".part";
        File.WriteAllBytes(temporary, bytes);
        File.Move(temporary, path, overwrite: true);
    }
}
