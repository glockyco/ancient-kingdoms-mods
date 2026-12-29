using HotRepl.Control;

namespace HotReplCommands
{
    /// <summary>
    /// Static command metadata. No game-assembly references; safe to compile in Unity-free tests.
    /// </summary>
    public static class HotReplCommandCatalog
    {
        public struct Entry
        {
            public string Name;
            public int Version;
            public ControlCommandKind Kind;
            public bool MutatesState;

            public Entry(string name, int version, ControlCommandKind kind, bool mutatesState)
            {
                Name = name;
                Version = version;
                Kind = kind;
                MutatesState = mutatesState;
            }
        }

        public static readonly Entry[] All = new[]
        {
            new Entry("compendium.preflight", 1, ControlCommandKind.Sync, false),
            new Entry("world.summary",        1, ControlCommandKind.Sync, false),
            new Entry("world.enter",          2, ControlCommandKind.Job,  true),
            new Entry("compendium.export",    1, ControlCommandKind.Job,         true),
            new Entry("game.quit",            1, ControlCommandKind.Sync, true),
            new Entry("game.useScratchDatabase", 1, ControlCommandKind.Sync, true),
            new Entry("capture.zoneShots",    2, ControlCommandKind.Job, true),
            new Entry("character.create",     1, ControlCommandKind.Job, true),
            new Entry("ui.pointer",           1, ControlCommandKind.Job, true),
            new Entry("pocketCompendium.status", 1, ControlCommandKind.Sync, false),
            new Entry("character.raiseLevel", 1, ControlCommandKind.Sync, true),
            new Entry("inventory.grant",      1, ControlCommandKind.Sync, true),
            new Entry("chambers.enter",       1, ControlCommandKind.Job, true),
            new Entry("chambers.state",       1, ControlCommandKind.Sync, false),
            new Entry("chambers.navigate",    1, ControlCommandKind.Job, true),
        };
    }
}
