using System;
using System.Collections.Generic;
using UnityEngine;

namespace Respawner;

/// <summary>The markers in the world, found by the subject they mark and by their own object, which a click hits.</summary>
internal sealed class Markers
{
    private readonly Dictionary<IntPtr, Marker> bySubject = new();
    private readonly Dictionary<IntPtr, Marker> byObject = new();
    private readonly List<IntPtr> dropped = new();

    public bool Shown { get; private set; }

    public bool TryGet(IntPtr subject, out Marker marker) => bySubject.TryGetValue(subject, out marker);

    public bool TryHit(GameObject hit, out Marker marker) => byObject.TryGetValue(hit.Pointer, out marker);

    public Marker Add(IntPtr subject, string label, Color color, Vector2 position, Action<double> makeReady)
    {
        var marker = new Marker(label, color, position, makeReady);
        bySubject.Add(subject, marker);
        byObject.Add(marker.ObjectPointer, marker);
        return marker;
    }

    public void BeginRefresh()
    {
        foreach (var marker in bySubject.Values) marker.Kept = false;
    }

    /// <summary>Removes the markers whose subjects stopped waiting or left the area.</summary>
    public void EndRefresh()
    {
        foreach (var pair in bySubject)
        {
            if (!pair.Value.Kept) dropped.Add(pair.Key);
        }
        RemoveDropped();
    }

    /// <summary>Forgets the markers an unloaded scene took with it.</summary>
    public void DropDestroyed()
    {
        foreach (var pair in bySubject)
        {
            if (pair.Value.Destroyed) dropped.Add(pair.Key);
        }
        RemoveDropped();
    }

    public void Show(bool shown)
    {
        foreach (var marker in bySubject.Values) marker.SetActive(shown);
        Shown = shown;
    }

    public void UpdateTexts(double now)
    {
        foreach (var marker in bySubject.Values) marker.UpdateText(now);
    }

    private void RemoveDropped()
    {
        foreach (var subject in dropped)
        {
            var marker = bySubject[subject];
            bySubject.Remove(subject);
            byObject.Remove(marker.ObjectPointer);
            if (!marker.Destroyed) marker.Destroy();
        }
        dropped.Clear();
    }
}

/// <summary>A label over a waiting subject with the time left, and a collider for the click that makes it ready.</summary>
internal sealed class Marker
{
    private readonly GameObject markerObject;
    private readonly TextMesh text;
    private readonly string label;
    private readonly Action<double> makeReady;
    private double readyAt;
    private int shownSeconds = int.MinValue;

    // Unity takes about 90 ms to add the first TextMesh of a game session. Adding one when the world
    // loads moves that cost off the first Alt press.
    public static void WarmUp()
    {
        var warmUp = new GameObject("RespawnMarkerWarmUp");
        warmUp.AddComponent<TextMesh>();
        UnityEngine.Object.Destroy(warmUp);
    }

    public Marker(string label, Color color, Vector2 position, Action<double> makeReady)
    {
        this.label = label;
        this.makeReady = makeReady;
        markerObject = new GameObject("RespawnMarker");
        markerObject.transform.position = position;
        ObjectPointer = markerObject.Pointer;

        text = markerObject.AddComponent<TextMesh>();
        text.fontSize = 20;
        text.color = color;
        text.anchor = TextAnchor.MiddleCenter;
        text.alignment = TextAlignment.Center;
        text.characterSize = 0.2f;
        markerObject.GetComponent<MeshRenderer>().sortingOrder = 100;

        markerObject.AddComponent<BoxCollider>().size = new Vector3(4f, 1.2f, 0.1f);
    }

    public IntPtr ObjectPointer { get; }

    public bool Destroyed => markerObject == null;

    /// <summary>Whether the current refresh found the subject still waiting in the area.</summary>
    public bool Kept { get; set; }

    public void Keep(double readyAt)
    {
        this.readyAt = readyAt;
        Kept = true;
    }

    public void MoveTo(Vector2 position) => markerObject.transform.position = position;

    public void SetActive(bool active) => markerObject.SetActive(active);

    public void MakeReady(double now) => makeReady(now);

    public void Destroy() => UnityEngine.Object.Destroy(markerObject);

    /// <summary>Writes the countdown when its shown second changes.</summary>
    public void UpdateText(double now)
    {
        double timeLeft = readyAt - now;
        int seconds = timeLeft > 0 ? (int)timeLeft : -1;
        if (seconds == shownSeconds) return;

        shownSeconds = seconds;
        text.text = seconds >= 0 ? $"{label} - {seconds / 60:00}:{seconds % 60:00}" : $"{label} - Ready";
    }
}
