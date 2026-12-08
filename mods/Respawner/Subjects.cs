using System.Collections.Generic;
using HarmonyLib;
using Il2Cpp;
using UnityEngine;

namespace Respawner;

/// <summary>
/// One kind of thing that respawns, added as the game starts each one. Searching the scene instead
/// stalls the game for about 45 ms. Destroyed ones are dropped on the next refresh.
/// </summary>
internal abstract class Subjects<T> where T : Component
{
    private readonly List<T> started = new();

    /// <summary>Whether a subject's marker follows it. A subject that never moves keeps its first position.</summary>
    protected abstract bool Moves { get; }

    public void Add(T subject)
    {
        if (Tracks(subject)) started.Add(subject);
    }

    public void DropDestroyed() => started.RemoveAll(subject => subject == null);

    /// <summary>Marks every waiting subject in <paramref name="area"/>.</summary>
    public void Refresh(Markers markers, double now, Rect area)
    {
        for (int i = started.Count - 1; i >= 0; i--)
        {
            var subject = started[i];
            if (subject == null)
            {
                // The last subject was already visited, so it can fill the gap.
                started[i] = started[started.Count - 1];
                started.RemoveAt(started.Count - 1);
                continue;
            }

            // A zone the player is not in is inactive.
            if (!IsWaiting(subject, now, out double readyAt) || !subject.gameObject.activeInHierarchy) continue;

            Vector2 position = subject.transform.position;
            if (!area.Contains(position)) continue;

            if (markers.TryGet(subject.Pointer, out var marker))
            {
                if (Moves) marker.MoveTo(position);
            }
            else
            {
                var (label, color) = Describe(subject);
                marker = markers.Add(subject.Pointer, label, color, position, time => MakeReady(subject, time));
            }
            marker.Keep(readyAt);
        }
    }

    protected virtual bool Tracks(T subject) => true;

    protected abstract bool IsWaiting(T subject, double now, out double readyAt);

    /// <summary>The marker's label and color.</summary>
    protected abstract (string Label, Color Color) Describe(T subject);

    protected abstract void MakeReady(T subject, double now);
}

internal sealed class MonsterSubjects : Subjects<Monster>
{
    private static readonly Color BossColor = new(0f, 1f, 1f, 1f);
    private static readonly Color EliteColor = new(0.8f, 0.4f, 1f, 1f);
    private static readonly Color MonsterColor = new(0.988f, 0.192f, 0.264f, 1f);

    // A dead monster is moved back to its spawn point while it waits.
    protected override bool Moves => true;

    protected override bool Tracks(Monster monster) => monster.respawn;

    // respawnTimeEnd is a server-clock deadline that only a monster waiting to respawn has ahead.
    protected override bool IsWaiting(Monster monster, double now, out double readyAt)
    {
        readyAt = monster.respawnTimeEnd;
        return readyAt > now && monster.health.current <= 0;
    }

    protected override (string Label, Color Color) Describe(Monster monster) =>
        ($"{EntityNameLocalization.Get(monster)}\nLvl {monster.level.current}",
            monster.isBoss ? BossColor : monster.isElite ? EliteColor : MonsterColor);

    // Backdating the deadline by a second makes the monster eligible on the next respawn check.
    protected override void MakeReady(Monster monster, double now) => monster.respawnTimeEnd = now - 1.0;
}

internal sealed class SpotSubjects : Subjects<GatherItem>
{
    private static readonly Color PlantColor = new(0.518f, 0.8f, 0.086f, 1f);
    private static readonly Color MineralColor = new(0.42f, 0.45f, 0.5f, 1f);
    private static readonly Color SparkColor = new(0.659f, 0.333f, 0.969f, 1f);
    private static readonly Color ChestColor = new(0.918f, 0.702f, 0.224f, 1f);
    private static readonly Color OtherColor = new(0.612f, 0.639f, 0.686f, 1f);

    protected override bool Moves => false;

    // timeToReady is the server-clock time the spot is ready again.
    protected override bool IsWaiting(GatherItem spot, double now, out double readyAt)
    {
        readyAt = spot.timeToReady;
        return readyAt > now;
    }

    // The label leads with the name the game shows over the spot while Alt is held.
    protected override (string Label, Color Color) Describe(GatherItem spot)
    {
        var (kind, color) = spot.isPlant ? ("Plant", PlantColor)
            : spot.isMineral ? ("Mineral", MineralColor)
            : spot.isRadiantSpark ? ("Spark", SparkColor)
            : spot.isChest ? ("Chest", ChestColor)
            : ("Other", OtherColor);
        return ($"{spot.overlayName.Text(spot.nameOverlay)}\n{kind}", color);
    }

    protected override void MakeReady(GatherItem spot, double now) => spot.NetworktimeToReady = now - 1.0;
}

[HarmonyPatch(typeof(Monster), nameof(Monster.Start))]
internal static class MonsterStartPatch
{
    private static void Postfix(Monster __instance) => Respawner.Monsters.Add(__instance);
}

[HarmonyPatch(typeof(GatherItem), nameof(GatherItem.Start))]
internal static class GatherItemStartPatch
{
    private static void Postfix(GatherItem __instance) => Respawner.Spots.Add(__instance);
}
