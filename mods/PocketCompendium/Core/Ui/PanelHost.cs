using System;
using System.Collections.Generic;
using MelonLoader;
using PocketCompendium.Core.Settings;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Core.Ui;

/// <summary>How dragging a panel's corner grip changes it.</summary>
public enum PanelResize
{
    /// <summary>The grip sets the panel's width and its maximum height. Its content lays out to fit.</summary>
    Size,

    /// <summary>The grip scales the whole panel, for content with a fixed layout.</summary>
    Scale,
}

/// <summary>
/// Places one movable panel on the panel layer and keeps it on screen. Its owner fills
/// <see cref="Rect"/>, names the rects that drag it, and calls <see cref="Update"/> after
/// handling its own buttons. Position, size and lock are saved on the owner's settings page.
/// </summary>
public sealed class PanelHost
{
    private const float GripSize = 12f;
    private const float EdgeMargin = 4f;
    private const float VisibleHeader = 40f;
    private const float MinScale = 0.6f;
    private const float MaxScale = 2f;

    // Every host, created or not, so a reset reaches panels whose feature is off.
    private static readonly List<PanelHost> Hosts = new();

    private readonly SettingsPage _page;
    private readonly MelonPreferences_Entry<float> _x;
    private readonly MelonPreferences_Entry<float> _y;
    private readonly MelonPreferences_Entry<float> _width;
    private readonly MelonPreferences_Entry<float> _height;
    private readonly MelonPreferences_Entry<float> _scale;
    private readonly MelonPreferences_Entry<bool> _locked;
    private readonly Vector2 _defaultPosition;
    private readonly Vector2 _defaultSize;
    private readonly Vector2 _minSize;
    private readonly Vector2 _maxSize;
    private readonly bool _fromBottom;

    private GameObject _root;
    private Image _grip;
    private Mode _mode;
    private Vector2 _grab;
    private Vector2 _startSize;
    private float _startScale;
    private float _leastWidth;

    private enum Mode
    {
        Idle,
        Dragging,
        Resizing,
    }

    /// <param name="defaultPosition">Top-left corner relative to the screen centre, in canvas units. Choose it so that the panel's tallest view stays on a 16:9 screen and starts clear of the game's frames, quest tracker, skillbar and chat at their default places.</param>
    /// <param name="defaultSize">Width and maximum height for <see cref="PanelResize.Size"/>. Ignored for <see cref="PanelResize.Scale"/>.</param>
    /// <param name="fromBottom">Places the panel's bottom centre relative to the screen's bottom centre instead, for a panel that belongs to the skillbar on every screen shape and stays centred as its content changes.</param>
    public PanelHost(SettingsPage page, string name, PanelResize resize, Vector2 defaultPosition, Vector2 defaultSize, Vector2 minSize, Vector2 maxSize, bool fromBottom = false)
    {
        _page = page;
        Name = name;
        Resize = resize;
        _defaultPosition = defaultPosition;
        _defaultSize = defaultSize;
        _minSize = minSize;
        _maxSize = maxSize;
        _fromBottom = fromBottom;
        _x = page.Stored(name + "X", defaultPosition.x);
        _y = page.Stored(name + "Y", defaultPosition.y);
        _width = page.Stored(name + "Width", defaultSize.x);
        _height = page.Stored(name + "Height", defaultSize.y);
        _scale = page.Stored(name + "Scale", 1f);
        _locked = page.Stored(name + "Locked", false);
        Hosts.Add(this);
    }

    /// <summary>Locks every panel. Set from Lock all panels in the General settings.</summary>
    public static Func<bool> LockAll { get; set; } = () => false;

    /// <summary>The settings page the panel belongs to, which names the panel among those the player can combine.</summary>
    public string Id => _page.Id;

    public string Name { get; }
    public PanelResize Resize { get; }

    /// <summary>The panel's root, with a top-left pivot, or a bottom-centre one when placed from the bottom. Its owner adds content and sets its height.</summary>
    public RectTransform Rect { get; private set; }

    public bool Exists => _root != null;

    public bool Visible => _root != null && _root.activeInHierarchy;

    /// <summary>How many tabs the panel's header has, or 0 while no other open panel is combined with it.</summary>
    public int TabCount => PanelTabs.CountOf(this);

    /// <summary>
    /// Whether the panel is one tab of a combined window. Its header then always shows and holds the
    /// tabs, and it lays out to the window's width.
    /// </summary>
    public bool Tabbed => TabCount > 0;

    /// <summary>Keeps the panel's own width as a tab too, for a view that needs more than the others.</summary>
    public bool OwnWidth { get; set; }

    /// <summary>The panel's header, which takes the tabs.</summary>
    internal RectTransform Header { get; set; }

