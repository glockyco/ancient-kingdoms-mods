using System.Collections.Generic;
using Il2Cpp;
using PocketCompendium.Core.Ui;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Features.SkillbarBuffs.Ui;

/// <summary>
/// Lists the player's debuffs to the right of one target frame, in copies of the game's own slots.
/// It belongs to the frame, so it moves, scales and hides with it.
/// </summary>
internal sealed class OwnDebuffColumn
{
    private const float Gap = 6f;
    // A frame and its row of effects are about as tall as this many slots. More start a second column.
    private const int Rows = 3;

    private readonly GameObject _root;
    private readonly UIBuffSlotTarget _prefab;
    private readonly List<UIBuffSlotTarget> _entries = new();
    private int _count;

    /// <param name="frame">The target frame to stand beside.</param>
    /// <param name="row">The frame's row of effects, whose slot size the column takes.</param>
    public OwnDebuffColumn(Transform frame, Transform row, UIBuffSlotTarget prefab)
    {
        _prefab = prefab;
        _root = HudFactory.Rect("PC_OwnDebuffs", frame);
        var rect = _root.GetComponent<RectTransform>();
        rect.anchorMin = rect.anchorMax = Vector2.one;
        rect.pivot = new Vector2(0f, 1f);
        rect.anchoredPosition = new Vector2(Gap, 0f);

        var game = row.GetComponent<GridLayoutGroup>();
        var grid = _root.AddComponent<GridLayoutGroup>();
        grid.cellSize = game.cellSize;
        grid.spacing = game.spacing;
        grid.startAxis = GridLayoutGroup.Axis.Vertical;
        grid.constraint = GridLayoutGroup.Constraint.FixedRowCount;
        grid.constraintCount = Rows;
    }

    /// <summary>False once the game destroyed the frame.</summary>
    public bool Alive => _root != null;

    public void Begin() => _count = 0;

    /// <summary>Adds the debuff that the game shows in <paramref name="source"/>.</summary>
    public void Add(UIBuffSlotTarget source, Buff buff)
    {
        if (_count == _entries.Count)
            _entries.Add(Object.Instantiate(_prefab.gameObject, _root.transform, false).GetComponent<UIBuffSlotTarget>());
        var entry = _entries[_count++];
        if (!entry.gameObject.activeSelf) entry.gameObject.SetActive(true);
        entry.image.sprite = source.image.sprite;
        entry.image.color = Color.white;
        entry.outline.sprite = source.outline.sprite;
        entry.timeRemaining.text = source.timeRemaining.text;
        entry.timeRemaining.color = source.timeRemaining.color;
        entry.counterDebuff1.enabled = false;
        entry.counterDebuff2.enabled = false;
        entry.counterDebuff3.enabled = false;
        entry.tooltip.SlotContent.SetBuff(buff);
    }

    public void End()
    {
        for (int index = _count; index < _entries.Count; index++)
            if (_entries[index].gameObject.activeSelf) _entries[index].gameObject.SetActive(false);
    }

    public void Destroy()
    {
        if (_root != null) Object.Destroy(_root);
    }
}
