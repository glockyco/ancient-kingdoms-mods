using System;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;

namespace BuildTool.Loader;

/// <summary>
/// Writes the MelonLoader zip's README.txt from <c>mods/INSTALL.md</c>, the one source of the install
/// steps, which the website's install guide also reads (<c>website/src/lib/mods/install-steps.ts</c>).
/// Each <c>## </c> heading is a numbered step, plain paragraphs are its text, <c>- </c> lines are a list,
/// whose notes for one system keep their <c>Label: </c>, and paragraphs after a <c>---</c> line close the
/// guide.
/// </summary>
public static class InstallReadme
{
    private const int Width = 78;
    private const string Placeholder = "{install}";

    /// <summary>The template with its <c>{install}</c> line replaced by the steps.</summary>
    /// <exception cref="InvalidDataException">The template or the steps don't have the expected shape.</exception>
    public static string Render(string template, string installMarkdown)
    {
        if (!template.Contains(Placeholder, StringComparison.Ordinal))
            throw new InvalidDataException($"The README template has no {Placeholder} line.");
        string text = template.Replace("\r\n", "\n").Replace(Placeholder, Steps(installMarkdown));
        return text.Replace("\n", "\r\n");
    }

    private static string Steps(string markdown)
    {
        var output = new StringBuilder();
        int step = 0;
        bool closed = false;
        foreach (var raw in Regex.Split(markdown.Replace("\r\n", "\n").Trim(), @"\n\s*\n"))
        {
            string block = raw.Trim();
            if (block.Length == 0) continue;
            if (block == "---" || closed)
            {
                if (closed) Paragraph(output, Inline(block), "", "");
                closed = true;
                continue;
            }
            if (block.StartsWith("## ", StringComparison.Ordinal))
            {
                step++;
                output.Append(step).Append(". ").Append(block[3..].Trim()).Append("\n\n");
                continue;
            }
            if (step == 0)
                throw new InvalidDataException($"Install text before the first step: {block}");
            if (block.StartsWith("- ", StringComparison.Ordinal))
            {
                foreach (var text in block.Split('\n'))
                {
                    string line = text.Trim();
                    if (!line.StartsWith("- ", StringComparison.Ordinal))
                        throw new InvalidDataException($"Install list line without \"- \": {text}");
                    Paragraph(output, Inline(line[2..]), "   - ", "     ");
                }
                continue;
            }
            Paragraph(output, Inline(block), "   ", "   ");
        }
        return output.ToString().TrimEnd('\n');
    }

    // Markdown inside a paragraph: code spans lose their backticks, and lines join with spaces.
    private static string Inline(string block) => block.Replace("\n", " ").Replace("`", "");

    private static void Paragraph(StringBuilder output, string text, string firstIndent, string indent)
    {
        var line = new StringBuilder(firstIndent);
        bool empty = true;
        foreach (var word in text.Split(' ', StringSplitOptions.RemoveEmptyEntries))
        {
            if (!empty && line.Length + 1 + word.Length > Width)
            {
                output.Append(line.ToString().TrimEnd()).Append('\n');
                line.Clear().Append(indent);
                empty = true;
            }
            if (!empty) line.Append(' ');
            line.Append(word);
            empty = false;
        }
        output.Append(line.ToString().TrimEnd()).Append("\n\n");
    }
}
