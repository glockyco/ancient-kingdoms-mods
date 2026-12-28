using System;
using System.Collections.Generic;
using System.IO;
using BuildTool.Abstractions;
using BuildTool.Configuration;

namespace BuildTool.Game;

public static class WineEnvironment
{
    private const string ReplPortVariable = LocalConfigLoader.HotReplPortVariable;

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
            ["WINEPREFIX"] = config.WinePrefix,
            ["DOTNET_ROOT"] = @"C:\Program Files\dotnet",
        };

        // The runtime host reads its listen port from the environment, and build-tool's client
        // follows the same variable (LocalConfigLoader.ResolveHotReplEndpoint).
        var replPort = Environment.GetEnvironmentVariable(ReplPortVariable);
        if (!string.IsNullOrWhiteSpace(replPort))
            env[ReplPortVariable] = replPort;

        return new ProcessRequest(
            Program: config.WinePath,
            Arguments: args,
            WorkingDirectory: config.GamePath,
            Environment: env);
    }
}
