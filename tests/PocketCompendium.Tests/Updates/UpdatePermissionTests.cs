using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using AncientKingdomsMods.Shared.Updates;
using Xunit;

namespace PocketCompendium.Tests.Updates;

/// <summary>Players are promised that Pocket Compendium contacts nothing before they answer.</summary>
public sealed class UpdatePermissionTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("pc-permission-").FullName;

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    private sealed class CountingSite : HttpMessageHandler
    {
        public int Requests { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Requests++;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.NotFound));
        }
    }

    // What a start does with the settings file it finds: read the answer, then ask the website for the list.
    private async Task<int> RequestsWith(string? settings)
    {
        string path = Path.Combine(_folder, "settings.json");
        if (settings != null) await File.WriteAllTextAsync(path, settings, TestContext.Current.CancellationToken);
        var answer = UpdateSettings.Load(path).Answer;
        using var site = new CountingSite();
        try
        {
            using var client = new UpdateClient(answer, "https://example.test", "", site);
            await client.FetchListAsync(TestContext.Current.CancellationToken);
        }
        catch (InvalidOperationException) when (!answer.AllowsContact()) { }
        catch (UpdateException) when (answer.AllowsContact()) { }
        return site.Requests;
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("""{ "lastVersion": "1.8.4" }""")]
    [InlineData("""{ "answer": null }""")]
    [InlineData("""{ "answer": "sometimes" }""")]
    [InlineData("""{ "answer": 1 }""")]
    [InlineData("""{ "answer": "1" }""")]
    [InlineData("""{ "answer": "7" }""")]
    [InlineData("""{ "answer": "install, tell" }""")]
    [InlineData("""{ "answer": "off" }""")]
    public async Task Without_a_yes_nothing_is_contacted(string? settings) => Assert.Equal(0, await RequestsWith(settings));

    [Theory]
    [InlineData("""{ "answer": "tell" }""")]
    [InlineData("""{ "answer": "install" }""")]
    public async Task With_a_yes_the_website_is_asked(string settings) => Assert.NotEqual(0, await RequestsWith(settings));

    [Fact]
    public void An_unknown_answer_permits_nothing()
    {
        UpdateAnswer? unknown = (UpdateAnswer)7;

        Assert.False(unknown.AllowsContact());
        Assert.False(unknown.AllowsInstalling());
    }

    [Fact]
    public void Only_the_install_answer_installs_without_a_click()
    {
        Assert.True(((UpdateAnswer?)UpdateAnswer.Install).AllowsInstalling());
        Assert.False(((UpdateAnswer?)UpdateAnswer.Tell).AllowsInstalling());
        Assert.False(((UpdateAnswer?)UpdateAnswer.Off).AllowsInstalling());
        Assert.False(((UpdateAnswer?)null).AllowsInstalling());
    }
}
