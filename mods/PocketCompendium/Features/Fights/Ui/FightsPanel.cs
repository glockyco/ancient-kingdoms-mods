using System;
using System.Collections.Generic;
using System.Linq;
using PocketCompendium.Core.Features;
using PocketCompendium.Core.Game;
using PocketCompendium.Core.Text;
using PocketCompendium.Core.Ui;
using PocketCompendium.Features.Fights.Model;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Features.Fights.Ui;

internal enum FightView
{
    Damage,
    Healing,
    Taken,
    Deaths,
}

/// <summary>
/// The Fights window. Its header steps through the fights, its tabs choose what to compare, and
/// below them everyone has a row that opens to their skills, or each death one that opens to the
/// hits before it.
/// </summary>
internal sealed class FightsPanel
{
    private const float ControlSize = 22f;
    private const float ControlIconSize = 15f;
    private const float StepIconSize = 9f;
    private const float EnemiesWidth = 164f;
    private const float ColumnsHeight = 22f;
    private const float EmptyHeight = 64f;
    private const float FooterPad = 12f;
    private const float FooterLine = 14f;
    private const float ScrollStep = 54f;

    // Room for the arrows and the longest usual name with its time between them.
    private const float StepsWidth = 290f;
    private const float IdleSeconds = 0.5f;

    private static readonly string[] ViewNames = { "Damage", "Healing", "Taken", "Deaths" };

    private readonly FightsSettings _settings;
    private readonly Feature _feature;
    private readonly FightRecorder _recorder;
    private readonly FightLook _look;
    private readonly Func<bool> _complete;
    private readonly List<PersonRow> _people = new();
    private readonly List<SkillRow> _skills = new();
    private readonly List<DeathRow> _deaths = new();
    private readonly List<DeathSummaryRow> _summaries = new();
    private readonly List<MomentRow> _moments = new();
    private readonly List<RectTransform> _dragHandles = new();
    private readonly HashSet<string> _openPeople = new(StringComparer.Ordinal);
    private readonly HashSet<Death> _openDeaths = new();

    private PanelChrome _chrome;
    private RectTransform _header;
    private IconButton _back;
    private IconButton _on;
    private Label _name;
    private Label _length;
    private HoverText _nameTooltip;
    private IconButton _clearButton;
    private IconButton _settingsButton;
    private IconButton _lockButton;
    private IconButton _closeButton;
    private HoverText _lockTooltip;
    private FightTabs _tabs;
    private SegmentedView _enemies;
    private IconButton _sizeButton;
    private HoverText _sizeTooltip;
    private SmallList _small;
    private RectTransform _columns;
    private Label[] _columnNames;
    private RectTransform _viewport;
    private RectTransform _content;
    private Label _empty;
    private Label _footer;

    private FightView _view;
    private bool _bossOnly;
    private int _tabCount;
    private float _contentHeight;
    private float _viewportHeight;
    private float _scroll;
    private bool _pointerOver;
    private float _nextIdle;

    /// <param name="complete">Whether everything the recorder is fed from still works in this world.</param>
    public FightsPanel(FightsSettings settings, Feature feature, FightRecorder recorder, FightLook look, Func<bool> complete)
    {
        _settings = settings;
        _feature = feature;
        _recorder = recorder;
        _look = look;
        _complete = complete;
        Choice = new FightChoice(recorder);
    }

    private PanelHost Host => _settings.Panel;
    private bool Large => _settings.Large.Value;

    // Alone, the small list hides its header until the pointer is on it. As a tab, the header holds the tabs.
    private bool HeaderInside => Large || _tabCount > 0;
    private Tally SmallTally => _view == FightView.Deaths ? Tally.Damage : (Tally)(int)_view;
    public bool Exists => Host.Exists;
    public FightChoice Choice { get; }

