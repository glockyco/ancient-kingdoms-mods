using DataExporter;
using Xunit;

namespace DataExporter.Tests;

/// <summary>
/// The rule that turns a game asset name into an exported identifier. Anything resolving an
/// exported identifier back to a game asset applies this same rule, so a change here changes
/// what a stored fixture resolves to.
/// </summary>
public class GameIdsTests
{
    [Theory]
    [InlineData("Rusty Sword", "rusty_sword")]
    [InlineData("Guard Break", "guard_break")]
    [InlineData("Hunter's Sigil", "hunters_sigil")]
    [InlineData("Glacial Bind (M)", "glacial_bind_m")]
    [InlineData("already_an_id", "already_an_id")]
    [InlineData("Keeps-Hyphens", "keeps-hyphens")]
    public void SanitizeDerivesTheExportedIdentifier(string assetName, string expected)
        => Assert.Equal(expected, GameIds.Sanitize(assetName));

    [Theory]
    [InlineData("")]
    [InlineData(null)]
    public void SanitizePassesThroughNothing(string? input)
        => Assert.Equal(input, GameIds.Sanitize(input!));
}
