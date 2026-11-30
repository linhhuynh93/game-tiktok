using UnityEngine;

namespace TinySiege.Units
{
    /// <summary>
    /// Small billboard HP bar above a unit. Created lazily the first time a unit is hurt,
    /// hidden while at full health or dead. Colour switches between three shared materials
    /// (green / yellow / red) so bars stay batch-friendly — no per-unit material instances.
    /// </summary>
    public class HealthBar : MonoBehaviour
    {
        Transform fill;
        MeshRenderer fillRenderer;
        Material green, yellow, red;
        float width;
        float shownFraction = -1f;

        public bool Visible => gameObject.activeSelf;

        public static HealthBar Create(Transform parent, float height, float width, float thickness,
            Material back, Material green, Material yellow, Material red)
        {
            var root = new GameObject("HealthBar");
            root.transform.SetParent(parent, false);
            root.transform.localPosition = new Vector3(0f, height, 0f);
            var bar = root.AddComponent<HealthBar>();
            bar.width = width;
            bar.green = green;
            bar.yellow = yellow;
            bar.red = red;

            // Dark frame slightly larger than the fill, fill a hair in front (toward the camera).
            Quad("Back", root.transform, new Vector3(width + thickness * 0.5f, thickness * 1.5f, 1f), 0f, back);
            bar.fillRenderer = Quad("Fill", root.transform, new Vector3(width, thickness, 1f), -0.002f, green);
            bar.fill = bar.fillRenderer.transform;
            root.SetActive(false);
            return bar;
        }

        static MeshRenderer Quad(string name, Transform parent, Vector3 scale, float z, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Quad);
            go.name = name;
            Object.Destroy(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = new Vector3(0f, 0f, z);
            go.transform.localScale = scale;
            var r = go.GetComponent<MeshRenderer>();
            r.sharedMaterial = mat;
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            r.receiveShadows = false;
            return r;
        }

        /// <summary>Show the bar at a fraction (0..1). Full health hides it.</summary>
        public void Set(float fraction)
        {
            fraction = Mathf.Clamp01(fraction);
            bool show = fraction < 0.999f && fraction > 0f;
            if (gameObject.activeSelf != show) gameObject.SetActive(show);
            if (!show || Mathf.Approximately(fraction, shownFraction)) return;
            shownFraction = fraction;
            // Shrink from the right, keep the left edge fixed.
            fill.localScale = new Vector3(width * fraction, fill.localScale.y, 1f);
            fill.localPosition = new Vector3(-width * (1f - fraction) * 0.5f, 0f, fill.localPosition.z);
            fillRenderer.sharedMaterial = fraction > 0.6f ? green : fraction > 0.3f ? yellow : red;
        }

        public void Hide()
        {
            shownFraction = -1f;
            if (gameObject.activeSelf) gameObject.SetActive(false);
        }
    }
}
