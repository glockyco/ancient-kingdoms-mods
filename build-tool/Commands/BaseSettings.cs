using System.ComponentModel;
using Spectre.Console.Cli;

namespace BuildTool.Commands;

public class BaseSettings : CommandSettings
{
    [CommandOption("--json")]
    [Description("Emit machine-readable JSON envelope on stdout (stderr on failure).")]
    public bool Json { get; set; }
}
