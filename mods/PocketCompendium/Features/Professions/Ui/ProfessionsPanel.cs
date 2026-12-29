using System.Collections.Generic;
using PocketCompendium.Core.Features;
using PocketCompendium.Core.Ui;
using PocketCompendium.Features.Professions.Model;
using UnityEngine;

namespace PocketCompendium.Features.Professions.Ui;

/// <summary>
/// The Professions panel in the list or compact style. Its header holds the lock, the style
/// button, the settings button and the pin that shows only the watched professions. In the
/// compact style the header shows only while the pointer is over the panel, as the boss list's does.
/// </summary>
internal sealed class ProfessionsPanel
{
    private const float HeaderHeight = PanelChrome.HeaderHeight;
    private const float Pad = 6f;
    private const float Gap = 6f;
    private const float ColumnGap = 8f;
    private const float RowWidth = 182f;
    // Rows go into two columns, as on the game's tab, once one column would be long and two fit.
    private const int OneColumnMost = 6;
    // Room for the title and the four header buttons.
    private const float HeaderLeast = 224f;

    private readonly ProfessionsSettings _settings;
    private readonly Feature _feature;
    private readonly List<ProfessionRowView> _rows = new();
    private readonly List<ProfessionTileView> _tiles = new();
    private readonly List<RectTransform> _dragHandles = new();
    private readonly List<int> _shown = new();

    private PanelChrome _chrome;
    private RectTransform _header;
    private RectTransform _body;
    private HeaderButton _styleButton;
    private HeaderButton _pinButton;
    private bool _compact;
    private int _tabs;

    public ProfessionsPanel(ProfessionsSettings settings, Feature feature)
    {
        _settings = settings;
        _feature = feature;
    }

    private PanelHost Host => _settings.Panel;
    public bool Exists => Host.Exists;

    public void Create()
    {
        if (Host.Exists) return;
        Host.Create();
        var root = Host.Rect;
        _chrome = new PanelChrome(root, Host);
        _header = _chrome.Header;
        _chrome.Title.Value = "Professions";
        _body = HudFactory.Rect("body", root).GetComponent<RectTransform>();
        _chrome.AddLock();
        _styleButton = _chrome.AddButton(Icons.LayoutGrid);
        _chrome.AddSettings(_feature);
        _pinButton = _chrome.AddButton(Icons.Pin);
        // The header comes after the body, so it draws above the rows it overlaps in the compact style.
        _header.SetAsLastSibling();
        _dragHandles.Clear();
        _dragHandles.Add(_header);
        Host.ResizesHeight = false;
    }

    public void Destroy()
    {
        Host.Destroy();
        _rows.Clear();
        _tiles.Clear();
        _dragHandles.Clear();
    }

    public void SetVisible(bool visible) => Host.SetVisible(visible);