    public void Create()
    {
        if (Host.Exists) return;
        Host.Create();
        var root = Host.Rect;
        _chrome = new PanelChrome(root, Host);
        _header = _chrome.Header;
        _chrome.Title.Value = "Fights";

        _closeButton = ControlButton(Icons.X, 0, out var closeTooltip);
        closeTooltip.Text = "<b>Close</b>";
        _lockButton = ControlButton(Icons.LockOpen, 1, out _lockTooltip);
        _settingsButton = ControlButton(Icons.Sliders, 2, out var settingsTooltip);
        settingsTooltip.Text = "<b>Settings</b>\n" + ModText.Name + "'s settings, on the Fights page.";
        _sizeButton = ControlButton(Icons.ChevronsDownUp, 3, out _sizeTooltip);
        _clearButton = ControlButton(Icons.RefreshCw, 4, out var clearTooltip);
        clearTooltip.Text = "<b>Start over</b>\nForgets every fight so far.";

        _back = StepButton(90f, out var backTooltip);
        backTooltip.Text = "<b>Earlier fight</b>";
        _on = StepButton(-90f, out var onTooltip);
        onTooltip.Text = "<b>Later fight</b>\nAfter the latest come all fights together.";
        _name = HudFactory.Label("fight", _header, 13.5f, Theme.Text, Align.Center, bold: true);
        _name.Text.raycastTarget = true;
        _nameTooltip = new HoverText(_name.Rect);
        _length = HudFactory.Label("length", _header, 12.5f, Theme.Muted, Align.Left);

        _tabs = new FightTabs(root, ViewNames);
        _enemies = new SegmentedView(_tabs.Rect, EnemiesWidth, new[] { "All enemies", "Boss only" });

        _columns = HudFactory.Rect("columns", root).GetComponent<RectTransform>();
        _columnNames = FightColumns.Labels(_columns, 11.5f, numbers: false);
        var line = HudFactory.Box("line", _columns, Theme.RowLine);
        HudFactory.Place(line, Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 1f));

        _viewport = HudFactory.Rect("viewport", root).GetComponent<RectTransform>();
        _viewport.gameObject.AddComponent<RectMask2D>();
        _content = HudFactory.Rect("content", _viewport).GetComponent<RectTransform>();
        _content.anchorMin = _content.anchorMax = new Vector2(0f, 1f);
        _content.pivot = new Vector2(0f, 1f);

        _empty = HudFactory.Label("empty", _content, 13f, Theme.Muted, Align.Center);
        _empty.Text.textWrappingMode = Il2CppTMPro.TextWrappingModes.Normal;
        _footer = HudFactory.Label("footer", root, 11.5f, Theme.Muted, Align.Left);
        _footer.Text.textWrappingMode = Il2CppTMPro.TextWrappingModes.Normal;
        _small = new SmallList(root);

        // The small list's header lies outside the window, over whatever is there.
        _header.SetAsLastSibling();
        Host.LeastWidth = _tabs.Width + EnemiesWidth + 2f * FightColumns.Edge;

