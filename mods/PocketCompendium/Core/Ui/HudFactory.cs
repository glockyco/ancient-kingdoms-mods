using System;
using System.Collections.Generic;
using PocketCompendium.Core.Text;
using Il2CppTMPro;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Core.Ui;

public enum Align
{
    Left,
    Right,
    Center,
}

public sealed class Label
{
    public readonly GameObject Go;
    private readonly TextMeshProUGUI _text;
    private readonly bool _monospaced;
    private string _value = string.Empty;

    /// <summary>
    /// Glyph advances differ per digit in this font, so a countdown rendered as ordinary text
    /// shifts on every change. TMP monospaces each run of digits, which fixes the columns while
    /// letters and separators keep their own widths.
    /// </summary>
    private const string MonospaceOpen = "<mspace=0.55em>";
    private const string MonospaceClose = "</mspace>";

    public Label(GameObject go, TextMeshProUGUI text, bool monospaced = false)
    {
        Go = go;
        _text = text;
        _monospaced = monospaced;
    }

    public RectTransform Rect => Go.GetComponent<RectTransform>();

    /// <summary>The TextMeshPro component, for settings the factory does not cover.</summary>
    public TextMeshProUGUI Text => _text;

    /// <summary>The width the current text needs, in canvas units.</summary>
    public float PreferredWidth => _text.preferredWidth;

    public void SetActive(bool value)
    {
        if (Go.activeSelf != value) Go.SetActive(value);
    }

    public string Value
    {
        set
        {
            if (_value == value) return;

            _value = value;
            _text.text = _monospaced ? MonospaceDigits(value) : value;
        }
    }

    private static string MonospaceDigits(string value)
    {
        var text = new System.Text.StringBuilder(value.Length + 24);
        bool inRun = false;
        foreach (char c in value)
        {
            bool digit = c is >= '0' and <= '9';
            if (digit != inRun)
            {
                text.Append(digit ? MonospaceOpen : MonospaceClose);
                inRun = digit;
            }

            text.Append(c);
        }

        if (inRun) text.Append(MonospaceClose);
        return text.ToString();
    }

    /// <summary>Sets game text that can be Chinese or Japanese, with the game's font for it.</summary>
    public string LocalizedValue
    {
        set
        {
            GameText.ApplyFont(_text);
            Value = value;
        }
    }

    public Color Color
    {
        set
        {
            if (_text.color != value) _text.color = value;
        }
    }
}

public static class HudFactory
{
    private static readonly Dictionary<int, Material> OutlinedMaterials = new();
    private static readonly Dictionary<int, Material> ContourMaterials = new();

    /// <summary>
    /// Swells a label's letters, for a dark copy behind a small label. An outline is drawn half
    /// inside the letters, which turns small ones grey.
    /// </summary>
    public static void Contour(TextMeshProUGUI text)
    {
        var source = text.font.material;
        var key = source.GetInstanceID();
        if (!ContourMaterials.TryGetValue(key, out var material) || material == null)
        {
            material = new Material(source) { name = "PC_Contour" };
            material.SetFloat(ShaderUtilities.ID_FaceDilate, 0.75f);
            UnityEngine.Object.DontDestroyOnLoad(material);
            ContourMaterials[key] = material;
        }

        text.fontSharedMaterial = material;
    }

    /// <summary>
    /// Gives a label a thin black outline, for times drawn over portraits. The outline lives in a
    /// material shared per font, because TextMeshPro's <c>outlineWidth</c> throws on a label that
    /// has not woken yet, as one created under a hidden panel.
    /// </summary>
    public static void Outline(TextMeshProUGUI text)
    {
        var source = text.font.material;
        var key = source.GetInstanceID();
        if (!OutlinedMaterials.TryGetValue(key, out var material) || material == null)
        {
            material = new Material(source) { name = "PC_Outlined" };
            material.EnableKeyword(ShaderUtilities.Keyword_Outline);
            material.SetFloat(ShaderUtilities.ID_OutlineWidth, 0.28f);
            material.SetColor(ShaderUtilities.ID_OutlineColor, Color.black);
            UnityEngine.Object.DontDestroyOnLoad(material);
            OutlinedMaterials[key] = material;
        }

        text.fontSharedMaterial = material;
    }

    public static void Dispose()
    {
        foreach (var materials in new[] { OutlinedMaterials, ContourMaterials })
        {
            foreach (var material in materials.Values)
                if (material != null)
                    UnityEngine.Object.Destroy(material);
            materials.Clear();
        }
    }

    /// <summary>A nine-sliced image, such as a rounded panel from <see cref="Shapes.Rounded"/>.</summary>
    public static Image Sliced(string name, Transform parent, Sprite sprite, Color color, float cornerScale = 1f)
    {
        var image = Box(name, parent, color);
        image.sprite = sprite;
        image.type = Image.Type.Sliced;
        image.pixelsPerUnitMultiplier = cornerScale <= 0f ? 1f : 1f / cornerScale;
        return image;
    }

