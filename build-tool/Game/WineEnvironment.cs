using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using BuildTool.Abstractions;
using BuildTool.Configuration;

namespace BuildTool.Game;

public static class WineEnvironment
{
    public static ProcessRequest BuildLaunchRequest(LocalConfig config, IReadOnlyList<string> gameArgs, bool sound = false)
    {
        var bottleName = Path.GetFileName(config.WinePrefix);
        // MelonLoader needs its own version.dll. Without the audio driver only this process is silent.
        // CrossOver's wine script discards WINEDLLOVERRIDES and takes overrides only from --dll.
        var overrides = sound ? "version=n,b" : "version=n,b;winecoreaudio.drv=d";
        var args = new List<string> { "--dll", overrides, "ancientkingdoms.exe" };
        args.AddRange(gameArgs);

        var env = new Dictionary<string, string?>
        {
            ["CX_BOTTLE"] = bottleName,
            // A private copy keeps its bottle outside CrossOver's own folder.
            ["CX_BOTTLE_PATH"] = Path.GetDirectoryName(config.WinePrefix),
            ["WINEPREFIX"] = config.WinePrefix,
            ["DOTNET_ROOT"] = @"C:\Program Files\dotnet",
            // The host in the game listens on this port, and build-tool's client connects to it.
            [LocalConfigLoader.HotReplPortVariable] = new Uri(config.HotReplEndpoint).Port.ToString(CultureInfo.InvariantCulture),
        };

        return new ProcessRequest(
            Program: config.WinePath,
            Arguments: args,
            WorkingDirectory: config.GamePath,
            Environment: env);
    }
}
