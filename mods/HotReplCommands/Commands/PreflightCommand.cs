using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using HotRepl.Control;
using HotReplCommands.Dtos;
using Il2Cpp;
using MelonLoader;

namespace HotReplCommands.Commands
{
    public sealed class PreflightCommand : IControlCommandHandler<EmptyArgs, PreflightResult>
    {
        private readonly string _exportDir;
        private readonly string _screenshotDir;

        public PreflightCommand(string exportDir, string screenshotDir)
        {
            _exportDir = exportDir;
            _screenshotDir = screenshotDir;
        }

        public string Name => "compendium.preflight";
        public int Version => 1;
        public ControlCommandKind Kind => ControlCommandKind.Sync;
        public bool MutatesState => false;

        public ValueTask<ControlCommandResult<PreflightResult>> ExecuteAsync(
            ControlCommandContext<PreflightResult> context, EmptyArgs args, CancellationToken cancellationToken)
        {
            var dataExporter = MelonMod.RegisteredMelons
                .OfType<DataExporter.DataExporter>()
                .FirstOrDefault();
            var mapScreenshotter = MelonMod.RegisteredMelons
                .OfType<MapScreenshotter.MapScreenshotter>()
                .FirstOrDefault();

            // The export enters the world itself, and asks for MapScreenshotter only with screenshots.
            if (dataExporter == null)
                return Failed(context, "dataExporterMissing", "DataExporter is not loaded. Run build-tool deploy.");
            if (!Directory.Exists(_exportDir))
                return Failed(context, "exportDirMissing", $"The export folder does not exist: {_exportDir}. Run build-tool setup.");

            var result = new PreflightResult
            {
                ScreenshotDirExists = Directory.Exists(_screenshotDir),
                MapScreenshotterFound = mapScreenshotter != null,
                Scene = UnityEngine.SceneManagement.SceneManager.GetActiveScene().name,
                LocalPlayerReady = Il2CppMirror.NetworkClient.localPlayer != null,
            };

            return new ValueTask<ControlCommandResult<PreflightResult>>(
                ControlCommandResult.Ok(result));
        }

        private static ValueTask<ControlCommandResult<PreflightResult>> Failed(
            ControlCommandContext<PreflightResult> context, string code, string message) =>
            new(context.PreconditionFailed(code, message));
    }
}
