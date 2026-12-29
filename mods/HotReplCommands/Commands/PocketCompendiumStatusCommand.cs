#nullable disable
extern alias PocketCompendiumMod;
using System.Linq;
using System.Runtime.CompilerServices;
using System.Threading;
using System.Threading.Tasks;
using HotRepl.Control;
using HotReplCommands.Dtos;
using MelonLoader;

namespace HotReplCommands.Commands
{
    /// <summary>
    /// Reports what works in Pocket Compendium, for a check against a new game version. The game can run
    /// without that mod, and its DLL is then missing, so only <see cref="Read"/> names its types. The
    /// runtime resolves them when it first calls that method.
    /// </summary>
    public sealed class PocketCompendiumStatusCommand : IControlCommandHandler<EmptyArgs, PocketCompendiumStatusResult>
    {
        private const string ModName = "Pocket Compendium";

        public string Name => "pocketCompendium.status";
        public int Version => 1;
        public ControlCommandKind Kind => ControlCommandKind.Sync;
        public bool MutatesState => false;

        public ValueTask<ControlCommandResult<PocketCompendiumStatusResult>> ExecuteAsync(
            ControlCommandContext<PocketCompendiumStatusResult> context, EmptyArgs args, CancellationToken cancellationToken)
        {
            var mod = MelonMod.RegisteredMelons.FirstOrDefault(melon => melon.Info.Name == ModName);
            if (mod == null)
                return new ValueTask<ControlCommandResult<PocketCompendiumStatusResult>>(
                    context.PreconditionFailed("pocketCompendiumMissing", "Pocket Compendium is not loaded. Run build-tool deploy."));

            return new ValueTask<ControlCommandResult<PocketCompendiumStatusResult>>(ControlCommandResult.Ok(Read(mod)));
        }

        // Loops instead of lambdas, because the compiler keeps a lambda in a field of its type, and
        // MelonLoader reads the types of all fields when it loads this mod.
        [MethodImpl(MethodImplOptions.NoInlining)]
        private static PocketCompendiumStatusResult Read(MelonMod mod)
        {
            var status = ((PocketCompendiumMod::PocketCompendium.PocketCompendiumMod)mod).Status();
            var result = new PocketCompendiumStatusResult
            {
                Version = status.Version,
                ErrorCount = status.ErrorCount,
                Tracker = new PocketCompendiumStatusResult.TrackerEntry
                {
                    Ready = status.Tracker.Ready,
                    Failed = status.Tracker.Failed,
                    Exact = status.Tracker.Exact,
                    Version = status.Tracker.Version,
                    Session = status.Tracker.Session,
                    MonsterCount = status.Tracker.MonsterCount,
                },
            };
            result.HooksApplied.AddRange(status.HooksApplied);
            result.HooksLost.AddRange(status.HooksLost);
            foreach (var feature in status.Features)
                result.Features.Add(new PocketCompendiumStatusResult.FeatureEntry
                {
                    Id = feature.Id,
                    Title = feature.Title,
                    SwitchedOn = feature.SwitchedOn,
                    Running = feature.Running,
                    Failed = feature.Failed,
                });
            foreach (var part in status.FrameParts)
                result.FrameParts.Add(new PocketCompendiumStatusResult.FramePartEntry { Title = part.Title, Failed = part.Failed });
            foreach (var anchor in status.Anchors)
                result.Anchors.Add(new PocketCompendiumStatusResult.AnchorEntry { Name = anchor.Name, Found = anchor.Found });
            return result;
        }
    }
}
