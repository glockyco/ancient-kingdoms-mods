using System;
using System.Collections.Generic;
using Il2CppInterop.Runtime.InteropTypes.Arrays;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Core.Ui;

/// <summary>The game's own windows on the screen, such as Skills or the Journal.</summary>
public static class GameWindows
{
    private static readonly Il2CppStructArray<Vector3> Corners = new(4);
    private static readonly List<RectTransform> Windows = new();

    private static Il2Cpp.UISettings _settings;
    private static int _count;

    /// <summary>Whether one open window covers at least <paramref name="share"/> of <paramref name="panel"/>.</summary>
    public static bool Cover(RectTransform panel, float share)
    {
        FindWindows();
        if (Windows.Count == 0) return false;

        var area = Area(panel);
        foreach (var window in Windows)
        {
            if (window == null || !window.gameObject.activeInHierarchy) continue;
            if (PanelPlacement.CoveredShare(area, Area(window)) >= share) return true;
        }
        return false;
    }

    // The game lists everything its Scaling UI setting resizes, which includes the chat, the skillbar
    // and the party frames. Those stay on screen, and only the windows have a close button.
    // Source: server-scripts/UISettings.cs:SetScalingUI,RegisterScalingUIRect — the list grows when a window registers later.
    private static void FindWindows()
    {
        var settings = Il2Cpp.UISettings.singleton;
        var rects = settings != null ? settings.scalingUIRects : null;
        int count = rects?.Length ?? 0;
        if (_settings == settings && _count == count) return;

        _settings = settings;
        _count = count;
        Windows.Clear();
        for (int index = 0; index < count; index++)
        {
            var rect = rects[index];
            if (rect != null && HasCloseButton(rect)) Windows.Add(rect);
        }
    }

    private static bool HasCloseButton(RectTransform rect)
    {
        foreach (var button in rect.GetComponentsInChildren<Button>(true))
            if (button.name.Contains("close", StringComparison.OrdinalIgnoreCase) || button.name.Contains("exit", StringComparison.OrdinalIgnoreCase))
                return true;
        return false;
    }

    // The game's interface and the panels are overlay canvases, whose world corners are pixels.
    private static ScreenArea Area(RectTransform rect)
    {
        rect.GetWorldCorners(Corners);
        return new ScreenArea(Corners[0].x, Corners[0].y, Corners[2].x, Corners[2].y);
    }
}