        _dragHandles.Clear();
        _dragHandles.Add(_header);
    }

    public void Destroy()
    {
        Host.Destroy();
        _people.Clear();
        _skills.Clear();
        _deaths.Clear();
        _summaries.Clear();
        _moments.Clear();
        _dragHandles.Clear();
    }

    public void SetVisible(bool visible) => Host.SetVisible(visible);

    /// <summary>Shows the newest fight in one view of the large window, with one person's skills open.</summary>
    public void ShowPerson(string personId, bool healing)
    {
        Choice.Follow();
        SetView(healing ? FightView.Healing : FightView.Damage);
        OpenPerson(personId);
    }

    /// <summary>Shows what led to one death in the large window.</summary>
    public void ShowDeath(Fight fight, Death death)
    {
        Choice.Show(fight);
        _settings.SetLarge(true);
        SetView(FightView.Deaths);
        _openDeaths.Clear();
        _openDeaths.Add(death);
    }

    /// <summary>Fills the window from the recorder.</summary>
    public void Rebuild(double now)
    {
        var fight = Choice.Fight;
        var ledger = Choice.All ? Everything() : fight?.Ledger;
        bool large = Large;
        _tabCount = Host.TabCount;
        // The columns of the large view need more room than the other tabs.
        Host.OwnWidth = large;
        Host.ResizesHeight = large;
        _small.SetActive(!large);
        _tabs.Rect.gameObject.SetActive(large);
        _viewport.gameObject.SetActive(large);
        Host.Resizable = HeaderInside;
        float width = HeaderInside ? Host.Width : SmallList.Width;
        FillHeader(fight, ledger, now, width);
        if (large)
        {
            FillLarge(ledger);
        }
        else
        {
            _columns.gameObject.SetActive(false);
            _footer.SetActive(false);
            // As a tab, the header has no room for a fight's name, so an earlier one names itself in the list.
            string name = _tabCount == 0 || Choice.Latest ? null : Choice.All ? "All fights" : NameOf(fight);
            float top = HeaderInside ? PanelChrome.HeaderHeight : 0f;
            Host.SetFittedSize(width, top + _small.Fill(ledger, SmallTally, name, top, width));
        }
        PlaceHeader();
        UpdateLooks();
    }

    private void FillLarge(Ledger ledger)
    {
        float width = Host.Width;
        float top = PanelChrome.HeaderHeight;
        HudFactory.TopLeft(_tabs.Rect, 0f, top, width, FightTabs.Height);
        top += FightTabs.Height;

        bool sums = _view != FightView.Deaths;
        bool enemies = ledger is { HasBoss: true } && (_view is FightView.Damage or FightView.Taken);
        _enemies.Rect.gameObject.SetActive(enemies);
        if (enemies)
        {
            _enemies.Set(_bossOnly ? 1 : 0);
            HudFactory.TopLeft(_enemies.Rect, width - FightColumns.Edge - EnemiesWidth, (FightTabs.Height - SegmentedView.Height) / 2f, EnemiesWidth, SegmentedView.Height);
        }

        int people = 0;
        int skills = 0;
        int deaths = 0;
        int summaries = 0;
        int moments = 0;
        float y = 0f;
        string empty = null;
        if (ledger == null)
        {
            empty = "No fights yet.\nHit an enemy and the fight shows up here.";
        }
        else if (sums)
        {
            var tally = (Tally)(int)_view;
            var rows = FightTable.Rows(ledger, tally, _bossOnly && enemies);
            long highest = rows.Count > 0 ? rows[0].Amount : 0;
            foreach (var line in rows)
            {
                // A guest only knows the sum of what someone healed, so there is nothing to open.
                bool opens = tally != Tally.Healing || line.Skills.Any(skill => skill.Cause.Skill != null);
                bool open = opens && _openPeople.Contains(line.Person.Id);
                var row = Next(_people, ref people, () => new PersonRow(_content));
                row.Set(line, open, opens, highest, ledger.Length, tally, Choice.All, width);
                y = Put(row, y, width, PersonRow.Height);
                if (!open) continue;
                foreach (var skill in line.Skills)
                {
                    var under = Next(_skills, ref skills, () => new SkillRow(_content));
                    under.Set(skill, tally, _look, width);
                    y = Put(under, y, width, SkillRow.Height);
                }
            }
            if (rows.Count == 0) empty = _view switch
            {
                FightView.Healing => "No healing in this fight.",
                FightView.Taken => "Nobody was hit in this fight.",
                _ => "No damage in this fight.",
            };
        }
        else
        {
            // The newest death first, as the one people open the window for.
            for (int index = ledger.Deaths.Count - 1; index >= 0; index--)
            {
                var death = ledger.Deaths[index];
                bool open = _openDeaths.Contains(death);
                var row = Next(_deaths, ref deaths, () => new DeathRow(_content));
                row.Set(death, open, Choice.All, width);
                y = Put(row, y, width, DeathRow.Height);
                if (!open) continue;
                var summary = Next(_summaries, ref summaries, () => new DeathSummaryRow(_content));
                y = Put(summary, y, width, summary.Set(death, _look, width));
                var steps = DeathStep.Of(death);
                for (int step = 0; step < steps.Count; step++)
                {
                    var moment = Next(_moments, ref moments, () => new MomentRow(_content));
                    moment.Set(steps[step], death.Moments[^1].At, step == steps.Count - 1, _look, width);
                    y = Put(moment, y, width, MomentRow.Height);
                }
            }
            if (ledger.Deaths.Count == 0) empty = Choice.All ? "Nobody died." : "Nobody died in this fight.";
        }
        Hide(_people, people);
        Hide(_skills, skills);
        Hide(_deaths, deaths);
        Hide(_summaries, summaries);
        Hide(_moments, moments);

        bool columns = sums && empty == null;
        _columns.gameObject.SetActive(columns);
        if (columns)
        {
            string[] names = _view == FightView.Healing ? FightColumns.Healing : FightColumns.Damage;
            for (int index = 0; index < names.Length; index++) _columnNames[index].Value = names[index];
            HudFactory.TopLeft(_columns, 0f, top, width, ColumnsHeight);
            FightColumns.Place(_columnNames, width, ColumnsHeight);
            top += ColumnsHeight;
        }

        _empty.SetActive(empty != null);
        if (empty != null)
        {
            _empty.Value = empty;
            HudFactory.TopLeft(_empty.Rect, 16f, 0f, width - 32f, EmptyHeight);
            y = EmptyHeight;
        }

        string note = ledger != null ? FightText.Footer(!GameAccess.HostsServer, _complete()) : null;
        bool footer = note != null;
        _footer.SetActive(footer);
        if (footer) _footer.Value = note;
        float bottom = footer ? FooterPad + FooterLine * note.Split('\n').Length : 0f;

        _contentHeight = y;
        _viewportHeight = Mathf.Min(y, Mathf.Max(EmptyHeight, Host.MaxHeight - top - bottom));
        _scroll = Mathf.Clamp(_scroll, 0f, Mathf.Max(0f, _contentHeight - _viewportHeight));
        HudFactory.TopLeft(_viewport, 0f, top, width, _viewportHeight);
        _content.sizeDelta = new Vector2(width, _contentHeight);
        _content.anchoredPosition = new Vector2(0f, _scroll);
        if (footer) HudFactory.TopLeft(_footer.Rect, FightColumns.Edge, top + _viewportHeight, width - 2f * FightColumns.Edge, bottom);
        Host.SetFittedSize(width, top + _viewportHeight + bottom);
    }

    /// <summary>Runs every frame: buttons, rows and scrolling, then placement. Reports a change to rebuild for.</summary>
    public void UpdateInput(out bool changed)
    {
        changed = false;
        if (!Host.Exists) return;
        changed = Host.TabCount != _tabCount;

        // Most of the time the pointer is elsewhere, and asking every row about it adds up. One more
        // round after it left puts the hover looks back.
        bool over = Pointer.Over(Host.Rect) || Pointer.Over(_header);
        if (!over && !_pointerOver && !Host.Moving && Time.unscaledTime < _nextIdle) return;
        _pointerOver = over;
        _nextIdle = Time.unscaledTime + IdleSeconds;
        Host.UpdateGrip();
        PlaceHeader();
        UpdateLooks();

        if (_closeButton.Update()) _settings.Show(false);
        if (_settingsButton.Update()) SettingsWindow.Current?.Open(_feature);
        if (_lockButton.Update())
        {
            // Under Lock all the panel's own lock cannot unlock it, so the click leads to the switch that can.
            if (PanelHost.LockAll()) SettingsWindow.Current?.OpenLayout();
            else Host.Locked = !Host.Locked;
        }
        if (_sizeButton.Update())
        {
            _settings.SetLarge(!Large);
            changed = true;
        }
        if (!Large && !changed)
        {
            if (_small.TopClicked())
            {
                SetView(SmallTally switch
                {
                    Tally.Damage => FightView.Healing,
                    Tally.Healing => FightView.Taken,
                    _ => FightView.Damage,
                });
                changed = true;
            }
            string person = _small.PersonClicked();
            if (person != null)
            {
                SetView((FightView)(int)SmallTally);
                OpenPerson(person);
                changed = true;
            }
        }
        if (_clearButton.Rect.gameObject.activeSelf && _clearButton.Update())
        {
            _recorder.Clear();
            _openDeaths.Clear();
            Choice.Follow();
            changed = true;
        }
        if (_back.Update() && Choice.CanGoBack)
        {
            Choice.Back();
            changed = true;
        }
        if (_on.Update() && Choice.CanGoOn)
        {
            Choice.On();
            changed = true;
        }

        int tab = _tabs.Update((int)_view);
        if (tab >= 0 && tab != (int)_view)
        {
            SetView((FightView)tab);
            changed = true;
        }
        if (_enemies.Rect.gameObject.activeSelf && Pointer.Clicked(_enemies.Rect))
        {
            _bossOnly = _enemies.OptionAtPointer() == 1;
            changed = true;
        }

        bool inView = Pointer.Over(_viewport);
        foreach (var row in _people)
        {
            if (!row.Update(inView)) continue;
            Toggle(_openPeople, row.PersonId);
            changed = true;
        }
        foreach (var row in _deaths)
        {
            if (!row.Update(inView)) continue;
            Toggle(_openDeaths, row.Death);
            changed = true;
        }

        if (inView && Pointer.Scroll != 0f && _contentHeight > _viewportHeight)
        {
            _scroll = Mathf.Clamp(_scroll - Pointer.Scroll * ScrollStep, 0f, _contentHeight - _viewportHeight);
            _content.anchoredPosition = new Vector2(0f, _scroll);
        }

        Host.Update(_dragHandles);
    }

    // The sum of all finished fights, with the running one on top.
    private Ledger Everything()
    {
        if (_recorder.Current == null) return _recorder.All;
        var all = new Ledger();
        all.Add(_recorder.All);
        all.Add(_recorder.Current.Ledger);
        return all;
    }

    private void SetView(FightView view)
    {
        _view = view;
        _scroll = 0f;
    }

    private void OpenPerson(string personId)
    {
        _settings.SetLarge(true);
        _openPeople.Clear();
        _openPeople.Add(personId);
    }

    // Alone, the small list keeps its header hidden until the pointer is on it, and then shows it above
    // itself, or below at the top of the screen.
    private void PlaceHeader()
    {
        bool shown = HeaderInside || _pointerOver || Host.Moving;
        if (_header.gameObject.activeSelf != shown) _header.gameObject.SetActive(shown);
        if (HeaderInside) _header.anchoredPosition = Vector2.zero;
        else Host.PlaceOutside(_header);
    }

    private void FillHeader(Fight fight, Ledger ledger, double now, float width)
    {
        // The small list has room for the arrows, the size and closing. It shows the length itself.
        bool large = Large;
        bool clear = large && Choice.All;
        _clearButton.Rect.gameObject.SetActive(clear);
        _lockButton.Rect.gameObject.SetActive(HeaderInside);
        PlaceControl(_lockButton, large ? 1 : 2);
        _settingsButton.Rect.gameObject.SetActive(large);
        _length.SetActive(large);
        PlaceControl(_sizeButton, large ? 3 : 1);
        if (!large && _tabCount > 0)
        {
            FillTabHeader(width);
            return;
        }
        _name.SetActive(true);
        _name.LocalizedValue = Choice.All ? "All fights" : fight == null ? "" : NameOf(fight);
        _length.Value = ledger != null ? FightText.Clock(ledger.Length) : "";
        _nameTooltip.Text = Choice.All
            ? "<b>All fights</b>\nEvery fight since you started the game, without the time between them."
            : fight == null ? null
            : "<b>" + (fight == _recorder.Current ? "This fight" : "Fight") + "</b>\n" + Choice.Place + " of " + Choice.Count +
              ", started " + FightText.Ago(now - fight.StartedAt) + ".";

        float afterTabs = _chrome.LayoutHeader(width, 60f, width);
        _chrome.Title.SetActive(_tabCount == 0 && (large || ledger == null));
        float left = _tabCount > 0 ? afterTabs : large ? 10f + Mathf.Ceil(_chrome.Title.PreferredWidth) + 10f : 2f;
        float right = width - 8f - (large ? clear ? 5f : 4f : 2f) * (ControlSize + 4f) - (large ? 4f : 0f);
        float lengthWidth = large ? Mathf.Ceil(_length.PreferredWidth) + 2f : 0f;
        float middle = PanelChrome.AccentHeight + (PanelChrome.BarHeight - ControlSize) / 2f;
        left = Mathf.Max(left, right - StepsWidth);
        float room = right - left - 2f * ControlSize - 8f - (large ? lengthWidth + 8f : 0f);
        float nameWidth = Mathf.Min(room, Mathf.Ceil(_name.PreferredWidth) + 2f);
        // The arrows stay where they are while the name between them changes.
        float gap = (room - nameWidth) / 2f;
        PlaceStep(_back, left, middle);
        PlaceStep(_on, right - ControlSize, middle);
        float x = left + ControlSize + 4f + gap;
        HudFactory.TopLeft(_name.Rect, x, PanelChrome.AccentHeight, nameWidth, PanelChrome.BarHeight);
        HudFactory.TopLeft(_length.Rect, x + nameWidth + 8f, PanelChrome.AccentHeight, lengthWidth, PanelChrome.BarHeight);
    }

    // The small list as a tab: the arrows beside the other buttons, and the name only below them.
    private void FillTabHeader(float width)
    {
        _name.SetActive(false);
        _length.SetActive(false);
        float controls = 8f + 5f * (ControlSize + 4f);
        _chrome.LayoutHeader(width, 0f, controls);
        float middle = PanelChrome.AccentHeight + (PanelChrome.BarHeight - ControlSize) / 2f;
        PlaceStep(_back, width - controls + 4f, middle);
        PlaceStep(_on, width - controls + ControlSize + 8f, middle);
    }

    // A fight without an enemy is a death by a trap or by poison that went on for long.
    private static string NameOf(Fight fight)
    {
        string name = fight.Name ?? (fight.Ledger.Deaths.Count > 0 ? fight.Ledger.Deaths[0].Blow?.Source : null);
        return name != null ? GameText.EntityName(name) : "Trap";
    }

    private void UpdateLooks()
    {
        bool locked = Host.EffectivelyLocked;
        _lockButton.Icon = locked ? Icons.Lock : Icons.LockOpen;
        _lockButton.Active = locked;
        _lockTooltip.Text = PanelHost.LockAll()
            ? "<b>Panels locked</b>\nEvery panel is locked. Click to turn off Lock all panels in General."
            : locked
                ? "<b>Unlock panel</b>\nAllow dragging from the header and resizing from the corner."
                : "<b>Lock panel</b>\nPrevent dragging and resizing.";
        _back.Rect.gameObject.SetActive(Choice.CanGoBack);
        _on.Rect.gameObject.SetActive(Choice.CanGoOn);
        _sizeButton.Icon = Large ? Icons.ChevronsDownUp : Icons.ChevronsUpDown;
        _sizeTooltip.Text = Large ? "<b>Make small</b>\nNames, amounts per second and shares." : "<b>Make large</b>\nSkills, damage taken and deaths.";
    }

    private IconButton ControlButton(Sprite icon, int slot, out HoverText tooltip)
    {
        var button = new IconButton(_header, icon, ControlSize, ControlIconSize);
        PlaceControl(button, slot);
        tooltip = new HoverText(button.Rect);
        return button;
    }

    private static void PlaceControl(IconButton button, int slot)
    {
        var rect = button.Rect;
        rect.anchorMin = rect.anchorMax = new Vector2(1f, 0.5f);
        rect.pivot = new Vector2(1f, 0.5f);
        rect.anchoredPosition = new Vector2(-8f - slot * (ControlSize + 4f), -PanelChrome.AccentHeight / 2f);
    }

    private IconButton StepButton(float turn, out HoverText tooltip)
    {
        var button = new IconButton(_header, Shapes.Triangle, ControlSize, StepIconSize);
        button.Rect.localRotation = Quaternion.Euler(0f, 0f, turn);
        tooltip = new HoverText(button.Rect);
        return button;
    }

    // Placed by its centre, which its turn leaves in place.
    private static void PlaceStep(IconButton button, float x, float y)
    {
        var rect = button.Rect;
        rect.anchorMin = rect.anchorMax = new Vector2(0f, 1f);
        rect.pivot = new Vector2(0.5f, 0.5f);
        rect.anchoredPosition = new Vector2(x + ControlSize / 2f, -y - ControlSize / 2f);
    }

    private static T Next<T>(List<T> pool, ref int used, Func<T> create) where T : FightRow
    {
        if (used == pool.Count) pool.Add(create());
        var row = pool[used++];
        row.SetActive(true);
        return row;
    }

    private static float Put(FightRow row, float y, float width, float height)
    {
        HudFactory.TopLeft(row.Rect, 0f, y, width, height);
        return y + height;
    }

    private static void Hide<T>(List<T> pool, int used) where T : FightRow
    {
        for (int index = used; index < pool.Count; index++) pool[index].SetActive(false);
    }

    private static void Toggle<T>(HashSet<T> open, T item)
    {
        if (!open.Remove(item)) open.Add(item);
    }
}