    /// <summary>Whether the player locked this panel. <see cref="LockAll"/> also locks it.</summary>
    public bool Locked
    {
        get => _locked.Value;
        set
        {
            if (_locked.Value == value) return;
            _locked.Value = value;
            _page.Save();
            PanelTabs.ShareLockOf(this);
        }
    }

    public bool EffectivelyLocked => _locked.Value || LockAll();

    /// <summary>The width a <see cref="PanelResize.Size"/> panel lays out to.</summary>
    public float Width => SharesWidth ? PanelTabs.WidthOf(this) : Mathf.Clamp(_width.Value, LeastWidth, _maxSize.x);

    private bool SharesWidth => !OwnWidth && Tabbed;

    /// <summary>
    /// The narrowest width the grip allows, at least the panel's minimum size. The owner raises it to
    /// what its content needs in the current style, such as one tile or a header's buttons.
    /// </summary>
    public float LeastWidth
    {
        get => Mathf.Max(_leastWidth, _minSize.x);
        set => _leastWidth = value;
    }

    /// <summary>
    /// The width of a header that is wider than the panel, such as a compact panel's header over a
    /// single tile. The panel stays on screen with that width.
    /// </summary>
    public float HeaderWidth { get; set; }

    /// <summary>The height beyond which a <see cref="PanelResize.Size"/> panel scrolls its content.</summary>
    public float MaxHeight => Mathf.Clamp(_height.Value, _minSize.y, _maxSize.y);

    public bool Moving => _mode != Mode.Idle;
    internal bool Dragging => _mode == Mode.Dragging;

    /// <summary>Whether the grip also sets <see cref="MaxHeight"/>. Off for content that always shows in full.</summary>
    public bool ResizesHeight { get; set; } = true;

    /// <summary>Whether the panel has a grip. Off for a view with a fixed size.</summary>
    public bool Resizable { get; set; } = true;

    private static int _topFrame = -1;
    private static PanelHost _top;

    /// <summary>The topmost panel at the pointer, or null. The panels overlap where the player puts them so.</summary>
    internal static PanelHost AtPointer()
    {
        if (_topFrame == Time.frameCount) return _top;
        _topFrame = Time.frameCount;
        _top = null;
        int order = -1;
        foreach (var host in Hosts)
        {
            if (!host.Visible || !host.UnderPointer) continue;
            int place = host.Rect.GetSiblingIndex();
            if (place <= order) continue;
            order = place;
            _top = host;
        }
        return _top;
    }

    /// <summary>Whether the pointer is on the panel or its header, also where another panel covers it.</summary>
    internal bool UnderPointer => Pointer.Within(Rect) || Pointer.Within(Header);

    /// <summary>Brings a pressed panel to the front. Runs before the features, which then see it there.</summary>
    public static void RaisePressed()
    {
        if (!Pointer.Pressed) return;
        var pressed = AtPointer();
        if (pressed != null && Pointer.Over(pressed.Rect.parent.GetComponent<RectTransform>())) pressed.Rect.SetAsLastSibling();
    }

    public void Create()
    {
        if (_root != null) return;

        _root = HudFactory.Rect("PC_" + _page.Id + Name, Overlay.Panels);
        // Takes the pointer over the whole panel. Source: server-scripts/GameManager.cs:OnMouseInteractButton —
        // a click that reaches empty ground clears the player's target.
        var catcher = _root.AddComponent<Image>();
        catcher.color = Color.clear;
        catcher.canvasRenderer.cullTransparentMesh = true;
        Rect = _root.GetComponent<RectTransform>();
        Rect.anchorMin = Rect.anchorMax = _fromBottom ? new Vector2(0.5f, 0f) : new Vector2(0.5f, 0.5f);
        Rect.pivot = _fromBottom ? new Vector2(0.5f, 0f) : new Vector2(0f, 1f);
        Rect.anchoredPosition = new Vector2(_x.Value, _y.Value);
        Rect.sizeDelta = new Vector2(Resize == PanelResize.Size ? Width : 0f, 0f);
        Rect.localScale = Vector3.one * (Resize == PanelResize.Scale ? Mathf.Clamp(_scale.Value, MinScale, MaxScale) : 1f);

        _grip = HudFactory.Tinted("grip", _root.transform, Shapes.Triangle, Theme.Dim);
        var gripRect = _grip.rectTransform;
        gripRect.anchorMin = new Vector2(1f, 0f);
        gripRect.anchorMax = new Vector2(1f, 0f);
        gripRect.pivot = new Vector2(0.5f, 0.5f);
        gripRect.sizeDelta = new Vector2(GripSize, GripSize);
        gripRect.anchoredPosition = new Vector2(-GripSize * 0.5f - 1f, GripSize * 0.5f + 1f);
        gripRect.localRotation = Quaternion.Euler(0f, 0f, -135f);
        _grip.raycastTarget = true;
        _grip.gameObject.SetActive(false);
    }

