using System;
using System.IO;
using PocketCompendium.Core.Settings;
using Xunit;

namespace PocketCompendium.Tests.Core;

public sealed class DamagedSettingsTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("damaged-settings").FullName;

    private string Settings => Path.Combine(_folder, "MelonPreferences.cfg");

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    [Fact]
    public void A_file_that_parses_stays()
    {
        File.WriteAllText(Settings, "intact");

        Assert.Null(DamagedSettings.SetAside(Settings, file => File.ReadAllText(file)));
        Assert.Equal("intact", File.ReadAllText(Settings));
    }

    [Fact]
    public void A_file_that_cannot_be_read_stays()
    {
        File.WriteAllText(Settings, "held by another program");

        Assert.Null(DamagedSettings.SetAside(Settings, _ => throw new IOException("in use")));
        Assert.True(File.Exists(Settings));
    }

    [Fact]
    public void Every_damaged_file_is_kept_under_a_name_of_its_own()
    {
        File.WriteAllText(Settings, "first");
        Assert.Equal("MelonPreferences.cfg.damaged", DamagedSettings.SetAside(Settings, _ => throw new FormatException()));
        Assert.False(File.Exists(Settings));

        File.WriteAllText(Settings, "second");
        Assert.Equal("MelonPreferences.cfg.damaged2", DamagedSettings.SetAside(Settings, _ => throw new FormatException()));

        Assert.Equal("first", File.ReadAllText(Settings + ".damaged"));
        Assert.Equal("second", File.ReadAllText(Settings + ".damaged2"));
    }
}
