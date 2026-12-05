using System.IO;
using UnityEditor;
using UnityEngine;

namespace TinySiege.EditorTools
{
    /// <summary>
    /// Table top look. The source wood (Poly Haven wood_table_001) is a dark red walnut that small
    /// dark soldiers sink into, so the game uses a light oak made from it: grain kept from its
    /// brightness, contrast softened, recoloured between two oak tones. No download needed.
    /// Automation: "table light [lightness 0..1] [grain 0..1]" · "table walnut" (original dark wood).
    /// </summary>
    public static class TableLook
    {
        const string EnvDir = "Assets/_Game/Art/Environment";
        const string SourcePath = EnvDir + "/wood_table_001_diff_2k.jpg";
        const string LightPath = EnvDir + "/wood_table_light_diff_2k.png";
        const string MaterialPath = "Assets/_Game/Art/Materials/WoodTable.mat";

        /// <summary>Default look used by the scene builder.</summary>
        public const float DefaultLightness = 0.3f;
        public const float DefaultGrain = 0.5f;

        // Oak tones the grain is mapped between (dark rings → light wood).
        static readonly Color OakDark = new(0.55f, 0.40f, 0.26f);
        static readonly Color OakLight = new(0.88f, 0.76f, 0.58f);
        static readonly Color Walnut = new(0.78f, 0.72f, 0.68f);

        /// <summary>
        /// lightness 0 = honey oak, 1 = almost bleached; grain 0 = flat colour, 1 = the source's full contrast.
        /// </summary>
        public static Texture2D MakeLightWood(float lightness, float grain)
        {
            lightness = Mathf.Clamp01(lightness);
            grain = Mathf.Clamp01(grain);
            var src = new Texture2D(2, 2, TextureFormat.RGB24, false);
            src.LoadImage(File.ReadAllBytes(SourcePath));
            var px = src.GetPixels32();
            int w = src.width, h = src.height;

            // Luminance stats of the source, to normalise its grain.
            var lum = new float[px.Length];
            double sum = 0, sq = 0;
            for (int i = 0; i < px.Length; i++)
            {
                float l = (0.299f * px[i].r + 0.587f * px[i].g + 0.114f * px[i].b) / 255f;
                lum[i] = l;
                sum += l;
                sq += l * l;
            }
            float mean = (float)(sum / px.Length);
            float std = Mathf.Max(1e-4f, Mathf.Sqrt((float)(sq / px.Length) - mean * mean));

            Color dark = Color.Lerp(OakDark, Color.white, lightness * 0.55f);
            Color light = Color.Lerp(OakLight, Color.white, lightness * 0.6f);
            var outPx = new Color32[px.Length];
            for (int i = 0; i < px.Length; i++)
            {
                // z-score of the grain, squeezed by "grain", centred in the oak gradient.
                float z = (lum[i] - mean) / std;
                float t = Mathf.Clamp01(0.62f + 0.22f * grain * z);
                outPx[i] = Color.Lerp(dark, light, t);
            }
            Object.DestroyImmediate(src);

            var dst = new Texture2D(w, h, TextureFormat.RGB24, true);
            dst.SetPixels32(outPx);
            File.WriteAllBytes(LightPath, dst.EncodeToPNG());
            Object.DestroyImmediate(dst);
            AssetDatabase.ImportAsset(LightPath, ImportAssetOptions.ForceUpdate);
            return AssetDatabase.LoadAssetAtPath<Texture2D>(LightPath);
        }

        /// <summary>Put the light oak on the table material (creating the texture if needed).</summary>
        public static void ApplyLight(Material m, float lightness = DefaultLightness, float grain = DefaultGrain, bool regenerate = true)
        {
            var tex = !regenerate ? AssetDatabase.LoadAssetAtPath<Texture2D>(LightPath) : null;
            if (tex == null) tex = MakeLightWood(lightness, grain);
            m.SetTexture("_BaseMap", tex);
            m.SetColor("_BaseColor", Color.white);
            m.SetFloat("_BumpScale", 0.35f); // less pronounced relief on pale wood
            EditorUtility.SetDirty(m);
        }

        /// <summary>The original dark walnut.</summary>
        public static void ApplyWalnut(Material m)
        {
            m.SetTexture("_BaseMap", AssetDatabase.LoadAssetAtPath<Texture2D>(SourcePath));
            m.SetColor("_BaseColor", Walnut);
            m.SetFloat("_BumpScale", 0.6f);
            EditorUtility.SetDirty(m);
        }

        /// <summary>Automation: "light [lightness] [grain]" or "walnut".</summary>
        public static string Command(string arg)
        {
            var m = AssetDatabase.LoadAssetAtPath<Material>(MaterialPath);
            if (m == null) return "ERROR no " + MaterialPath;
            var a = (arg ?? "").Split(' ', System.StringSplitOptions.RemoveEmptyEntries);
            var inv = System.Globalization.CultureInfo.InvariantCulture;
            if (a.Length > 0 && a[0] == "walnut")
            {
                ApplyWalnut(m);
                AssetDatabase.SaveAssets();
                return "table: walnut";
            }
            if (a.Length > 0 && a[0] == "light")
            {
                float l = a.Length > 1 ? float.Parse(a[1], inv) : DefaultLightness;
                float g = a.Length > 2 ? float.Parse(a[2], inv) : DefaultGrain;
                ApplyLight(m, l, g);
                AssetDatabase.SaveAssets();
                return $"table: light oak lightness={l} grain={g}";
            }
            return "ERROR usage: table light [lightness 0..1] [grain 0..1] | table walnut";
        }
    }
}
