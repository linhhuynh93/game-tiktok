using TMPro;
using UnityEngine;

namespace TinySiege.UI
{
    /// <summary>
    /// Supplies a TMP font with full Vietnamese coverage plus one shared outlined
    /// material for world-space name labels (one material = labels batch together).
    /// If no font asset is assigned, builds a dynamic font from a macOS system font.
    /// </summary>
    public class FontProvider : MonoBehaviour
    {
        [Tooltip("Font asset hỗ trợ tiếng Việt (vd. Be Vietnam Pro SDF). Để trống = dùng font hệ thống.")]
        [SerializeField] TMP_FontAsset fontAsset;
        [SerializeField] string[] systemFallbackFamilies = { "Arial", "Helvetica Neue", "Avenir Next" };
        [SerializeField] Color outlineColor = new(0f, 0f, 0f, 1f);
        [Tooltip("Shader cho tên lính: \"TextMeshPro/Distance Field Overlay\" để tên luôn nằm trên tháp/thành (không bị che).")]
        [SerializeField] Shader labelShader;
        [Tooltip("Material dùng các biến thể shader (bóng đổ) mà font tạo lúc chạy; chỉ để bản build không bỏ mất chúng.")]
        [SerializeField] Material[] keepShaderVariants;
        [Tooltip("Viền đen quanh tên lính: dày hơn thì đọc rõ trên mặt bàn sáng.")]
        [SerializeField, Range(0f, 1f)] float outlineWidth = 0.35f;

        const float UnderlayAlpha = 0.8f; // soft shadow under names (light table needs it darker)

        public static FontProvider Instance { get; private set; }

        public TMP_FontAsset Font { get; private set; }
        public Material LabelMaterial { get; private set; }
        /// <summary>Screen HUD text: soft drop shadow so it reads over the bright table.</summary>
        public Material UiMaterial { get; private set; }

        void Awake()
        {
            Instance = this;
            Font = fontAsset != null ? fontAsset : CreateFromSystem();
            if (Font == null)
            {
                Debug.LogError("[Font] Không tạo được font tiếng Việt – tên có dấu có thể bị lỗi.");
                return;
            }
            LabelMaterial = new Material(Font.material) { name = "NameLabel (outline)" };
            LabelMaterial.EnableKeyword(ShaderUtilities.Keyword_Outline);
            LabelMaterial.SetFloat(ShaderUtilities.ID_OutlineWidth, outlineWidth);
            LabelMaterial.SetColor(ShaderUtilities.ID_OutlineColor, outlineColor);
            LabelMaterial.SetFloat(ShaderUtilities.ID_FaceDilate, 0.18f);
            // Soft shadow under the outline: names stay readable over the bright window and the pale castle.
            LabelMaterial.EnableKeyword(ShaderUtilities.Keyword_Underlay);
            LabelMaterial.SetColor(ShaderUtilities.ID_UnderlayColor, new Color(0f, 0f, 0f, UnderlayAlpha));
            LabelMaterial.SetFloat(ShaderUtilities.ID_UnderlayOffsetX, 0.35f);
            LabelMaterial.SetFloat(ShaderUtilities.ID_UnderlayOffsetY, -0.45f);
            LabelMaterial.SetFloat(ShaderUtilities.ID_UnderlaySoftness, 0.5f);
            // Drawn after the scene with no depth test: towers and the castle don't hide names.
            var overlay = labelShader != null ? labelShader : Shader.Find("TextMeshPro/Distance Field Overlay");
            if (overlay != null) LabelMaterial.shader = overlay;

            UiMaterial = new Material(Font.material) { name = "HudText (shadow)" };
            UiMaterial.EnableKeyword(ShaderUtilities.Keyword_Underlay);
            UiMaterial.SetColor(ShaderUtilities.ID_UnderlayColor, new Color(0f, 0f, 0f, 0.75f));
            UiMaterial.SetFloat(ShaderUtilities.ID_UnderlayOffsetX, 0.6f);
            UiMaterial.SetFloat(ShaderUtilities.ID_UnderlayOffsetY, -0.6f);
            UiMaterial.SetFloat(ShaderUtilities.ID_UnderlaySoftness, 0.35f);
            UiMaterial.SetFloat(ShaderUtilities.ID_FaceDilate, 0.05f);
        }

        float labelAlpha = 1f;

        /// <summary>Fade every name tag at once (shared material), e.g. under the results board.</summary>
        public void SetLabelAlpha(float a)
        {
            a = Mathf.Clamp01(a);
            if (LabelMaterial == null || Mathf.Abs(a - labelAlpha) < 0.01f) return;
            labelAlpha = a;
            LabelMaterial.SetColor(ShaderUtilities.ID_FaceColor, new Color(1f, 1f, 1f, a));
            var o = outlineColor;
            LabelMaterial.SetColor(ShaderUtilities.ID_OutlineColor, new Color(o.r, o.g, o.b, o.a * a));
            LabelMaterial.SetColor(ShaderUtilities.ID_UnderlayColor, new Color(0f, 0f, 0f, UnderlayAlpha * a));
        }

        TMP_FontAsset CreateFromSystem()
        {
            foreach (var family in systemFallbackFamilies)
            {
                var f = TMP_FontAsset.CreateFontAsset(family, "Regular");
                if (f == null) f = TMP_FontAsset.CreateFontAsset(family, "Bold");
                if (f == null) continue;
                f.name = $"{family} (dynamic)";
                Debug.Log($"[Font] Dùng font hệ thống: {family}");
                return f;
            }
            return null;
        }

        void OnDestroy()
        {
            if (Instance == this) Instance = null;
        }
    }
}
