using UnityEngine;

namespace TinySiege.UI
{
    /// <summary>
    /// The streamer's line as a speech bubble next to the hand (IMGUI placeholder until the
    /// uGUI HUD in step 7). Pops in, stays, fades out.
    /// </summary>
    public class SpeechBubble : MonoBehaviour
    {
        [SerializeField] Transform anchor;
        [SerializeField] Vector3 worldOffset = new(0f, 2.2f, 0f);

        string text;
        float shownAt;
        float until;
        GUIStyle style;
        Texture2D bg;
        int styleHeight;

        public string Current => Time.time < until ? text : null;

        public void Show(string line, float seconds)
        {
            text = line;
            shownAt = Time.time;
            until = Time.time + seconds;
        }

        void BuildStyle()
        {
            if (style != null && styleHeight == Screen.height) return;
            styleHeight = Screen.height;
            if (bg == null)
            {
                bg = new Texture2D(1, 1);
                bg.SetPixel(0, 0, Color.white);
                bg.Apply();
            }
            style = new GUIStyle(GUI.skin.box)
            {
                fontSize = Mathf.RoundToInt(Screen.height / 36f),
                fontStyle = FontStyle.Bold,
                alignment = TextAnchor.MiddleCenter,
                wordWrap = true,
                richText = true,
                padding = new RectOffset(24, 24, 14, 14),
            };
            style.normal.background = bg;
            style.normal.textColor = new Color(0.1f, 0.08f, 0.08f);
        }

        void OnGUI()
        {
            if (string.IsNullOrEmpty(text) || Time.time > until || anchor == null) return;
            var cam = Camera.main;
            if (cam == null) return;
            BuildStyle();

            float w = Screen.width * 0.62f;
            var content = new GUIContent(text);
            float h = style.CalcHeight(content, w);
            Vector3 sp = cam.WorldToScreenPoint(anchor.position + worldOffset);
            if (sp.z < 0f) sp = new Vector3(Screen.width * 0.6f, Screen.height * 0.5f, 1f);
            // GUI y goes down; keep the bubble on screen.
            float x = Mathf.Clamp(sp.x - w * 0.5f, 10f, Screen.width - w - 10f);
            float y = Mathf.Clamp(Screen.height - sp.y - h, Screen.height * 0.2f, Screen.height - h - 10f);

            // Pop in (scale) and fade out.
            float age = Time.time - shownAt;
            float pop = Mathf.Clamp01(age / 0.15f);
            float fade = Mathf.Clamp01((until - Time.time) / 0.35f);
            var old = GUI.color;
            GUI.color = new Color(1f, 1f, 1f, 0.95f * fade);
            var m = GUI.matrix;
            var pivot = new Vector2(x + w * 0.5f, y + h);
            GUIUtility.ScaleAroundPivot(Vector2.one * Mathf.Lerp(0.6f, 1f, pop), pivot);
            GUI.Box(new Rect(x, y, w, h), content, style);
            GUI.matrix = m;
            GUI.color = old;
        }
    }
}
