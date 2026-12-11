using System;
using System.IO;
using System.Reflection;
using AncientKingdomsMods.Shared.Updates;
using MelonLoader;
using MelonLoader.Utils;

[assembly: MelonInfo(typeof(PocketCompendiumUpdater.UpdaterPlugin), "Pocket Compendium Updater", "2.0.0", "WoW_Much")]

namespace PocketCompendiumUpdater;

/// <summary>
/// Runs Pocket Compendium's update code before MelonLoader loads mods. A loaded plugin's file can't be
/// replaced while the game runs, so this plugin stays as small as it can: it loads the newer copy of the
/// update code as bytes, which leaves that file free to replace. The type and its two methods are the
/// contract every update code keeps.
/// </summary>
public sealed class UpdaterPlugin : MelonPlugin
{
    private const string CodeType = "PocketCompendium.UpdateCore.Startup";
    private Type _code;

    public override void OnPreInitialization()
    {
        try
        {
            string path = UpdateCodeCopies.Newer(
                Path.Combine(MelonEnvironment.UserDataDirectory, "PocketCompendium", "Updates", UpdateCodeCopies.FileName),
                Path.Combine(MelonEnvironment.MelonLoaderDirectory, "PocketCompendium", UpdateCodeCopies.FileName));
            if (path == null) return;
            _code = Assembly.Load(File.ReadAllBytes(path)).GetType(CodeType);
            Call("Start");
        }
        catch (Exception e)
        {
            LoggerInstance.Warning("Could not start the update code: " + (e.InnerException ?? e).Message);
        }
    }

    public override void OnPreModsLoaded() => Call("BeforeMods");

    private void Call(string method)
    {
        try
        {
            _code?.GetMethod(method, BindingFlags.Public | BindingFlags.Static)?.Invoke(null, null);
        }
        catch (Exception e)
        {
            LoggerInstance.Warning($"The update code failed in {method}: " + (e.InnerException ?? e).Message);
        }
    }
}
