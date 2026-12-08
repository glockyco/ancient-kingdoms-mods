using Il2Cpp;
using Il2CppMirror;
using MelonLoader;
using UnityEngine;
using UnityEngine.InputSystem;

[assembly: MelonInfo(typeof(Respawner.Respawner), "Respawner", "0.1.0", "WoW_Much")]
[assembly: MelonGame("ancientpixels", "ancientkingdoms")]

namespace Respawner;

/// <summary>
/// While Alt is held, marks the dead monsters and the gathering spots that wait to respawn around
/// the screen with the time left. Clicking a marker makes its subject ready.
/// </summary>
public sealed class Respawner : MelonMod
{
    // While Alt is held, markers follow their subjects at this interval. Countdowns tick every frame.
    private const float RefreshSeconds = 0.5f;

    internal static readonly MonsterSubjects Monsters = new();
    internal static readonly SpotSubjects Spots = new();

    private readonly Markers markers = new();
    private bool inWorld;
    private float nextRefresh;
    private bool reportedMissingNetworkManager;

    public override void OnInitializeMelon()
    {
        LoggerInstance.Msg("Hold Alt to show respawn markers, then left-click a marker to respawn its monster or spot");
    }

    public override void OnSceneWasLoaded(int buildIndex, string sceneName)
    {
        if (sceneName != "World") return;

        inWorld = true;
        Marker.WarmUp();
    }

    public override void OnSceneWasUnloaded(int buildIndex, string sceneName)
    {
        Monsters.DropDestroyed();
        Spots.DropDestroyed();
        markers.DropDestroyed();
        if (sceneName != "World") return;

        inWorld = false;
        markers.Show(false);
    }

    public override void OnUpdate()
    {
        if (!inWorld) return;

        var keyboard = Keyboard.current;
        bool altHeld = keyboard != null && (keyboard.leftAltKey.isPressed || keyboard.rightAltKey.isPressed);
        if (!altHeld)
        {
            if (markers.Shown) markers.Show(false);
            return;
        }

        var player = Player.localPlayer;
        if (player == null) return;

        var networkManager = NetworkManager.singleton?.TryCast<NetworkManagerMMO>();
        if (networkManager == null)
        {
            if (!reportedMissingNetworkManager)
            {
                LoggerInstance.Error("NetworkManagerMMO not found, so server time is unknown. Respawn markers are off.");
                reportedMissingNetworkManager = true;
            }
            return;
        }
        double now = networkManager.getServerTimeCorrected();

        if (!markers.Shown || Time.unscaledTime >= nextRefresh)
        {
            Refresh(now, player);
            nextRefresh = Time.unscaledTime + RefreshSeconds;
        }
        if (!markers.Shown) markers.Show(true);
        markers.UpdateTexts(now);
        HandleClick(now);
    }

    private void Refresh(double now, Player player)
    {
        var area = AreaAroundView(Camera.main, player.speed * RefreshSeconds);
        markers.BeginRefresh();
        Monsters.Refresh(markers, now, area);
        Spots.Refresh(markers, now, area);
        markers.EndRefresh();
    }

    // The camera's view, grown by how far the player moves until the next refresh, so a marker is
    // there by the time its subject scrolls into view.
    private static Rect AreaAroundView(Camera camera, float margin)
    {
        float height = camera.orthographicSize * 2f + margin * 2f;
        float width = camera.orthographicSize * 2f * camera.aspect + margin * 2f;
        Vector2 centre = camera.transform.position;
        return new Rect(centre.x - width / 2f, centre.y - height / 2f, width, height);
    }

    private void HandleClick(double now)
    {
        var mouse = Mouse.current;
        // The game keeps its own world clicks off its windows by the same flag, so a click on the
        // map, such as MapTeleporter's, makes nothing ready.
        if (mouse == null || !mouse.leftButton.wasPressedThisFrame || GameManager.isPointerOverUI) return;

        Vector2 pointer = mouse.position.ReadValue();
        Ray ray = Camera.main.ScreenPointToRay(pointer);
        if (Physics.Raycast(ray, out RaycastHit hit, 1000f) && markers.TryHit(hit.collider.gameObject, out var marker))
        {
            marker.MakeReady(now);
        }
    }
}
