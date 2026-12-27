using System;
using System.Collections.Generic;

namespace PocketCompendium.Core.Ui;

/// <summary>Panels that share one place on the screen, with a tab for each and one in front.</summary>
public sealed class PanelGroup
{
    internal readonly List<string> Ids = new();

    /// <summary>The panels in the order of their tabs, also those the player has closed.</summary>
    public IReadOnlyList<string> Members => Ids;

    /// <summary>The panel the player chose last.</summary>
    public string Front { get; internal set; }

    /// <summary>The width every tab lays out to, in canvas units, so switching doesn't change the window's size.</summary>
    public int Width { get; set; }

    /// <summary>The panel that shows: the chosen one, or the first open one while that is closed.</summary>
    public string Shown(Func<string, bool> open)
    {
        if (open(Front)) return Front;
        foreach (string id in Ids)
            if (open(id))
                return id;
        return null;
    }
}

/// <summary>Which panels the player combined. A panel is in one group at most, and a group holds at least two.</summary>
public sealed class PanelGroups
{
    private const char Separator = ',';
    private const char FrontMark = '*';
    private const char WidthMark = '=';

    private readonly List<PanelGroup> _groups = new();

    public IReadOnlyList<PanelGroup> All => _groups;

    public PanelGroup Of(string id)
    {
        foreach (var group in _groups)
            if (group.Ids.Contains(id))
                return group;
        return null;
    }

    /// <summary>Adds a panel, with everything it's combined with, after the tabs of another, and puts it
    /// in front. <paramref name="width"/> is the width of a group that this creates.</summary>
    public void Combine(string moved, string onto, int width)
    {
        var from = Of(moved);
        var to = Of(onto);
        if (moved == onto || (from != null && from == to)) return;
        if (to == null)
        {
            to = new PanelGroup { Width = width };
            to.Ids.Add(onto);
            _groups.Add(to);
        }

        if (from != null)
        {
            to.Ids.AddRange(from.Ids);
            _groups.Remove(from);
        }
        else
        {
            to.Ids.Add(moved);
        }
        to.Front = moved;
    }

    /// <summary>Takes a panel out of its group. The tab beside it comes to the front in its place.</summary>
    public void Separate(string id)
    {
        var group = Of(id);
        if (group == null) return;
        int index = group.Ids.IndexOf(id);
        group.Ids.RemoveAt(index);
        if (group.Ids.Count < 2) _groups.Remove(group);
        else if (group.Front == id) group.Front = group.Ids[Math.Max(0, index - 1)];
    }

    /// <summary>Moves a panel's tab to where another tab of its group is.</summary>
    public void MoveTo(string id, string place)
    {
        var group = Of(id);
        if (group == null || group != Of(place)) return;
        int index = group.Ids.IndexOf(place);
        group.Ids.Remove(id);
        group.Ids.Insert(index, id);
    }

    /// <summary>Puts a panel in front of its group. Returns whether that changed anything.</summary>
    public bool BringForward(string id)
    {
        var group = Of(id);
        if (group == null || group.Front == id) return false;
        group.Front = id;
        return true;
    }

    public void Clear() => _groups.Clear();

    /// <summary>One text per group: its panels in order, the front one marked with a star, and its width.</summary>
    public string[] Save()
    {
        var saved = new string[_groups.Count];
        for (int index = 0; index < saved.Length; index++)
        {
            var group = _groups[index];
            saved[index] = string.Join(Separator, group.Ids.ConvertAll(id => id == group.Front ? FrontMark + id : id)) + WidthMark + group.Width;
        }
        return saved;
    }

    /// <summary>Reads what <see cref="Save"/> wrote, and drops what doesn't form a group, such as after an edit by hand.</summary>
    public void Load(string[] saved)
    {
        _groups.Clear();
        foreach (string text in saved ?? Array.Empty<string>())
        {
            var group = new PanelGroup();
            string[] sides = (text ?? "").Split(WidthMark);
            if (sides.Length > 1 && int.TryParse(sides[1], out int width)) group.Width = width;
            foreach (string part in sides[0].Split(Separator, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                string id = part.TrimStart(FrontMark);
                if (id.Length == 0 || group.Ids.Contains(id) || Of(id) != null) continue;
                group.Ids.Add(id);
                if (part[0] == FrontMark) group.Front = id;
            }
            if (group.Ids.Count < 2) continue;
            group.Front ??= group.Ids[0];
            _groups.Add(group);
        }
    }
}
