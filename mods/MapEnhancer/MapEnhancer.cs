using HarmonyLib;
using Il2Cpp;
using Il2CppFoW;
using Il2CppInterop.Runtime;
using Il2CppMirror;
using MelonLoader;
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Events;

[assembly: MelonInfo(typeof(MapEnhancer.MapEnhancer), "MapEnhancer", "0.1.0", "WoW_Much")]
[assembly: MelonGame("ancientpixels", "ancientkingdoms")]

namespace MapEnhancer
{
    public class MapEnhancer : MelonMod
    {
        // Out of the host player's view, a mark goes wrong when Mirror hides its monster, which
        // HostVisibilityPatch answers at once, and when its monster dies or respawns, which a sweep
        // at this interval catches.
        private const float SweepSeconds = 0.5f;

        private static readonly Color BossColor = new Color(0f, 1f, 1f, 1f);
        private static readonly Color DeadColor = new Color(0.3f, 0.3f, 0.3f, 0.5f);

        // The map mark of every monster the game started, keyed by the monster's NetworkIdentity.
        // Searching the scene for the monsters instead stalls the game for about 45 ms.
        private static readonly Dictionary<IntPtr, MonsterMark> marks = new Dictionary<IntPtr, MonsterMark>();

        // The marks of the bosses and elites in the host player's view. There the game hides a dead
        // monster's mark in LateUpdate, and these marks stay shown in grey.
        private static readonly HashSet<MonsterMark> deadShownInView = new HashSet<MonsterMark>();

        // The game calls this before every frame is drawn. The field keeps the delegate alive.
        private static UnityAction showMarksInView;

        private readonly List<IntPtr> destroyedMarks = new List<IntPtr>();
        private bool inWorld;
        private bool fogAttempted;
        private float nextSweep;

        private class MonsterMark
        {
            public GameObject monsterObject;
            public Health health;
            public SpriteRenderer renderer;
            public bool showWhenDead;
            public Color livingColor;
            public bool? coloredDead;
        }

        [HarmonyPatch(typeof(Monster), nameof(Monster.Start))]
        private static class MonsterStartPatch
        {
            private static void Postfix(Monster __instance)
            {
                if (!__instance.hasMinimapMark || __instance.minimapMark == null) return;

                var renderer = __instance.minimapMark;
                // The game never sets a mark's color, so this is its prefab color.
                Color livingColor = renderer.color;
                livingColor.a = 1f;
                var mark = new MonsterMark
                {
                    monsterObject = __instance.gameObject,
                    health = __instance.health,
                    renderer = renderer,
                    showWhenDead = __instance.isBoss || __instance.isElite,
                    livingColor = __instance.isBoss ? BossColor : livingColor
                };
                var identity = __instance.netIdentity;
                marks[identity.Pointer] = mark;
                if (mark.showWhenDead && SeenByHost(identity)) deadShownInView.Add(mark);
                Apply(mark);
            }
        }

        // Mirror switches every renderer of a monster off when it leaves the host player's view and
        // on when it returns, the map mark included.
        [HarmonyPatch(typeof(InterestManagement), nameof(InterestManagement.SetHostVisibility))]
        private static class HostVisibilityPatch
        {
            private static void Postfix(NetworkIdentity identity, bool visible)
            {
                if (!marks.TryGetValue(identity.Pointer, out var mark)) return;

                if (mark.showWhenDead)
                {
                    if (visible) deadShownInView.Add(mark);
                    else deadShownInView.Remove(mark);
                }
                Apply(mark);
            }
        }

        public override void OnInitializeMelon()
        {
            showMarksInView = DelegateSupport.ConvertDelegate<UnityAction>(new Action(ShowMarksInView));
            Application.add_onBeforeRender(showMarksInView);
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
                fogAttempted = false;
            }

            // The scene took its monsters with it.
            foreach (var pair in marks)
            {
                if (pair.Value.monsterObject == null) destroyedMarks.Add(pair.Key);
            }
            RemoveDestroyedMarks();
        }

        public override void OnUpdate()
        {
            if (!inWorld) return;

            // Enable Veteran Awareness and remove fog of war
            var player = Player.localPlayer;
            if (player != null)
            {
                if (!player.hasVeteranAwareness)
                {
                    player.hasVeteranAwareness = true;
                }

                if (!fogAttempted)
                {
                    var fogTeam = GameObject.Find("FogOfWarManager")?.GetComponent<FogOfWarTeam>();
                    if (fogTeam != null)
                    {
                        fogTeam.SetAll(FogOfWarValueType.Visible, 0);
                        fogTeam.SetAll(FogOfWarValueType.Partial, 0);
                    }
                    else
                    {
                        LoggerInstance.Error("FogOfWarManager with a FogOfWarTeam not found in the World scene. The map fog stays.");
                    }
                    // One attempt per world entry: a missing manager is reported once, not every frame.
                    fogAttempted = true;
                }
            }

            if (Time.unscaledTime < nextSweep) return;
            nextSweep = Time.unscaledTime + SweepSeconds;

            foreach (var pair in marks)
            {
                var mark = pair.Value;
                if (mark.monsterObject == null)
                {
                    destroyedMarks.Add(pair.Key);
                }
                else if (mark.monsterObject.activeInHierarchy)
                {
                    Apply(mark);
                }
            }
            RemoveDestroyedMarks();
        }

        // Runs after the game's LateUpdate, so it restores the marks the game just hid. A mark that
        // shows needs no work here: HostVisibilityPatch and the sweep keep its color.
        private static void ShowMarksInView()
        {
            foreach (var mark in deadShownInView)
            {
                if (mark.monsterObject != null && !mark.renderer.enabled) Apply(mark);
            }
        }

        // Shows living monsters, and dead bosses and elites in grey.
        private static void Apply(MonsterMark mark)
        {
            bool dead = mark.health.current <= 0;
            bool show = !dead || mark.showWhenDead;
            if (mark.renderer.enabled != show)
            {
                mark.renderer.enabled = show;
            }
            if (mark.coloredDead != dead)
            {
                mark.renderer.color = dead ? DeadColor : mark.livingColor;
                mark.coloredDead = dead;
            }
        }

        // Whether the host player's connection observes the monster. From then on SetHostVisibility
        // reports every change.
        private static bool SeenByHost(NetworkIdentity identity)
        {
            var host = NetworkServer.localConnection;
            return host != null && identity.observers.ContainsKey(host.connectionId);
        }

        private void RemoveDestroyedMarks()
        {
            foreach (var key in destroyedMarks)
            {
                deadShownInView.Remove(marks[key]);
                marks.Remove(key);
            }
            destroyedMarks.Clear();
        }
    }
}