    public void SetVisible(bool visible)
    {
        if (_root != null && _root.activeSelf != visible) _root.SetActive(visible);
        if (!visible) _mode = Mode.Idle;
    }

    /// <summary>Sets the panel's content height.</summary>
    public void SetHeight(float height)
    {
        if (Rect == null) return;
        float width = Resize == PanelResize.Size ? Width : Rect.sizeDelta.x;
        Rect.sizeDelta = new Vector2(width, height);
    }

    /// <summary>
    /// Sets a <see cref="PanelResize.Size"/> panel's size when its content needs less than
    /// <see cref="Width"/>, such as a short row of tiles. The grip then sits at the content's corner.
    /// </summary>
    public void SetFittedSize(float width, float height)
    {
        if (Rect == null) return;
        Rect.sizeDelta = new Vector2(SharesWidth ? Width : Mathf.Min(width, Width), height);
    }

    /// <summary>Sets the width of a <see cref="PanelResize.Scale"/> panel, whose content decides it.</summary>
    public void SetContentWidth(float width)
    {
        if (Rect == null || Resize != PanelResize.Scale) return;
        Rect.sizeDelta = new Vector2(width, Rect.sizeDelta.y);
    }

    /// <summary>
    /// Shows the grip while the pointer is over the panel and starts a resize when it is pressed.
    /// Call before the owner handles its own clicks, because the grip sits over the content's
    /// bottom-right corner and a row there would otherwise take the press.
    /// </summary>
    public void UpdateGrip()
    {
        if (_root == null || !_root.activeInHierarchy) return;

        bool locked = EffectivelyLocked;
        bool showGrip = !locked && Resizable && (_mode == Mode.Resizing || Pointer.Over(Rect));
        if (_grip.gameObject.activeSelf != showGrip)
        {
            _grip.gameObject.SetActive(showGrip);
            // The owner adds its content after the grip, so the grip comes back on top when shown.
            if (showGrip) _grip.transform.SetAsLastSibling();
        }

        if (_mode == Mode.Idle && showGrip && Pointer.Pressed && Pointer.Over(_grip.rectTransform))
        {
            Pointer.Claim();
            _mode = Mode.Resizing;
            _grab = Pointer.Position;
            // A Size panel can show less than its stored size, such as a short list or a few
            // tiles, so the drag starts from what the player sees and the edge follows the pointer.
            _startSize = Resize == PanelResize.Size ? Rect.sizeDelta : new Vector2(Width, MaxHeight);
            _startScale = Rect.localScale.x;
        }
    }

    /// <summary>
    /// Places a header that shows only on hover: above the panel, or below it
    /// where the screen has no room above. Call every frame, as the panel can move.
    /// </summary>
    public void PlaceOutside(RectTransform header)
    {
        bool above = Rect.anchoredPosition.y + PanelChrome.HeaderHeight <= Overlay.CanvasSize.y / 2f;
        header.anchoredPosition = new Vector2(0f, above ? PanelChrome.HeaderHeight : -Rect.sizeDelta.y);
    }

    /// <summary>
    /// Moves or resizes the panel from the pointer. Call after handling the panel's own buttons, so
    /// a press they claimed does not start a drag.
    /// </summary>
    public void Update(IReadOnlyList<RectTransform> dragHandles)
    {
        if (_root == null || !_root.activeInHierarchy) return;

        if (_mode == Mode.Idle && !EffectivelyLocked && Pointer.Pressed)
            StartDrag(dragHandles);

        if (_mode == Mode.Dragging && Pointer.Held)
        {
            Rect.anchoredPosition += (Pointer.Position - _grab) / Overlay.PanelScale;
            _grab = Pointer.Position;
        }
        else if (_mode == Mode.Resizing && Pointer.Held)
        {
            ResizeTo((Pointer.Position - _grab) / Overlay.PanelScale);
        }

        if (_mode != Mode.Idle && !Pointer.Held)
        {
            _mode = Mode.Idle;
            KeepOnScreen();
            Save();
            return;
        }

        // From the saved place, so a panel that a smaller screen or an early interface scale
        // pushed inwards returns once there is room again.
        if (_mode == Mode.Idle) KeepOnScreen(fromSaved: true);
    }

    private void StartDrag(IReadOnlyList<RectTransform> dragHandles)
    {
        foreach (var handle in dragHandles)
        {
            if (!Pointer.Over(handle)) continue;
            Pointer.Claim();
            _mode = Mode.Dragging;
            _grab = Pointer.Position;
            return;
        }
    }

