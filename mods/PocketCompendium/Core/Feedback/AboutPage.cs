using System;
using System.Collections.Generic;
using System.Diagnostics;
using MelonLoader.Utils;
using PocketCompendium.Core.Features;
using PocketCompendium.Core.Ui;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Core.Feedback;

/// <summary>
/// The settings window's last page: which Pocket Compendium runs, where the project lives, and the
/// report and idea actions.
/// </summary>
public sealed class AboutPage : ISettingsContent
{
    private const float RowHeight = 30f;
    private const float AddressX = 150f;

    private static readonly Color RowHover = new(1f, 1f, 1f, 0.04f);

    private readonly string _version;
    private readonly string _build;
    private readonly List<LinkRow> _links = new();

    private ButtonView _report;
    private ButtonView _idea;
    private ButtonView _logFolder;

    // What the feedback buttons opened: nothing yet, the places to report a problem, or the
    // places to suggest an idea. Survives rebuilds of the page while the game runs.
    private Places _places;
    private string _problemForm = ProblemReport.FormUrl;

    /// <param name="build">The commit the mod was built from. The page and reports show its first
    /// seven characters, which GitHub also links to the commit.</param>
    public AboutPage(string version, string build, IReadOnlyList<Feature> features)
    {
        _version = version;
        _build = build.Length > 7 ? build.Substring(0, 7) : build;
        ReportAction.Configure(this, _version, _build, features);
    }

    public string Title => "About";

    public Sprite Icon => Icons.Info;

    public bool Stale => false;

    public float Build(RectTransform parent, float x, float y, float width)
    {
        float top = y;
        var version = HudFactory.Label("version", parent, 12.5f, Theme.Muted, Align.Left);
        HudFactory.TopLeft(version.Rect, x, y, width, 18f);
        version.Value = $"Version {_version}, build {_build}, by WoW_Much";
        y += 20f;
        y += Wrapped("fanMade", parent, "A fan-made mod. Please report its problems here, not to the game's developers.", x, y, width, 12.5f, Theme.Muted).Rect.sizeDelta.y + 12f;

        var divider = HudFactory.Box("divider", parent, Theme.Line);
        HudFactory.TopLeft(divider, x, y, width, 1f);
        y += 16f;

        y = Section(parent, "Links", x, y, width);
        _links.Add(new LinkRow(parent, Icons.Globe, "Website", "ancient-kingdoms.compendiums.org", ModLinks.Site, x, y, width));
        y += RowHeight + 2f;
        _links.Add(new LinkRow(parent, Icons.Code, "Source", "github.com/glockyco/ancient-kingdoms-mods", ModLinks.Source, x, y, width));
        y += RowHeight + 2f;
        _links.Add(new LinkRow(parent, Icons.MessageCircle, "Community", "Ancient Kingdoms Discord", ModLinks.Discord, x, y, width));
        y += RowHeight + 2f;
        _links.Add(new LinkRow(parent, Icons.Coffee, "Support", "ko-fi.com/wowmuch", ModLinks.KoFi, x, y, width));
        y += RowHeight + 14f;

        y = Section(parent, "Feedback", x, y, width);
        _report = new ButtonView(parent, "Report a problem", ButtonStyle.Primary, 170f, 32f);
        HudFactory.TopLeft(_report.Rect, x, y, 170f, 32f);
        _idea = new ButtonView(parent, "Suggest an idea", ButtonStyle.Secondary, 160f, 32f);
        HudFactory.TopLeft(_idea.Rect, x + 182f, y, 160f, 32f);
        y += 42f;

        switch (_places)
        {
            case Places.Problem:
                y += Wrapped("problem", parent, "Your setup's details are on your clipboard. Choose where to report, and paste them in:", x, y, width, 12f, Theme.Muted).Rect.sizeDelta.y + 6f;
                y = PlaceRows(parent, "Problem form, details filled in", _problemForm, x, y, width);
                y += Wrapped("log", parent, "Please attach MelonLoader/Latest.log too.", x, y, width, 12f, Theme.Muted).Rect.sizeDelta.y + 8f;
                _logFolder = new ButtonView(parent, "Open the log folder", ButtonStyle.Secondary, 160f, 28f);
                HudFactory.TopLeft(_logFolder.Rect, x, y, 160f, 28f);
                y += 28f;
                break;
            case Places.Idea:
                y += Wrapped("idea", parent, "Choose where to share your idea:", x, y, width, 12f, Theme.Muted).Rect.sizeDelta.y + 6f;
                y = PlaceRows(parent, "Idea form", ModLinks.IdeasForm, x, y, width);
                break;
            default:
                y += Wrapped("places", parent, "You choose where: the #compendium channel on the game's Discord, a message to wow_much, the Steam guide, or a form on GitHub.", x, y, width, 12f, Theme.Dim).Rect.sizeDelta.y;
                break;
        }

        return y - top;
    }

    /// <summary>Shows the places to report a problem, with the GitHub row opening <paramref name="form"/>.</summary>
    internal void ShowProblemPlaces(string form)
    {
        _problemForm = form;
        _places = Places.Problem;
    }

