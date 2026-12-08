using HarmonyLib;
using Il2Cpp;
using Il2CppMirror;
using MelonLoader;
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

[assembly: MelonInfo(typeof(ResourceRespawner.ResourceRespawner), "ResourceRespawner", "0.1.0", "WoW_Much")]
[assembly: MelonGame("ancientpixels", "ancientkingdoms")]

namespace ResourceRespawner
{
    public class ResourceRespawner : MelonMod
    {
        // While Alt is held, markers follow their spots at this interval. Countdowns tick every frame.
        private const float RefreshSeconds = 0.5f;

        private static readonly Color COLOR_PLANT = new Color(0.518f, 0.8f, 0.086f, 1f);
        private static readonly Color COLOR_MINERAL = new Color(0.42f, 0.45f, 0.5f, 1f);
        private static readonly Color COLOR_RADIANT_SPARK = new Color(0.659f, 0.333f, 0.969f, 1f);
        private static readonly Color COLOR_CHEST = new Color(0.918f, 0.702f, 0.224f, 1f);
        private static readonly Color COLOR_OTHER = new Color(0.612f, 0.639f, 0.686f, 1f);

        // Every gathering spot, added as the game starts it. Searching the scene instead stalls the
        // game for about 45 ms. Destroyed spots are dropped on the next refresh.
        private static readonly List<GatherItem> gatherItems = new List<GatherItem>();

        private readonly Dictionary<IntPtr, RespawnMarker> respawnMarkers = new Dictionary<IntPtr, RespawnMarker>();
        private readonly List<IntPtr> expiredMarkers = new List<IntPtr>();
        private bool inWorld;
        private bool markersShown;
        private float nextRefresh;
        private int refreshCount;
        private bool reportedMissingNetworkManager;

        private class RespawnMarker
        {
            public GatherItem gatherItem;
            public GameObject markerObject;
            public TextMesh textComponent;
            public string label;
            public double respawnTime;
            public int shownSeconds = int.MinValue;
            public int refreshSeen;
        }

        [HarmonyPatch(typeof(GatherItem), nameof(GatherItem.Start))]
        private static class GatherItemStartPatch
        {
            private static void Postfix(GatherItem __instance) => gatherItems.Add(__instance);
        }

        public override void OnInitializeMelon()
        {
            LoggerInstance.Msg("ResourceRespawner initialized!");
            LoggerInstance.Msg("Hold Alt to show resource respawn markers, then left-click to respawn");
        }

        public override void OnSceneWasLoaded(int buildIndex, string sceneName)
        {
            if (sceneName == "World") inWorld = true;
        }

        public override void OnSceneWasUnloaded(int buildIndex, string sceneName)
        {
            if (sceneName == "World")
            {
                inWorld = false;
                markersShown = false;
            }

            // The scene took its spots and markers with it.
            gatherItems.RemoveAll(gatherItem => gatherItem == null);
            foreach (var pair in respawnMarkers)
            {
                if (pair.Value.markerObject == null) expiredMarkers.Add(pair.Key);
            }
            RemoveExpiredMarkers();
        }

        public override void OnUpdate()
        {
            if (!inWorld) return;

            var keyboard = Keyboard.current;
            bool altHeld = keyboard != null && (keyboard.leftAltKey.isPressed || keyboard.rightAltKey.isPressed);
            if (!altHeld)
            {
                if (markersShown) ShowMarkers(false);
                return;
            }

            var networkManager = NetworkManager.singleton?.TryCast<NetworkManagerMMO>();
            if (networkManager == null)
            {
                if (!reportedMissingNetworkManager)
                {
                    LoggerInstance.Error("NetworkManagerMMO not found, so server time is unknown. Cooldown markers are off.");
                    reportedMissingNetworkManager = true;
                }
                return;
            }
            double currentTime = NetworkTime.time + networkManager.offsetNetworkTime;

            if (!markersShown || Time.unscaledTime >= nextRefresh)
            {
                RefreshMarkers(currentTime);
                nextRefresh = Time.unscaledTime + RefreshSeconds;
            }
            if (!markersShown) ShowMarkers(true);
            UpdateMarkerText(currentTime);
            HandleMarkerClicks(currentTime);
        }

