// Walks the local player along a route while the frame profiler records one condition after another.
// Requires frame-profiler.csx in the same game session. references/profiling-frames.md gives the
// procedure. Start a run with Walk.Start(route, plan) in a later eval and read Walk.Status.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

public static class Walk
{
    public static string Status = "idle";
    public static bool Abort;

    static Vector2[] route;
    static float resetDistance;
    static int next;
    static float stuckSince;

    /// <summary>
    /// Records each step of <paramref name="plan"/> after a 3 s unrecorded settle. A step names its
    /// condition, the types whose skippable methods it switches off, whether the player walks, and
    /// how long it records.
    /// </summary>
    public static void Start(Vector2[] points, List<(string Name, string[] Skipped, bool Moving, float Seconds)> plan)
    {
        route = points;
        resetDistance = points.Max(a => points.Max(b => Vector2.Distance(a, b))) + 30f;
        next = 0;
        stuckSince = Time.unscaledTime;
        Abort = false;
        Prof.Moving = () => Il2Cpp.Player.localPlayer != null && Il2Cpp.Player.localPlayer.movement.IsMoving();
        Prof.Rows.Clear();
        MelonLoader.MelonCoroutines.Start(Run(plan));
    }

    static IEnumerator Run(List<(string Name, string[] Skipped, bool Moving, float Seconds)> plan)
    {
        foreach (var step in plan)
        {
            Prof.Skipped.Clear();
            foreach (var name in step.Skipped) Prof.Skipped.Add(name);

            // A method switched back on runs its first frames outside the window.
            float settleUntil = Time.unscaledTime + 3f;
            while (Time.unscaledTime < settleUntil) { Steer(step.Moving); yield return null; }

            Status = "recording " + step.Name;
            Prof.Condition = step.Name;
            Prof.Recording = true;
            float until = Time.unscaledTime + step.Seconds;
            while (Time.unscaledTime < until && !Abort) { Steer(step.Moving); yield return null; }
            Prof.Recording = false;
            if (Abort) break;
        }

        Prof.Skipped.Clear();
        Status = "done";
    }

    static void Steer(bool walk)
    {
        var player = Il2Cpp.Player.localPlayer;
        if (player == null) return;
        var movement = player.movement.TryCast<Il2Cpp.PlayerNavMeshMovement2D>();
        Vector2 here = player.transform.position;

        // The game undoes these, so they are asserted every frame: monsters along the route attack,
        // and a death respawns the player at a graveyard with a destination to walk to.
        player.combat.Networkinvincible = true;
        if (player.state == "DEAD") { player.CmdRespawn(); return; }
        if (Vector2.Distance(here, route[0]) > resetDistance)
        {
            player.movement.Reset();
            player.movement.Warp(route[0]);
            return;
        }
        if (!walk)
        {
            if (player.movement.IsMoving()) player.movement.Reset();
            return;
        }

        var target = route[next];
        bool arrived = Vector2.Distance(here, target) < 1.5f;
        bool stuck = !player.movement.IsMoving() && Time.unscaledTime - stuckSince > 1.5f;
        if (arrived || stuck)
        {
            next = (next + 1) % route.Length;
            movement.MovePlayerMouse(route[next], false, 0f);
            stuckSince = Time.unscaledTime;
        }
        else if (!player.movement.IsMoving())
        {
            movement.MovePlayerMouse(target, false, 0f);
        }
        else
        {
            stuckSince = Time.unscaledTime;
        }
    }
}

return "Walk defined";
