using System.Linq;
using BuildTool.Commands;
using Spectre.Console.Cli;
using Xunit;

namespace BuildTool.Tests;

/// <summary>
/// Named rather than counted: adding a verb must state what it is, because the documented
/// workflow and the release gate both address these by name.
/// </summary>
public class CommandRegistrationTests
{
    [Fact]
    public void CatalogExposesExactlyTheDocumentedVerbs()
        => Assert.Equal(
            new[]
            {
                "build",
                "build-release",
                "check-mod",
                "deploy",
                "deploy-host",
                "export",
                "launch",
                "package-loader",
                "publish-mods",
                "setup",
                "update",
                "update-key",
                "update-references",
            },
            CommandCatalog.All.Select(e => e.Verb).OrderBy(v => v).ToArray());

    [Fact]
    public void EveryVerbIsUnique()
    {
        var verbs = CommandCatalog.All.Select(e => e.Verb).ToList();

        Assert.Equal(verbs.Count, verbs.Distinct().Count());
    }

    [Fact]
    public void EveryVerbCarriesADescription()
    {
        foreach (var entry in CommandCatalog.All)
            Assert.False(string.IsNullOrWhiteSpace(entry.Description), entry.Verb);
    }

    [Fact]
    public void RegisteringTheCatalogConfiguresAnApplication()
    {
        // Exercises the same registration the application uses, so a verb that cannot be
        // registered fails here rather than at startup.
        var app = new CommandApp();

        app.Configure(config =>
        {
            config.SetApplicationName("build-tool");
            CommandCatalog.RegisterAll(config);
        });

        Assert.Equal(0, app.Run(new[] { "--help" }, TestContext.Current.CancellationToken));
    }

    [Theory]
    [InlineData("build")]
    [InlineData("build-release")]
    [InlineData("check-mod")]
    [InlineData("deploy")]
    [InlineData("deploy-host")]
    [InlineData("export")]
    [InlineData("launch")]
    [InlineData("package-loader")]
    [InlineData("publish-mods")]
    [InlineData("setup")]
    [InlineData("update")]
    [InlineData("update-key")]
    [InlineData("update-references")]
    public void AKnownVerbIsAcceptedByTheConfiguredApplication(string verb)
    {
        var app = new CommandApp();
        app.Configure(CommandCatalog.RegisterAll);

        // A registered verb reaches its own help rather than failing to parse.
        Assert.Equal(0, app.Run(new[] { verb, "--help" }, TestContext.Current.CancellationToken));
    }
}
