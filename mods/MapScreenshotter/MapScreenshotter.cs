using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using MelonLoader;
using Newtonsoft.Json;
using UnityEngine;
using UnityEngine.InputSystem;

[assembly: MelonInfo(typeof(MapScreenshotter.MapScreenshotter), "MapScreenshotter", "0.1.0", "WoW_Much")]
[assembly: MelonGame("ancientpixels", "ancientkingdoms")]

namespace MapScreenshotter;

public class ScreenshotResult
{
    public bool Ok { get; set; }
    public string MetadataPath { get; set; }
    public int TileCount { get; set; }
    public string ErrorMessage { get; set; }
}

public class MapScreenshotter : MelonMod
{
    private bool _isCapturing;
    private ScreenshotResult _lastResult;

    public bool IsCapturing => _isCapturing;
    public ScreenshotResult LastResult => _lastResult;

    public override void OnInitializeMelon()
    {
        LoggerInstance.Msg("MapScreenshotter initialized");
        LoggerInstance.Msg($"Screenshot output path: {ScreenshotConfig.ScreenshotPath}");
    }

    public override void OnUpdate()
    {
        // Shift+F10 to start screenshot capture
        var keyboard = Keyboard.current;
        if (keyboard == null) return;

        if ((keyboard.leftShiftKey.isPressed || keyboard.rightShiftKey.isPressed) &&
            keyboard.f10Key.wasPressedThisFrame)
        {
            StartScreenshotCapture();
        }
    }

    public bool StartScreenshotCapture()
    {
        if (_isCapturing)
        {
            LoggerInstance.Warning("Screenshot capture already in progress — concurrent start rejected.");
            return false;
        }

        var player = Il2Cpp.Player.localPlayer;
        if (player == null)
        {
            LoggerInstance.Error("No local player found - cannot capture screenshots");
            return false;
        }

        LoggerInstance.Msg("Starting screenshot capture of entire world map...");
        _isCapturing = true;

        MelonCoroutines.Start(Guarded(Capture(player)));
        return true;
    }

    private void OnCaptureComplete(string metadataPath, int tileCount)
    {
        _isCapturing = false;
        _lastResult = new ScreenshotResult { Ok = true, MetadataPath = metadataPath, TileCount = tileCount };
        LoggerInstance.Msg($"Screenshot capture complete! {tileCount} tiles -> {metadataPath}");
    }

    private void OnCaptureError(string error)
    {
        _isCapturing = false;
        _lastResult = new ScreenshotResult { Ok = false, ErrorMessage = error };
        LoggerInstance.Error($"Screenshot capture failed: {error}");
    }

    // Drives the capture, so that an exception in it ends as a failed result with its cause instead
    // of leaving the capture marked as running.
    private IEnumerator Guarded(IEnumerator capture)
    {
        using var cleanup = capture as IDisposable;
        while (true)
        {
            object current;
            try
            {
                if (!capture.MoveNext()) yield break;
                current = capture.Current;
            }
            catch (Exception ex)
            {
                OnCaptureError($"{ex.GetType().Name}: {ex.Message}");
                yield break;
            }

            yield return current;
        }
    }

    private static void Activate(GameObject target, List<GameObject> activated)
    {
        if (target == null || target.activeSelf) return;
        target.SetActive(true);
        activated.Add(target);
    }