    /// <summary>An image of a whole sprite tinted with <paramref name="color"/>, such as a disc or an icon.</summary>
    public static Image Tinted(string name, Transform parent, Sprite sprite, Color color)
    {
        var image = Icon(name, parent, sprite);
        image.color = color;
        return image;
    }

    /// <summary>Places a rect <paramref name="x"/> right of and <paramref name="y"/> below its parent's top-left corner.</summary>
    public static RectTransform TopLeft(Component component, float x, float y, float width, float height)
    {
        var rect = component.GetComponent<RectTransform>();
        rect.anchorMin = new Vector2(0f, 1f);
        rect.anchorMax = new Vector2(0f, 1f);
        rect.pivot = new Vector2(0f, 1f);
        rect.anchoredPosition = new Vector2(x, -y);
        rect.sizeDelta = new Vector2(width, height);
        return rect;
    }

    public static GameObject Rect(string name, Transform parent)
    {
        var go = new GameObject(name);
        go.transform.SetParent(parent, false);
        go.AddComponent<RectTransform>();
        return go;
    }

    public static Image Box(string name, Transform parent, Color color)
    {
        var go = Rect(name, parent);
        var image = go.AddComponent<Image>();
        image.sprite = Theme.White;
        image.type = Image.Type.Simple;
        image.color = color;
        image.raycastTarget = false;
        return image;
    }

    public static Image Bar(string name, Transform parent, Color color)
    {
        var image = Box(name, parent, color);
        image.type = Image.Type.Filled;
        image.fillMethod = Image.FillMethod.Horizontal;
        image.fillOrigin = (int)Image.OriginHorizontal.Left;
        image.fillAmount = 0f;
        return image;
    }

    public static Image Icon(string name, Transform parent, Sprite sprite)
    {
        var go = Rect(name, parent);
        var image = go.AddComponent<Image>();
        image.sprite = sprite;
        image.enabled = sprite != null;
        image.preserveAspect = true;
        image.color = Color.white;
        image.raycastTarget = false;
        return image;
    }

    public static Label Label(string name, Transform parent, float size, Color color, Align align, bool bold = false, bool monospaced = false)
    {
        var font = TMP_Settings.defaultFontAsset;
        if (font == null)
            throw new InvalidOperationException("Pocket Compendium requires TMP_Settings.defaultFontAsset to create labels.");

        var go = Rect(name, parent);
        var text = go.AddComponent<TextMeshProUGUI>();
        text.font = font;
        text.fontSize = size;
        text.color = color;
        text.raycastTarget = false;
        text.textWrappingMode = TextWrappingModes.NoWrap;
        text.overflowMode = TextOverflowModes.Ellipsis;
        text.fontStyle = bold ? FontStyles.Bold : FontStyles.Normal;
        text.extraPadding = false;
        // Middle centers on the font's line metrics, so every label sits at the same height
        // whatever letters it holds. Midline centers on the drawn glyphs and lifts text with
        // descenders, which left icons beside such text looking low.
        text.alignment = align == Align.Right
            ? TextAlignmentOptions.Right
            : align == Align.Center
                ? TextAlignmentOptions.Center
                : TextAlignmentOptions.Left;
        return new Label(go, text, monospaced);
    }

    public static RectTransform Stretch(Component component, Vector2 offsetMin, Vector2 offsetMax)
    {
        var rect = component.GetComponent<RectTransform>();
        rect.anchorMin = Vector2.zero;
        rect.anchorMax = Vector2.one;
        rect.offsetMin = offsetMin;
        rect.offsetMax = offsetMax;
        return rect;
    }


    public static void Frame(Transform parent, Color color, float thickness)
    {
        var top = Box("frameTop", parent, color);
        Place(top, new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(0f, -thickness), Vector2.zero);

        var bottom = Box("frameBottom", parent, color);
        Place(bottom, Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, thickness));

        var left = Box("frameLeft", parent, color);
        Place(left, Vector2.zero, new Vector2(0f, 1f), Vector2.zero, new Vector2(thickness, 0f));

        var right = Box("frameRight", parent, color);
        Place(right, new Vector2(1f, 0f), Vector2.one, new Vector2(-thickness, 0f), Vector2.zero);
    }
    public static RectTransform Place(Component component, Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax)
    {
        var rect = component.GetComponent<RectTransform>();
        rect.anchorMin = anchorMin;
        rect.anchorMax = anchorMax;
        rect.offsetMin = offsetMin;
        rect.offsetMax = offsetMax;
        return rect;
    }
}
