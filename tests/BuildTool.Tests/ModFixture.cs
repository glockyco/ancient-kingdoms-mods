using System.IO;

namespace BuildTool.Tests;

internal static class ModFixture
{
    /// <summary>This test assembly, which carries a MelonInfo attribute naming 2.3.4 and so stands in for a built mod.</summary>
    public static string BuiltMod => typeof(ModFixture).Assembly.Location;

    public static void WriteRegistry(string root, string project, string id, string name, string releasesJson = "null")
    {
        var websiteDir = Path.Combine(root, "website");
        Directory.CreateDirectory(websiteDir);
        File.WriteAllText(
            Path.Combine(websiteDir, "mod-downloads.json"),
            $$"""
            {
              "schemaVersion": 1,
              "mods": [
                {
                  "id": "{{id}}",
                  "project": "{{project}}",
                  "name": "{{name}}",
                  "description": "Test description.",
                  "releases": {{releasesJson}}
                }
              ]
            }
            """);
    }
}
