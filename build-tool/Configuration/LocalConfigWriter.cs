using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Xml;
using System.Xml.Linq;

namespace BuildTool.Configuration;

public static class LocalConfigWriter
{
    /// <summary>
    /// Sets the four settings that setup asks for and keeps every other one in the file, such as
    /// <c>HOTREPL_ENDPOINT</c>. A file that is no valid XML is replaced.
    /// </summary>
    public static void Write(
        string path,
        string gamePath,
        string exportPath,
        string winePath,
        string winePrefix)
    {
        var project = Load(path);
        Set(project, "ANCIENT_KINGDOMS_PATH", gamePath);
        Set(project, "DATA_EXPORT_PATH", exportPath);
        Set(project, "WINE_PATH", winePath);
        Set(project, "WINE_PREFIX", winePrefix);

        var tempPath = path + ".tmp";
        File.WriteAllText(tempPath, project + Environment.NewLine);
        File.Move(tempPath, path, overwrite: true);
    }

    private static XElement Load(string path)
    {
        if (File.Exists(path))
        {
            try
            {
                if (XDocument.Load(path).Root is { } root) return root;
            }
            catch (XmlException)
            {
            }
        }

        return new XElement("Project");
    }

    private static void Set(XElement project, string name, string value)
    {
        var setting = project.Elements("PropertyGroup").Elements(name).LastOrDefault();
        if (setting != null)
        {
            setting.Value = value;
            return;
        }

        var group = project.Element("PropertyGroup");
        if (group == null)
        {
            group = new XElement("PropertyGroup");
            project.Add(group);
        }
        group.Add(new XElement(name, value));
    }

    public static void NoteChanges(
        IReadOnlyDictionary<string, string> existing,
        string gamePath,
        string exportPath,
        string winePath,
        string winePrefix,
        TextWriter output)
    {
        NoteChange(existing, "ANCIENT_KINGDOMS_PATH", gamePath, output);
        NoteChange(existing, "DATA_EXPORT_PATH", exportPath, output);
        NoteChange(existing, "WINE_PATH", winePath, output);
        NoteChange(existing, "WINE_PREFIX", winePrefix, output);
    }

    private static void NoteChange(
        IReadOnlyDictionary<string, string> existing,
        string key,
        string newValue,
        TextWriter output)
    {
        if (existing.TryGetValue(key, out var old) && old != newValue)
            output.WriteLine($"  Updated {key} (was: {old})");
    }
}
