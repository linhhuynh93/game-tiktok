using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace TinySiege.UI
{
    /// <summary>Tiny helpers to build the uGUI HUD from code (no prefabs to keep in sync).</summary>
    public static class UiKit
    {
        static Sprite rounded;
        static Sprite circle;
        static Sprite frame;
        static Sprite triangle;

        /// <summary>Anti-aliased triangle pointing down (speech bubble tail).</summary>
        public static Sprite TriangleDown => triangle != null ? triangle : triangle = MakeTriangle(64);

        static Sprite MakeTriangle(int size)
        {
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, false)
            {
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear,
                name = "TriangleDown",
            };
            var px = new Color32[size * size];
            float h = size;
            for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                // Apex at the bottom centre, base along the top edge.
                float fy = y + 0.5f, fx = x + 0.5f;
                float halfW = 0.5f * size * (fy / h);         // width grows towards the top
                float d = halfW - Mathf.Abs(fx - size * 0.5f); // distance inside the slanted edges
                float a = Mathf.Clamp01(d * 0.9f + 0.5f);
                px[y * size + x] = new Color32(255, 255, 255, (byte)(a * 255));
            }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            return Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 1f), 100f);
        }

        /// <summary>9-sliced rounded rectangle (white; tint with Image.color).</summary>
        public static Sprite Rounded => rounded != null ? rounded : rounded = MakeRounded(64, 24);
        public static Sprite Circle => circle != null ? circle : circle = MakeRounded(64, 32);
        /// <summary>Same rounded shape, but only a 3 px outline (hollow middle) for see-through panels.</summary>
        public static Sprite Frame => frame != null ? frame : frame = MakeRounded(64, 24, 3f);

        static Sprite MakeRounded(int size, int radius, float border = 0f)
        {
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, false)
            {
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear,
                name = $"Rounded{radius}",
            };
            var px = new Color32[size * size];
            for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                // Distance outside the inner rectangle → anti-aliased edge.
                float cx = Mathf.Clamp(x + 0.5f, radius, size - radius);
                float cy = Mathf.Clamp(y + 0.5f, radius, size - radius);
                float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(cx, cy));
                float a = Mathf.Clamp01(radius - d + 0.5f);
                if (border > 0f)
                {
                    // Distance to the shape's edge from inside; keep only the outer band.
                    float edge = Mathf.Min(Mathf.Min(x + 0.5f, size - x - 0.5f), Mathf.Min(y + 0.5f, size - y - 0.5f));
                    float inside = d > 0f ? radius - d : edge;
                    a *= Mathf.Clamp01(border - inside + 0.5f);
                }
                px[y * size + x] = new Color32(255, 255, 255, (byte)(a * 255));
            }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            float b = Mathf.Min(radius, size / 2 - 1);
            return Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), 100f, 0,
                SpriteMeshType.FullRect, new Vector4(b, b, b, b));
        }

        public static RectTransform Node(string name, Transform parent)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            return (RectTransform)go.transform;
        }

        /// <summary>Anchor to a point of the parent (0..1), with pivot and size in reference pixels.</summary>
        public static RectTransform Place(this RectTransform rt, Vector2 anchor, Vector2 pivot, Vector2 pos, Vector2 size)
        {
            rt.anchorMin = rt.anchorMax = anchor;
            rt.pivot = pivot;
            rt.anchoredPosition = pos;
            rt.sizeDelta = size;
            return rt;
        }

        public static RectTransform Stretch(this RectTransform rt, float inset = 0f)
        {
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.offsetMin = new Vector2(inset, inset);
            rt.offsetMax = new Vector2(-inset, -inset);
            return rt;
        }

        public static Image Panel(string name, Transform parent, Color color, Sprite sprite = null)
        {
            var img = Node(name, parent).gameObject.AddComponent<Image>();
            img.sprite = sprite != null ? sprite : Rounded;
            img.type = Image.Type.Sliced;
            img.color = color;
            img.raycastTarget = false;
            return img;
        }

        public static TextMeshProUGUI Text(string name, Transform parent, float size, Color color,
            TextAlignmentOptions align = TextAlignmentOptions.Center, bool bold = false, bool shadow = true)
        {
            var t = Node(name, parent).gameObject.AddComponent<TextMeshProUGUI>();
            var fp = FontProvider.Instance;
            if (fp != null && fp.Font != null)
            {
                t.font = fp.Font;
                if (shadow && fp.UiMaterial != null) t.fontSharedMaterial = fp.UiMaterial;
            }
            t.fontSize = size;
            t.color = color;
            t.alignment = align;
            t.fontStyle = bold ? FontStyles.Bold : FontStyles.Normal;
            t.textWrappingMode = TextWrappingModes.Normal;
            t.overflowMode = TextOverflowModes.Truncate;
            t.raycastTarget = false;
            t.richText = true;
            return t;
        }

        public static string Clock(float sec)
        {
            int s = Mathf.Max(0, Mathf.CeilToInt(sec));
            return $"{s / 60:00}:{s % 60:00}";
        }

        /// <summary>Back-out ease for pop-ins (overshoots a little, settles at 1).</summary>
        /// <summary>
        /// A solid horizontal meter inside TMP text: filled part in <paramref name="color"/>, the
        /// rest faint. Uses highlighted fixed-width spaces, so no special glyphs are needed.
        /// </summary>
        public static string Meter(float frac, int cells, string color, float cellPx = 9f)
        {
            int on = Mathf.Clamp(Mathf.RoundToInt(Mathf.Clamp01(frac) * cells), 0, cells);
            var sb = new System.Text.StringBuilder($"<mspace={cellPx:0.#}>");
            if (on > 0) sb.Append($"<mark={color} padding=0,0,-8,-8>").Append('\u00A0', on).Append("</mark>");
            if (on < cells) sb.Append("<mark=#FFFFFF30 padding=0,0,-8,-8>").Append('\u00A0', cells - on).Append("</mark>");
            return sb.Append("</mspace>").ToString();
        }

        public static float Pop(float k)
        {
            k = Mathf.Clamp01(k);
            const float c = 1.70158f;
            float x = k - 1f;
            return 1f + (c + 1f) * x * x * x + c * x * x;
        }
    }
}
