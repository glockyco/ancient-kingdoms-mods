#nullable disable
using System.Collections.Generic;
using Newtonsoft.Json;

namespace HotReplCommands.Dtos
{
    /// <summary>What works in Pocket Compendium in this session.</summary>
    public sealed class PocketCompendiumStatusResult
    {
        [JsonProperty("version",      Required = Required.Always)] public string Version { get; set; }
        [JsonProperty("features",     Required = Required.Always)] public List<FeatureEntry> Features { get; set; } = new();
        [JsonProperty("frameParts",   Required = Required.Always)] public List<FramePartEntry> FrameParts { get; set; } = new();
        [JsonProperty("hooksApplied", Required = Required.Always)] public List<string> HooksApplied { get; set; } = new();
        [JsonProperty("hooksLost",    Required = Required.Always)] public List<string> HooksLost { get; set; } = new();
        [JsonProperty("tracker",      Required = Required.Always)] public TrackerEntry Tracker { get; set; }

        /// <summary>Every error the mod logged since the game started.</summary>
        [JsonProperty("errorCount",   Required = Required.Always)] public int ErrorCount { get; set; }

        [JsonProperty("anchors",      Required = Required.Always)] public List<AnchorEntry> Anchors { get; set; } = new();

        public sealed class FeatureEntry
        {
            [JsonProperty("id",         Required = Required.Always)] public string Id { get; set; }
            [JsonProperty("title",      Required = Required.Always)] public string Title { get; set; }

            /// <summary>The player's switch. A feature that is switched on runs unless it failed.</summary>
            [JsonProperty("switchedOn", Required = Required.Always)] public bool SwitchedOn { get; set; }

            [JsonProperty("running",    Required = Required.Always)] public bool Running { get; set; }
            [JsonProperty("failed",     Required = Required.Always)] public bool Failed { get; set; }
        }

        /// <summary>A shared step that runs every frame beside the features, such as the tooltip.</summary>
        public sealed class FramePartEntry
        {
            [JsonProperty("title",  Required = Required.Always)] public string Title { get; set; }
            [JsonProperty("failed", Required = Required.Always)] public bool Failed { get; set; }
        }

        public sealed class TrackerEntry
        {
            [JsonProperty("ready",        Required = Required.Always)] public bool Ready { get; set; }
            [JsonProperty("failed",       Required = Required.Always)] public bool Failed { get; set; }

            /// <summary>Whether states are exact, as in the player's own world, rather than estimated.</summary>
            [JsonProperty("exact",        Required = Required.Always)] public bool Exact { get; set; }

            /// <summary>Rises with every refresh, twice a second.</summary>
            [JsonProperty("version",      Required = Required.Always)] public int Version { get; set; }

            /// <summary>Rises with every world entered.</summary>
            [JsonProperty("session",      Required = Required.Always)] public int Session { get; set; }

            [JsonProperty("monsterCount", Required = Required.Always)] public int MonsterCount { get; set; }
        }

        /// <summary>An object of the game's interface that the mod looks up by name.</summary>
        public sealed class AnchorEntry
        {
            [JsonProperty("name",  Required = Required.Always)] public string Name { get; set; }

            /// <summary>Null while the window that holds the object isn't there, such as outside a world.</summary>
            [JsonProperty("found", Required = Required.AllowNull)] public bool? Found { get; set; }
        }
    }
}
