using PocketCompendium.Core.Ui;
using PocketCompendium.Features.SkillbarBuffs.Model;
using UnityEngine;
using UnityEngine.UI;

namespace PocketCompendium.Features.SkillbarBuffs.Ui;

/// <summary>
/// The light or ring, the time and the number over one icon, on a skillbar button or in the row above it. Nothing
/// takes the pointer, so the button keeps its clicks and its text.
/// </summary>
internal sealed class ButtonMark
{
    private const float FadeSeconds = 0.25f;

    private static readonly Color Active = new Color32(120, 235, 64, 255);
    private static readonly Color ActiveTrack = new Color32(16, 30, 12, 240);
    private static readonly Tone Missing = new(new Color32(255, 115, 20, 255), new Color32(255, 189, 92, 255));
    private static readonly Tone Others = new(new Color32(51, 143, 255, 255), new Color32(158, 217, 255, 255));

    private readonly GameObject _root;
    private readonly GameObject _drain;
    private readonly Image _fill;
    private readonly GameObject _light;
    private readonly Image _bloom;
    private readonly Image _line;
    private readonly CornerText _time;
    private readonly CornerText _count;
    private ButtonLook _shown = ButtonLook.Nothing;

    /// <summary>The colour of the light and of the brighter line it comes from.</summary>
    private readonly record struct Tone(Color Light, Color Line);

    /// <param name="icon">The icon to frame. The mark follows its rect.</param>
    /// <param name="above">The sibling that stays above the mark, such as a button's hotkey, or null.</param>
    public ButtonMark(RectTransform icon, Transform above = null)
    {
        _root = HudFactory.Rect("PC_BuffMark", icon.parent);
        Follow(_root.GetComponent<RectTransform>(), icon);
        if (above != null) _root.transform.SetSiblingIndex(above.GetSiblingIndex());

        // An item's count sits at the bottom right, an augment at the top right, the cooldown in
        // the middle and the hotkey below. Items never show a number of others.
        _time = new CornerText("time", _root.transform, top: true);
        _count = new CornerText("count", _root.transform, top: false);

        _drain = Layer("drain");
        Around("track", _drain, Shapes.IconRing).color = ActiveTrack;
        _fill = Around("fill", _drain, Shapes.IconRing);
        _fill.color = Active;
        _fill.type = Image.Type.Filled;
        _fill.fillMethod = Image.FillMethod.Radial360;
        _fill.fillOrigin = (int)Image.Origin360.Top;
        _fill.fillClockwise = true;

        _light = Layer("light");
        _bloom = Around("bloom", _light, Shapes.IconBloom);
        _line = Around("line", _light, Shapes.IconLine);
        Hide();
    }

    /// <summary>False once the game destroyed the button.</summary>
    public bool Alive => _root != null;

    public void Show(ButtonLook look)
    {
        if (look == _shown) return;
        if (look.Frame == FrameKind.None)
        {
            Hide();
            return;
        }

        bool drains = look.Frame == FrameKind.Active;
        if (look.Frame != _shown.Frame)
        {
            SetActive(_root, true);
            SetActive(_drain, drains);
            SetActive(_light, !drains);
            if (!drains)
            {
                var tone = look.Frame == FrameKind.OthersMissing ? Others : Missing;
                FadeIn(_bloom, tone.Light);
                FadeIn(_line, tone.Line);
            }
        }

        if (drains) _fill.fillAmount = look.Share;
        _time.Show(look.Time);
        _count.Show(look.Count > 0 ? look.Count.ToString() : string.Empty);
        _shown = look;
    }

    public void Hide()
    {
        SetActive(_root, false);
        _shown = ButtonLook.Nothing;
    }

    public void Destroy()
    {
        if (_root != null) Object.Destroy(_root);
    }

    private static void SetActive(GameObject go, bool active)
    {
        if (go != null && go.activeSelf != active) go.SetActive(active);
    }

    private static void Follow(RectTransform rect, RectTransform icon)
    {
        rect.anchorMin = icon.anchorMin;
        rect.anchorMax = icon.anchorMax;
        rect.pivot = icon.pivot;
        rect.offsetMin = icon.offsetMin;
        rect.offsetMax = icon.offsetMax;
        rect.localScale = icon.localScale;
    }

    private static void FadeIn(Image image, Color color)
    {
        image.color = color;
        image.canvasRenderer.SetAlpha(0f);
        image.CrossFadeAlpha(1f, FadeSeconds, ignoreTimeScale: true);
    }

    private GameObject Layer(string name)
    {
        var layer = HudFactory.Rect(name, _root.transform);
        HudFactory.Stretch(layer.transform, Vector2.zero, Vector2.zero);
        return layer;
    }

    private static Image Around(string name, GameObject layer, Sprite shape)
    {
        var image = HudFactory.Tinted(name, layer.transform, shape, Color.white);
        image.preserveAspect = false;
        HudFactory.Stretch(image, new Vector2(-Shapes.IconReach, -Shapes.IconReach), new Vector2(Shapes.IconReach, Shapes.IconReach));
        return image;
    }

    /// <summary>White digits with a dark contour over a shaded corner of the icon.</summary>
    private sealed class CornerText
    {
        private const float Size = 11f;
        private const float InsetX = 2f;
        // Lifts the time clear of the cooldown number in the middle.
        private const float Lift = 2f;
        private static readonly Color Dark = new(0.02f, 0.02f, 0.04f, 1f);

        private readonly GameObject _corner;
        private readonly Label _contour;
        private readonly Label _label;
        private string _text = string.Empty;

        public CornerText(string name, Transform parent, bool top)
        {
            _corner = HudFactory.Rect(name, parent);
            HudFactory.Stretch(_corner.transform, Vector2.zero, Vector2.zero);
            var shade = HudFactory.Tinted("shade", _corner.transform, Shapes.CornerShade, Color.black);
            HudFactory.Stretch(shade, Vector2.zero, Vector2.zero);
            if (!top) shade.transform.localEulerAngles = new Vector3(0f, 0f, 180f);
            _contour = Text("contour", Dark, top);
            HudFactory.Contour(_contour.Text);
            _label = Text("text", Color.white, top);
            _corner.SetActive(false);
        }

        public void Show(string text)
        {
            if (_text == text) return;
            _text = text;
            SetActive(_corner, text.Length > 0);
            if (text.Length == 0) return;
            _contour.Value = text;
            _label.Value = text;
        }

        private Label Text(string name, Color color, bool top)
        {
            var label = HudFactory.Label(name, _corner.transform, Size, color, Align.Left, bold: true);
            label.Text.overflowMode = Il2CppTMPro.TextOverflowModes.Overflow;
            label.Text.alignment = top ? Il2CppTMPro.TextAlignmentOptions.TopLeft : Il2CppTMPro.TextAlignmentOptions.BottomRight;
            HudFactory.Stretch(label.Rect, new Vector2(InsetX, 0f), new Vector2(-InsetX, top ? Lift : 0f));
            return label;
        }
    }
}