    private void ResizeTo(Vector2 delta)
    {
        if (Resize == PanelResize.Size)
        {
            // The owner lays out to the new size, so the panel never shows a size its content
            // does not fill.
            if (SharesWidth) PanelTabs.SetWidth(this, _startSize.x + delta.x);
            else _width.Value = Mathf.Clamp(_startSize.x + delta.x, LeastWidth, _maxSize.x);
            if (ResizesHeight) _height.Value = Mathf.Clamp(_startSize.y - delta.y, _minSize.y, _maxSize.y);
            return;
        }

        // The panel grows with the pointer's horizontal travel, relative to its own width. A centred
        // panel grows to both sides, so its corner follows the pointer at twice the rate.
        float baseWidth = Mathf.Max(1f, Rect.sizeDelta.x);
        float travel = _fromBottom ? delta.x * 2f : delta.x;
        float scale = Mathf.Clamp(_startScale + travel / baseWidth, MinScale, MaxScale);
        _scale.Value = scale;
        Rect.localScale = Vector3.one * scale;
    }

    /// <summary>Moves the panel back inside the screen, keeping at least its header visible.</summary>
    public void KeepOnScreen(bool fromSaved = false)
    {
        if (Rect == null) return;

        Vector2 canvas = Overlay.CanvasSize;
        float scale = Rect.localScale.x;
        float width = Mathf.Max(Rect.sizeDelta.x, HeaderWidth) * scale;
        float height = Rect.sizeDelta.y * scale;
        // From the saved point to the top-left corner relative to the screen centre.
        Vector2 corner = _fromBottom ? new Vector2(-width * 0.5f, height - canvas.y * 0.5f) : Vector2.zero;
        Vector2 position = (fromSaved ? new Vector2(_x.Value, _y.Value) : Rect.anchoredPosition) + corner;
        var kept = PanelPlacement.KeepVisible(position.x, position.y, canvas.x, canvas.y, width, height, VisibleHeader * scale, EdgeMargin);
        var place = new Vector2(kept.X, kept.Y) - corner;
        if ((place - Rect.anchoredPosition).sqrMagnitude > 0.0001f) Rect.anchoredPosition = place;
    }

    /// <summary>Moves the panel to the pointer and lets the held button drag it on, for a tab pulled out of its group.</summary>
    internal void DragFromPointer()
    {
        // The pointer ends up just inside the panel's top-left corner.
        Vector2 centre = new Vector2(Screen.width, Screen.height) * 0.5f;
        MoveTo((Pointer.Position - centre) / Overlay.PanelScale + new Vector2(-24f, 10f));
        _grab = Pointer.Position;
        _mode = Mode.Dragging;
        if (Rect != null) Rect.SetAsLastSibling();
    }

    /// <summary>Ends a drag without keeping its place.</summary>
    internal void StopDrag() => _mode = Mode.Idle;

    internal void TakePlaceOf(PanelHost other)
    {
        MoveTo(new Vector2(other._x.Value, other._y.Value));
        _page.Save();
    }

    internal void TakeLockOf(PanelHost other)
    {
        if (_locked.Value == other._locked.Value) return;
        _locked.Value = other._locked.Value;
        _page.Save();
    }

    private void MoveTo(Vector2 place)
    {
        _x.Value = place.x;
        _y.Value = place.y;
        if (Rect != null) Rect.anchoredPosition = place;
    }

    /// <summary>Removes the panel from the screen. Its saved place and size stay.</summary>
    public void Destroy()
    {
        if (_root != null) UnityEngine.Object.Destroy(_root);
        _root = null;
        Rect = null;
        _grip = null;
        _mode = Mode.Idle;
    }

    /// <summary>Returns every panel to its default place and size, separate and unlocked.</summary>
    public static void ResetAll()
    {
        PanelTabs.Reset();
        foreach (var host in Hosts) host.Reset();
    }

    private void Reset()
    {
        _x.Value = _defaultPosition.x;
        _y.Value = _defaultPosition.y;
        _width.Value = _defaultSize.x;
        _height.Value = _defaultSize.y;
        _scale.Value = 1f;
        _locked.Value = false;
        _page.Save();
        if (Rect == null) return;

        Rect.anchoredPosition = _defaultPosition;
        Rect.localScale = Vector3.one;
        if (Resize == PanelResize.Size) Rect.sizeDelta = new Vector2(Width, Rect.sizeDelta.y);
    }

    private void Save()
    {
        _x.Value = Rect.anchoredPosition.x;
        _y.Value = Rect.anchoredPosition.y;
        _page.Save();
        PanelTabs.SharePlaceOf(this);
    }
}
