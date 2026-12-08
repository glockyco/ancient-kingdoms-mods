using HarmonyLib;
using Il2Cpp;
using Il2CppMirror;
using MelonLoader;
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

[assembly: MelonInfo(typeof(MonsterRespawner.MonsterRespawner), "MonsterRespawner", "0.1.0", "WoW_Much")]
[assembly: MelonGame("ancientpixels", "ancientkingdoms")]

namespace MonsterRespawner
{
    public class MonsterRespawner : MelonMod
    {
        // While Alt is held, markers follow their monsters at this interval. Countdowns tick every frame.
        private const float RefreshSeconds = 0.5f;

        private static readonly Color BossColor = new Color(0f, 1f, 1f, 1f);
        private static readonly Color EliteColor = new Color(0.8f, 0.4f, 1f, 1f);
        private static readonly Color MonsterColor = new Color(0.988f, 0.192f, 0.264f, 1f);

        // Every monster that can respawn, added as the game starts it. Searching the scene instead
        // stalls the game for about 45 ms. Destroyed monsters are dropped on the next refresh.
        private static readonly List<Monster> monsters = new List<Monster>();

        private readonly Dictionary<IntPtr, RespawnMarker> respawnMarkers = new Dictionary<IntPtr, RespawnMarker>();
        private readonly List<IntPtr> expiredMarkers = new List<IntPtr>();
        private bool inWorld;
        private bool markersShown;
        private float nextRefresh;
        private int refreshCount;
        private bool reportedMissingNetworkManager;

        private class RespawnMarker
        {
            public Monster monster;
            public GameObject markerObject;
            public TextMesh textComponent;
            public string label;
            public double respawnTime;
            public int shownSeconds = int.MinValue;
            public int refreshSeen;
        }

        [HarmonyPatch(typeof(Monster), nameof(Monster.Start))]
        private static class MonsterStartPatch
        {
            private static void Postfix(Monster __instance)
            {
                if (__instance.respawn) monsters.Add(__instance);
            }
        }

        public override void OnInitializeMelon()
        {
            LoggerInstance.Msg("MonsterRespawner initialized!");
            LoggerInstance.Msg("Hold Alt to show respawn markers, then left-click to respawn monsters");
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

            // The scene took its monsters and markers with it.
            monsters.RemoveAll(monster => monster == null);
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
                    LoggerInstance.Error("NetworkManagerMMO not found, so server time is unknown. Respawn markers are off.");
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
            for (int i = monsters.Count - 1; i >= 0; i--)
            {
                var monster = monsters[i];
                if (monster == null)
                {
                    // The last monster was already visited, so it can fill the gap.
                    monsters[i] = monsters[monsters.Count - 1];
                    monsters.RemoveAt(monsters.Count - 1);
                    continue;
                }

                // A zone the player is not in is inactive, and its markers would stand where nobody looks.
                if (monster.respawnTimeEnd <= currentTime || monster.health.current > 0 || !monster.gameObject.activeInHierarchy) continue;

                if (!respawnMarkers.TryGetValue(monster.Pointer, out var marker))
                {
                    marker = CreateMarker(monster);
                    respawnMarkers[monster.Pointer] = marker;
                }
                marker.respawnTime = monster.respawnTimeEnd;
                marker.markerObject.transform.position = monster.transform.position;
                marker.refreshSeen = refreshCount;
            }

            foreach (var pair in respawnMarkers)
            {
                if (pair.Value.refreshSeen != refreshCount) expiredMarkers.Add(pair.Key);
            }
            RemoveExpiredMarkers();
        }

        private RespawnMarker CreateMarker(Monster monster)
        {
            string monsterName = monster.name.Replace("(Clone)", "").Trim();
            int level = monster.level != null ? monster.level.current : 1;
            Color textColor = monster.isBoss ? BossColor : monster.isElite ? EliteColor : MonsterColor;

            GameObject markerObj = new GameObject($"RespawnMarker_{monster.netId}");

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
                monster = monster,
                markerObject = markerObj,
                textComponent = textMesh,
                label = $"{monsterName}\nLvl {level}"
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
                    // respawnTimeEnd is a server-clock deadline, the same clock the marker
                    // countdowns read. Backdating it by a second makes the monster eligible
                    // on the next respawn check.
                    marker.monster.respawnTimeEnd = currentTime - 1.0;
                    return;
                }
            }
        }
    }
}
