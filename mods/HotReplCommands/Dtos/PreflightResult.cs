#nullable disable
using Newtonsoft.Json;

namespace HotReplCommands.Dtos
{
    public sealed class PreflightResult
    {
        [JsonProperty("screenshotDirExists",  Required = Required.Always)] public bool ScreenshotDirExists { get; set; }
        [JsonProperty("mapScreenshotterFound",Required = Required.Always)] public bool MapScreenshotterFound { get; set; }
        [JsonProperty("scene",                Required = Required.AllowNull)] public string Scene { get; set; }
        [JsonProperty("localPlayerReady",     Required = Required.Always)] public bool LocalPlayerReady { get; set; }
    }
}
