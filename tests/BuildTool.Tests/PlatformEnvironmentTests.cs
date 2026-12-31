using BuildTool.Configuration;
using BuildTool.Game;
using Xunit;

namespace BuildTool.Tests;

public class PlatformEnvironmentTests
{
    private static LocalConfig MacConfig() => new(
        GamePath: "/Users/me/Library/Application Support/CrossOver/Bottles/Steam/drive_c/Game",
        DataExportPath: "/Users/me/exported-data",
        WinePath: "/Applications/CrossOver.app/Contents/SharedSupport/CrossOver/bin/wine",
        WinePrefix: "/Users/me/Library/Application Support/CrossOver/Bottles/Steam");

    [Fact]
    public void Wine_BuildsRequestWithCrossOverBottleAndDotnetRoot()
    {
        var request = WineEnvironment.BuildLaunchRequest(MacConfig(), gameArgs: new string[0]);

        Assert.Equal("/Applications/CrossOver.app/Contents/SharedSupport/CrossOver/bin/wine", request.Program);
        Assert.Equal(
            new[] { "--dll", "version=n,b;winecoreaudio.drv=d", "ancientkingdoms.exe" },
            request.Arguments);
        Assert.Equal(MacConfig().GamePath, request.WorkingDirectory);
        Assert.Equal("Steam", request.Environment!["CX_BOTTLE"]);
        Assert.Equal(MacConfig().WinePrefix, request.Environment!["WINEPREFIX"]);
        Assert.Equal(@"C:\Program Files\dotnet", request.Environment!["DOTNET_ROOT"]);
    }

    [Fact]
    public void Wine_KeepsTheAudioDriverForSound()
    {
        var request = WineEnvironment.BuildLaunchRequest(MacConfig(), gameArgs: new string[0], sound: true);

        Assert.Equal(new[] { "--dll", "version=n,b", "ancientkingdoms.exe" }, request.Arguments);
    }

    [Fact]
    public void Wine_AppendsExportArgs()
    {
        var request = WineEnvironment.BuildLaunchRequest(
            MacConfig(),
            gameArgs: new[] { "--export-data", "--export-screenshots" });

        Assert.Equal(
            new[]
            {
                "--dll", "version=n,b;winecoreaudio.drv=d",
                "ancientkingdoms.exe", "--export-data", "--export-screenshots",
            },
            request.Arguments);
    }

    [Fact]
    public void Wine_StartsAPrivateCopyInItsOwnBottleAndOnItsOwnPort()
    {
        var copy = MacConfig() with { WinePrefix = "/repo/.local/bottles/ak-private", HotReplEndpoint = "ws://127.0.0.1:18611" };

        var request = WineEnvironment.BuildLaunchRequest(copy, gameArgs: new string[0]);

        Assert.Equal("ak-private", request.Environment!["CX_BOTTLE"]);
        Assert.Equal("/repo/.local/bottles", request.Environment!["CX_BOTTLE_PATH"]);
        Assert.Equal("18611", request.Environment!["HOTREPL_PORT"]);
    }

    [Fact]
    public void LaunchRequest_RunsWineWithTheGameArguments()
    {
        var config = MacConfig();

        var request = WineEnvironment.BuildLaunchRequest(config, gameArgs: new[] { "--export-data" });

        Assert.Equal(config.WinePath, request.Program);
        Assert.Contains("--export-data", request.Arguments);
    }
}
