using System;
using Il2Cpp;
using Il2CppTMPro;
using UnityEngine;
using UnityEngine.Localization.Components;
using UnityEngine.UI;

namespace PocketCompendium.Features.Fights.Game;

/// <summary>
/// A button under the game's death window that shows what led to the death. It's a copy of the
/// window's own button, so it has the game's look and works with a gamepad.
/// </summary>
internal sealed class DeathWindowButton
{
    private const float Width = 220f;
    private const float Height = 34f;
    private const float Gap = 8f;

    private readonly Action _open;
    private GameObject _button;

    public DeathWindowButton(Action open) => _open = open;

    /// <summary>Shows the button while <paramref name="wanted"/>. The death window hides it with itself.</summary>
    public void Update(bool wanted)
    {
        var window = UIRespawn.singleton;
        if (window == null || window.panel == null) return;
        if (_button == null)
        {
            if (!wanted || !window.panel.activeSelf) return;
            Create(window);
        }
        if (_button.activeSelf != wanted) _button.SetActive(wanted);
    }

    public void Destroy()
    {
        if (_button != null) UnityEngine.Object.Destroy(_button);
        _button = null;
    }

    private void Create(UIRespawn window)
    {
        _button = UnityEngine.Object.Instantiate(window.button.gameObject, window.panel.transform);
        _button.name = "PC_WhatKilledMe";
        // The copy would release the spirit and follow the original's label.
        foreach (var label in _button.GetComponentsInChildren<LocalizeStringEvent>(true)) UnityEngine.Object.DestroyImmediate(label);
        var button = _button.GetComponent<Button>();
        button.onClick = new Button.ButtonClickedEvent();
        button.onClick.AddListener((UnityEngine.Events.UnityAction)(() => _open()));
        button.navigation = new Navigation { mode = Navigation.Mode.Automatic };
        var text = _button.GetComponentInChildren<TextMeshProUGUI>(true);
        text.text = "WHAT KILLED ME?";

        var rect = _button.GetComponent<RectTransform>();
        rect.anchorMin = rect.anchorMax = new Vector2(0.5f, 0f);
        rect.pivot = new Vector2(0.5f, 1f);
        rect.anchoredPosition = new Vector2(0f, -Gap);
        rect.sizeDelta = new Vector2(Width, Height);
    }
}