    // In the order in which reports are preferred, as on the website.
    private float PlaceRows(RectTransform parent, string github, string githubUrl, float x, float y, float width)
    {
        _links.Add(new LinkRow(parent, Icons.MessageCircle, "Discord Server", "#compendium", ModLinks.Discord, x, y, width));
        y += RowHeight + 2f;
        _links.Add(new LinkRow(parent, Icons.MessageCircle, "Discord DM", "wow_much", ModLinks.DirectMessage, x, y, width));
        y += RowHeight + 2f;
        _links.Add(new LinkRow(parent, Icons.BookOpen, "Steam Guide", "comment on the guide", ModLinks.SteamGuide, x, y, width));
        y += RowHeight + 2f;
        _links.Add(new LinkRow(parent, Icons.Code, "GitHub", github, githubUrl, x, y, width));
        return y + RowHeight + 8f;
    }

    public void HandleInput()
    {
        foreach (var link in _links)
            if (link.Update())
                Application.OpenURL(link.Url);

        if (_report.Update()) ReportAction.Open();
        if (_idea.Update())
        {
            _places = Places.Idea;
            SettingsWindow.Current.OpenPage(this, toEnd: true);
        }
        if (_logFolder != null && _logFolder.Update()) OpenLogFolder();
    }

    public void Clear()
    {
        _links.Clear();
        _report = null;
        _idea = null;
        _logFolder = null;
    }

    private enum Places { None, Problem, Idea }

    // Under Wine, a shell-opened folder appears in Wine's own file manager, which can't hand the
    // log to the player's browser. winebrowser passes the URL to the host system instead, which
    // opens Finder on macOS.
    private static void OpenLogFolder()
    {
        string url = new Uri(MelonEnvironment.MelonLoaderDirectory).AbsoluteUri;
        if (SetupReader.UnderWine)
        {
            try
            {
                Process.Start(new ProcessStartInfo("winebrowser.exe", url) { UseShellExecute = false });
                return;
            }
            catch (Exception exception)
            {
                Log.Warning($"Could not open the log folder through winebrowser: {exception.Message}");
            }
        }

        Application.OpenURL(url);
    }

    private static float Section(RectTransform parent, string title, float x, float y, float width)
    {
        var label = HudFactory.Label("section", parent, 10.5f, Theme.GroupTitle, Align.Left);
        label.Text.characterSpacing = 14f;
        HudFactory.TopLeft(label.Rect, x, y, width, 16f);
        label.Value = title.ToUpperInvariant();
        return y + 22f;
    }

    private static Label Wrapped(string name, RectTransform parent, string text, float x, float y, float width, float size, Color color)
    {
        var label = HudFactory.Label(name, parent, size, color, Align.Left);
        label.Text.textWrappingMode = Il2CppTMPro.TextWrappingModes.Normal;
        label.Text.overflowMode = Il2CppTMPro.TextOverflowModes.Overflow;
        label.Text.alignment = Il2CppTMPro.TextAlignmentOptions.TopLeft;
        label.Value = text;
        HudFactory.TopLeft(label.Rect, x, y, width, label.Text.GetPreferredValues(text, width, 0f).y);
        return label;
    }

    private sealed class LinkRow
    {
        private readonly Image _background;
        private readonly Image _external;
        private readonly Label _address;

        public LinkRow(RectTransform parent, Sprite icon, string label, string address, string url, float x, float y, float width)
        {
            Url = url;
            _background = HudFactory.Sliced("link", parent, Shapes.Rounded, Color.clear, cornerScale: 0.45f);
            _background.raycastTarget = true;
            Rect = HudFactory.TopLeft(_background, x - 8f, y, width + 16f, RowHeight);

            var image = HudFactory.Tinted("icon", Rect, icon, Theme.Control);
            HudFactory.TopLeft(image, 8f, (RowHeight - 16f) / 2f, 16f, 16f);
            var name = HudFactory.Label("label", Rect, 13.5f, Theme.Text, Align.Left);
            HudFactory.TopLeft(name.Rect, 32f, 0f, AddressX - 32f, RowHeight);
            name.Value = label;
            _address = HudFactory.Label("address", Rect, 13f, Theme.Ready, Align.Left);
            HudFactory.TopLeft(_address.Rect, AddressX + 8f, 0f, width - AddressX - 30f, RowHeight);
            _address.Value = address;
            _external = HudFactory.Tinted("external", Rect, Icons.ExternalLink, Theme.Dim);
            HudFactory.TopLeft(_external, width - 6f, (RowHeight - 14f) / 2f, 14f, 14f);
        }

        public RectTransform Rect { get; }

        public string Url { get; }

        public bool Update()
        {
            bool hovered = Pointer.Over(Rect);
            _background.color = hovered ? RowHover : Color.clear;
            _external.color = hovered ? Theme.Ready : Theme.Dim;
            return Pointer.Clicked(Rect);
        }
    }
}