        private void RefreshMarkers(double currentTime)
        {
            refreshCount++;
            for (int i = gatherItems.Count - 1; i >= 0; i--)
            {
                var gatherItem = gatherItems[i];
                if (gatherItem == null)
                {
                    // The last spot was already visited, so it can fill the gap.
                    gatherItems[i] = gatherItems[gatherItems.Count - 1];
                    gatherItems.RemoveAt(gatherItems.Count - 1);
                    continue;
                }

                // A zone the player is not in is inactive, and its markers would stand where nobody looks.
                if (gatherItem.spawnReady || gatherItem.timeToReady <= currentTime || !gatherItem.gameObject.activeInHierarchy) continue;

                if (!respawnMarkers.TryGetValue(gatherItem.Pointer, out var marker))
                {
                    marker = CreateMarker(gatherItem);
                    respawnMarkers[gatherItem.Pointer] = marker;
                }
                marker.respawnTime = gatherItem.timeToReady;
                marker.markerObject.transform.position = gatherItem.transform.position;
                marker.refreshSeen = refreshCount;
            }

            foreach (var pair in respawnMarkers)
            {
                if (pair.Value.refreshSeen != refreshCount) expiredMarkers.Add(pair.Key);
            }
            RemoveExpiredMarkers();
        }

        private RespawnMarker CreateMarker(GatherItem gatherItem)
        {
            string name = string.IsNullOrEmpty(gatherItem.nameGatherItem)
                ? gatherItem.name.Replace("(Clone)", "").Trim()
                : gatherItem.nameGatherItem;

            string resourceType;
            Color textColor;

            if (gatherItem.isPlant)
            {
                resourceType = "Plant";
                textColor = COLOR_PLANT;
            }
            else if (gatherItem.isMineral)
            {
                resourceType = "Mineral";
                textColor = COLOR_MINERAL;
            }
            else if (gatherItem.isRadiantSpark)
            {
                resourceType = "Spark";
                textColor = COLOR_RADIANT_SPARK;
            }
            else if (gatherItem.isChest)
            {
                resourceType = "Chest";
                textColor = COLOR_CHEST;
            }
            else
            {
                resourceType = "Other";
                textColor = COLOR_OTHER;
            }

            GameObject markerObj = new GameObject($"ResourceRespawnMarker_{gatherItem.GetInstanceID()}");

            var textMesh = markerObj.AddComponent<TextMesh>();
            textMesh.fontSize = 20;
            textMesh.color = textColor;
            textMesh.anchor = TextAnchor.MiddleCenter;
            textMesh.alignment = TextAlignment.Center;
            textMesh.characterSize = 0.2f;

            var meshRenderer = markerObj.GetComponent<MeshRenderer>();
            if (meshRenderer != null)
            {
                meshRenderer.sortingOrder = 100;
            }

            var collider = markerObj.AddComponent<BoxCollider>();
            collider.size = new Vector3(4f, 1.2f, 0.1f);

            return new RespawnMarker
            {
                gatherItem = gatherItem,
                markerObject = markerObj,
                textComponent = textMesh,
                label = $"{name}\n{resourceType}"
            };
        }

        private void UpdateMarkerText(double currentTime)
        {
            foreach (var marker in respawnMarkers.Values)
            {
                double timeLeft = marker.respawnTime - currentTime;
                int seconds = timeLeft > 0 ? (int)timeLeft : -1;
                if (seconds == marker.shownSeconds) continue;

                marker.shownSeconds = seconds;
                marker.textComponent.text = seconds >= 0
                    ? $"{marker.label} - {seconds / 60:00}:{seconds % 60:00}"
                    : $"{marker.label} - Ready";
            }
        }

        private void ShowMarkers(bool show)
        {
            foreach (var marker in respawnMarkers.Values)
            {
                marker.markerObject.SetActive(show);
            }
            markersShown = show;
        }

        private void RemoveExpiredMarkers()
        {
            foreach (var id in expiredMarkers)
            {
                var markerObject = respawnMarkers[id].markerObject;
                if (markerObject != null)
                {
                    UnityEngine.Object.Destroy(markerObject);
                }
                respawnMarkers.Remove(id);
            }
            expiredMarkers.Clear();
        }

        private void HandleMarkerClicks(double currentTime)
        {
            var mouse = Mouse.current;
            if (mouse == null || !mouse.leftButton.wasPressedThisFrame) return;

            var mainCamera = Camera.main;
            if (mainCamera == null) return;

            Vector2 mousePos = mouse.position.ReadValue();
            Ray ray = mainCamera.ScreenPointToRay(new Vector3(mousePos.x, mousePos.y, 0));
            if (!Physics.Raycast(ray, out RaycastHit hit, 1000f)) return;

            foreach (var marker in respawnMarkers.Values)
            {
                if (marker.markerObject == hit.collider.gameObject)
                {
                    // timeToReady is a server-clock deadline. Backdating it makes the spot ready
                    // on the game's next check.
                    marker.gatherItem.NetworktimeToReady = currentTime - 1.0;
                    return;
                }
            }
        }
    }
}