    /// <summary>Lays out the shown professions in the chosen style.</summary>
    public void Rebuild(ProfessionSource source)
    {
        _compact = _settings.Style.Value == ProfessionStyle.Compact;
        _tabs = Host.TabCount;
        bool outside = HeaderOutside;
        // The compact tiles can narrow to one, since their header shows only on hover. The list's
        // header always shows, so it can narrow only as far as its buttons fit.
        Host.LeastWidth = _compact ? 2f * Pad + ProfessionTileView.Size : HeaderLeast;
        var all = source.All;
        ProfessionLevels.Select(all.Length, index => _settings.Watched.Contains(all[index].Key), _settings.WatchedOnly.Value, _shown);

        float width;
        float height;
        if (_compact)
        {
            int columns = Mathf.Max(1, Mathf.FloorToInt((Host.Width - 2f * Pad + Gap) / (ProfessionTileView.Size + Gap)));
            int used = Mathf.Max(1, Mathf.Min(columns, _shown.Count));
            int lines = (_shown.Count + columns - 1) / columns;
            width = Host.Tabbed ? Host.Width : 2f * Pad + used * ProfessionTileView.Size + (used - 1) * Gap;
            height = 2f * Pad + lines * ProfessionTileView.Size + (lines - 1) * Gap;
            for (int index = 0; index < _shown.Count; index++)
            {
                if (index == _tiles.Count) _tiles.Add(new ProfessionTileView(_body));
                var tile = _tiles[index];
                tile.SetActive(true);
                var profession = all[_shown[index]];
                tile.Set(profession, _settings.Watched.Contains(profession.Key));
                HudFactory.TopLeft(tile.Rect, Pad + index % columns * (ProfessionTileView.Size + Gap),
                    Pad + index / columns * (ProfessionTileView.Size + Gap), ProfessionTileView.Size, ProfessionTileView.Size);
            }
            Hide(_tiles, _shown.Count);
            Hide(_rows, 0);
        }
        else
        {
            // The grip sets the width, as for the tiles: two columns where they fit.
            bool twoFit = Host.Width >= 2f * Pad + 2f * RowWidth + ColumnGap;
            int columns = twoFit && _shown.Count > OneColumnMost ? 2 : 1;
            int lines = (_shown.Count + columns - 1) / columns;
            width = Host.Tabbed ? Host.Width : Mathf.Max(HeaderLeast, 2f * Pad + columns * RowWidth + (columns - 1) * ColumnGap);
            float rowWidth = (width - 2f * Pad - (columns - 1) * ColumnGap) / columns;
            height = 2f * Pad + lines * ProfessionRowView.Height;
            for (int index = 0; index < _shown.Count; index++)
            {
                if (index == _rows.Count) _rows.Add(new ProfessionRowView(_body));
                var row = _rows[index];
                row.SetActive(true);
                var profession = all[_shown[index]];
                row.Set(profession, _settings.Watched.Contains(profession.Key), rowWidth);
                HudFactory.TopLeft(row.Rect, Pad + index % columns * (rowWidth + ColumnGap),
                    Pad + index / columns * ProfessionRowView.Height, rowWidth, ProfessionRowView.Height);
            }
            Hide(_rows, _shown.Count);
            Hide(_tiles, 0);
        }

        // The compact header sits above the panel, so the tiles start at its top.
        float top = outside ? 0f : HeaderHeight;
        // A compact panel fits its tiles exactly, and its header keeps room for its buttons, so
        // over a few tiles the header is wider than the panel.
        float headerWidth = Mathf.Max(width, HeaderLeast);
        float controls = PanelChrome.ButtonsWidth(4);
        _chrome.LayoutHeader(headerWidth, headerWidth - controls - 8f, controls);
        Host.HeaderWidth = headerWidth;
        HudFactory.TopLeft(_body, 0f, top, width, height);
        Host.SetFittedSize(width, top + height);
        if (!outside) _chrome.ShowHeaderInside();
        UpdateLooks();
    }

    /// <summary>Runs every frame: header buttons, watching, then placement. Reports a change to rebuild for.</summary>
    public void UpdateInput(out bool changed)
    {
        changed = false;
        if (!Host.Exists) return;
        Host.UpdateGrip();

        changed = Host.TabCount != _tabs;
        bool overPanel = _chrome.PointerOver;
        if (HeaderOutside) _chrome.ShowHeaderOnHover(overPanel);
        _chrome.UpdateButtons();
        UpdateLooks();

        if (_chrome.HeaderShown)
        {
            if (_styleButton.Update())
            {
                _settings.Style.Value = _compact ? ProfessionStyle.List : ProfessionStyle.Compact;
                changed = true;
            }
            if (_pinButton.Update())
            {
                _settings.WatchedOnly.Value = !_settings.WatchedOnly.Value;
                changed = true;
            }
        }

        ProfessionSource.Profession clicked = null;
        foreach (var row in _rows)
            if (row.Profession != null && row.UpdateHover(overPanel) && Pointer.Clicked(row.Rect))
                clicked = row.Profession;
        foreach (var tile in _tiles)
            if (tile.Profession != null && tile.UpdateHover(overPanel) && Pointer.Clicked(tile.Rect))
                clicked = tile.Profession;
        if (clicked != null)
        {
            _settings.Watched.Toggle(clicked.Key);
            changed = true;
        }

        Host.Update(_dragHandles);
    }

    private void UpdateLooks()
    {
        _styleButton.Icon = _compact ? Icons.LayoutList : Icons.LayoutGrid;
        _styleButton.Tooltip = _compact ? "<b>List</b>\nRows with names and levels." : "<b>Compact</b>\nIcons with levels.";

        bool pinned = _settings.WatchedOnly.Value;
        _pinButton.Active = pinned;
        _pinButton.Tooltip = pinned
            ? "<b>Show all professions</b>\nAlso show the ones you don't watch."
            : "<b>Show watched only</b>\nClick a profession to watch it.";
    }

    // As a tab, the panel keeps its header in the compact style too, because the header holds the tabs.
    private bool HeaderOutside => _compact && _tabs == 0;

    private static void Hide(List<ProfessionRowView> views, int used)
    {
        for (int index = used; index < views.Count; index++) views[index].SetActive(false);
    }

    private static void Hide(List<ProfessionTileView> views, int used)
    {
        for (int index = used; index < views.Count; index++) views[index].SetActive(false);
    }
}