    private IEnumerator Capture(Il2Cpp.Player player)
    {
        var metadata = new ScreenshotMetadata
        {
            timestamp = DateTime.UtcNow.ToString("o"),
            screenshots = new List<ScreenshotInfo>()
        };

        // Get all zones
        LoggerInstance.Msg("Loading zone list...");
        var zones = Il2Cpp.ZoneInfo.zones;
        if (zones == null)
        {
            OnCaptureError("Could not access ZoneInfo.zones");
            yield break;
        }

        // Create output directory
        var outputDir = ScreenshotConfig.ScreenshotPath;
        Directory.CreateDirectory(outputDir);

        // Count all zones (including dungeons)
        var totalZones = 0;
        foreach (var kvp in zones)
        {
            if (kvp.Value != null)
                totalZones++;
        }

        LoggerInstance.Msg($"Found {totalZones} zones");

        var totalScreenshots = 0;

        // Store original player position and time scale
        var originalPlayerPosition = player.transform.position;
        var originalTimeScale = Time.timeScale;

        LoggerInstance.Msg($"Original player pos: {originalPlayerPosition}");

        // Setup for screenshot capture
        const int renderTextureSize = 1024;  // Reduced from 2048 to avoid rendering issues
        const float tileWorldSize = 200f;
        var cameraDepth = -50f; // Position camera 50 units behind the XY plane

        // Get main camera to copy its culling mask settings
        var mainCamera = Camera.main;

        GameObject cameraObj = null;
        RenderTexture renderTexture = null;
        Texture2D texture2D = null;
        var activated = new List<GameObject>();
        var hidden = new List<GameObject>();
        try
        {
            // Create a dedicated screenshot camera instead of using main camera
            cameraObj = new GameObject("ScreenshotCamera");
            var screenshotCamera = cameraObj.AddComponent<Camera>();
            screenshotCamera.orthographic = true;
            screenshotCamera.orthographicSize = tileWorldSize / 2f;
            screenshotCamera.aspect = 1.0f; // Square aspect ratio for square tiles
            screenshotCamera.nearClipPlane = 0.1f;
            screenshotCamera.farClipPlane = 1000f;
            screenshotCamera.clearFlags = CameraClearFlags.SolidColor;
            screenshotCamera.backgroundColor = Color.black;

            // Copy culling mask from main camera to render same layers
            if (mainCamera != null)
            {
                screenshotCamera.cullingMask = mainCamera.cullingMask;
                LoggerInstance.Msg($"Copied culling mask from main camera: {screenshotCamera.cullingMask}");
            }
            else
            {
                // Render everything except UI layer (layer 5)
                screenshotCamera.cullingMask = ~(1 << 5);
                LoggerInstance.Msg($"Main camera not found, using default culling mask: {screenshotCamera.cullingMask}");
            }

            renderTexture = new RenderTexture(renderTextureSize, renderTextureSize, 24);
            texture2D = new Texture2D(renderTextureSize, renderTextureSize, TextureFormat.RGB24, false);
            screenshotCamera.targetTexture = renderTexture;

            LoggerInstance.Msg($"Created screenshot camera: depth={cameraDepth}, orthoSize={tileWorldSize / 2f}, near={screenshotCamera.nearClipPlane}, far={screenshotCamera.farClipPlane}");

            // Disable player to stop its Update from overwriting light settings
            player.gameObject.SetActive(false);

            // Force consistent daytime lighting for screenshots
            Il2Cpp.EnviromentSystem.singleton.globalLight.intensity = 1.0f;
            Il2Cpp.EnviromentSystem.singleton.globalLight.color = Color.white;
            LoggerInstance.Msg("Set lighting to full daylight (intensity=1.0)");

            // Get all zone GameObjects from ZoneInfo.singleton and activate them all
            var zoneInfo = Il2Cpp.ZoneInfo.singleton;
            if (zoneInfo == null)
            {
                OnCaptureError("ZoneInfo.singleton is null");
                yield break;
            }

            var fullZones = zoneInfo.fullZones;
            if (fullZones == null || fullZones.Count == 0)
            {
                OnCaptureError("ZoneInfo.singleton.fullZones is null or empty");
                yield break;
            }

            var staticEnvironment = zoneInfo.staticEnviroment;
            LoggerInstance.Msg($"Found {fullZones.Count} zone GameObjects in ZoneInfo.fullZones");
            LoggerInstance.Msg($"Found {staticEnvironment?.Count ?? 0} static environment GameObjects");

            LoggerInstance.Msg("Activating all zones and environments...");
            for (int i = 0; i < fullZones.Count; i++)
            {
                Activate(fullZones[i], activated);
                if (staticEnvironment != null && i < staticEnvironment.Count)
                    Activate(staticEnvironment[i], activated);
            }

            // Wait for everything to activate
            yield return new WaitForEndOfFrame();
            LoggerInstance.Msg("All zones and environments activated");

            // Hide entities AFTER all zones are activated (so we catch monsters in all zones)
            hidden.AddRange(HideEntities());

            float boundsMinX = -880f;
            float boundsMaxX = 900f;
            float boundsMinY = -740f;
            float boundsMaxY = 1300f;

            LoggerInstance.Msg($"Using world bounds:");
            LoggerInstance.Msg($"  X[{boundsMinX:F1}, {boundsMaxX:F1}] Y[{boundsMinY:F1}, {boundsMaxY:F1}]");
            LoggerInstance.Msg($"  World size: {boundsMaxX - boundsMinX:F1} x {boundsMaxY - boundsMinY:F1}");

            // Calculate screenshot grid for entire world
            var worldWidth = boundsMaxX - boundsMinX;
            var worldHeight = boundsMaxY - boundsMinY;
            var tilesX = Mathf.CeilToInt(worldWidth / tileWorldSize);
            var tilesZ = Mathf.CeilToInt(worldHeight / tileWorldSize);

            LoggerInstance.Msg($"Screenshot grid: {tilesX}x{tilesZ} = {tilesX * tilesZ} tiles");

            // Capture screenshots for entire world
            for (int z = 0; z < tilesZ; z++)
            {
                for (int x = 0; x < tilesX; x++)
                {
                    var worldX = boundsMinX + (x * tileWorldSize) + (tileWorldSize / 2f);
                    var worldY = boundsMinY + (z * tileWorldSize) + (tileWorldSize / 2f);

                    // Position camera at screenshot location
                    screenshotCamera.transform.position = new Vector3(worldX, worldY, cameraDepth);
                    screenshotCamera.transform.rotation = Quaternion.Euler(0f, 0f, 0f);

                    // Log every 50th screenshot or first/last
                    bool shouldLog = (totalScreenshots % 50 == 0) || (x == 0 && z == 0) || (x == tilesX - 1 && z == tilesZ - 1);
                    if (shouldLog)
                    {
                        LoggerInstance.Msg($"Screenshot [{totalScreenshots + 1}/{tilesX * tilesZ}] at world ({worldX:F1}, {worldY:F1})");
                    }

                    // Clear the render texture first
                    RenderTexture.active = renderTexture;
                    GL.Clear(true, true, Color.black);
                    RenderTexture.active = null;

                    // Wait one frame then render
                    yield return new WaitForEndOfFrame();

                    // Render the camera to the texture
                    screenshotCamera.targetTexture = renderTexture;
                    screenshotCamera.Render();

                    // Read pixels from render texture
                    RenderTexture.active = renderTexture;
                    texture2D.ReadPixels(new Rect(0, 0, renderTextureSize, renderTextureSize), 0, 0);
                    texture2D.Apply();
                    RenderTexture.active = null;

                    var filename = $"world_x{x:D3}_y{z:D3}.png";
                    var filepath = Path.Combine(outputDir, filename);
                    var bytes = ImageConversion.EncodeToPNG(texture2D);
                    File.WriteAllBytes(filepath, bytes);

                    metadata.screenshots.Add(new ScreenshotInfo
                    {
                        file = filename,
                        world_position = new WorldPosition { x = worldX, z = worldY },
                        coverage = new Coverage { width = tileWorldSize, height = tileWorldSize }
                    });

                    totalScreenshots++;
                }
            }

            LoggerInstance.Msg($"Captured {totalScreenshots} screenshots");
        }
        finally
        {
            // Also after an error, so that the game stays playable and another capture can start.
            RenderTexture.active = null;
            ShowEntities(hidden);
            foreach (var zone in activated)
                if (zone != null) zone.SetActive(false);
            if (cameraObj != null) UnityEngine.Object.Destroy(cameraObj);
            if (renderTexture != null)
            {
                renderTexture.Release();
                UnityEngine.Object.Destroy(renderTexture);
            }
            if (texture2D != null) UnityEngine.Object.Destroy(texture2D);
            Time.timeScale = originalTimeScale;
            if (player != null)
            {
                player.transform.position = originalPlayerPosition;
                player.gameObject.SetActive(true);
            }
        }

        // Calculate overall world bounds from screenshot positions
        var overallBounds = new WorldBounds
        {
            min_x = float.MaxValue,
            max_x = float.MinValue,
            min_z = float.MaxValue,
            max_z = float.MinValue
        };

        foreach (var screenshot in metadata.screenshots)
        {
            var pos = screenshot.world_position;
            var coverage = screenshot.coverage;

            float minX = pos.x - coverage.width / 2;
            float maxX = pos.x + coverage.width / 2;
            float minZ = pos.z - coverage.height / 2;
            float maxZ = pos.z + coverage.height / 2;

            if (minX < overallBounds.min_x) overallBounds.min_x = minX;
            if (maxX > overallBounds.max_x) overallBounds.max_x = maxX;
            if (minZ < overallBounds.min_z) overallBounds.min_z = minZ;
            if (maxZ > overallBounds.max_z) overallBounds.max_z = maxZ;
        }

        // Save metadata
        metadata.tile_resolution = renderTextureSize;
        metadata.world_bounds = overallBounds;

        var metadataPath = Path.Combine(outputDir, "metadata.json");
        var json = JsonConvert.SerializeObject(metadata, Formatting.Indented);
        File.WriteAllText(metadataPath, json);

        LoggerInstance.Msg($"=== Complete! ===");
        LoggerInstance.Msg($"Captured {totalScreenshots} screenshots");
        LoggerInstance.Msg($"Metadata saved to: {metadataPath}");
        OnCaptureComplete(metadataPath, totalScreenshots);
    }

    /// <summary>
    /// Deactivates every active monster, NPC, and gather item and returns them, so that
    /// <see cref="ShowEntities"/> can reactivate exactly these. FindObjectsOfType skips
    /// inactive objects, so they cannot be found again by searching.
    /// </summary>
    private List<GameObject> HideEntities()
    {
        var hidden = new List<GameObject>();
        var monsterCount = HideAll<Il2Cpp.Monster>(hidden);
        var npcCount = HideAll<Il2Cpp.Npc>(hidden);
        var gatherCount = HideAll<Il2Cpp.GatherItem>(hidden);
        LoggerInstance.Msg($"Hidden: {monsterCount} monsters, {npcCount} NPCs, {gatherCount} gather items");
        return hidden;
    }

    private static int HideAll<T>(List<GameObject> hidden) where T : Component
    {
        var count = 0;
        foreach (var obj in GameObject.FindObjectsOfType(Il2CppInterop.Runtime.Il2CppType.Of<T>()))
        {
            var gameObject = obj.TryCast<T>()?.gameObject;
            if (gameObject == null || !gameObject.activeSelf) continue;
            gameObject.SetActive(false);
            hidden.Add(gameObject);
            count++;
        }
        return count;
    }

    private void ShowEntities(List<GameObject> hidden)
    {
        var restored = 0;
        foreach (var gameObject in hidden)
        {
            // An entity destroyed during the capture, such as a despawned monster, stays gone.
            if (gameObject == null) continue;
            gameObject.SetActive(true);
            restored++;
        }
        LoggerInstance.Msg($"Restored {restored} of {hidden.Count} hidden entities");
    }

    // Metadata classes for JSON export
    public class ScreenshotMetadata
    {
        public string timestamp { get; set; }
        public int tile_resolution { get; set; }
        public WorldBounds world_bounds { get; set; }
        public List<ScreenshotInfo> screenshots { get; set; }
    }

    public class WorldBounds
    {
        public float min_x { get; set; }
        public float max_x { get; set; }
        public float min_z { get; set; }
        public float max_z { get; set; }
    }

    public class ScreenshotInfo
    {
        public string file { get; set; }
        public WorldPosition world_position { get; set; }
        public Coverage coverage { get; set; }
    }

    public class WorldPosition
    {
        public float x { get; set; }
        public float z { get; set; }
    }

    public class Coverage
    {
        public float width { get; set; }
        public float height { get; set; }
    }
}
