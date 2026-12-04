using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace TinySiege.UI
{
    /// <summary>
    /// The streamer's line as a comic speech bubble next to the hand (uGUI).
    /// Pops in, follows the hand, fades out.
    /// </summary>
    public class SpeechBubble : MonoBehaviour
    {
        [SerializeField] Transform anchor;
        [SerializeField] Vector3 worldOffset = new(0f, 2.2f, 0f);
        [Tooltip("Bề rộng tối đa của bong bóng (pixel ở khung 1080x1920).")]
        [SerializeField] float maxWidth = 760f;
        [Tooltip("Không cho bong bóng lên cao hơn chừng này (tránh HUD phía trên).")]
        [SerializeField] float minTopPx = 560f;

        string text;
        float shownAt;
        float until;

        RectTransform canvasRt, bubble, tail;
        CanvasGroup group;
        TextMeshProUGUI label;

        public string Current => Time.time < until ? text : null;

        public void Show(string line, float seconds)
        {
            text = line;
            shownAt = Time.time;
            until = Time.time + seconds;
            if (bubble == null) Build();
            label.text = line;
            // Size to the text (wraps at maxWidth).
            var pref = label.GetPreferredValues(line, maxWidth - 64f, 0f);
            bubble.sizeDelta = new Vector2(Mathf.Min(maxWidth, pref.x + 64f), pref.y + 40f);
        }

        /// <summary>Keep the current line up for at least this many more seconds (voice still talking).</summary>
        public void HoldFor(float seconds)
        {
            if (!string.IsNullOrEmpty(text)) until = Mathf.Max(until, Time.time + seconds);
        }

        void Build()
        {
            var canvas = GameHud.CreateCanvas("SpeechCanvas", 20, transform);
            canvasRt = (RectTransform)canvas.transform;
            bubble = UiKit.Node("Bubble", canvasRt);
            bubble.anchorMin = bubble.anchorMax = Vector2.zero;
            bubble.pivot = new Vector2(0.5f, 0f);
            group = bubble.gameObject.AddComponent<CanvasGroup>();

            // Frosted (see-through) white so the battle shows behind the hand's line.
            var frost = new Color(1f, 1f, 1f, 0.78f);
            // Tail: a triangle hanging under the bubble, pointing at the hand.
            var tailImg = UiKit.Panel("Tail", bubble, frost, UiKit.TriangleDown);
            tailImg.type = UnityEngine.UI.Image.Type.Simple;
            tail = tailImg.rectTransform;
            tail.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(46f, 30f));
            var back = UiKit.Panel("Back", bubble, frost).rectTransform;
            back.Stretch();
            label = UiKit.Text("Line", bubble, 44f, new Color(0.1f, 0.08f, 0.08f), TextAlignmentOptions.Center, bold: true, shadow: false);
            label.rectTransform.Stretch();
            label.rectTransform.offsetMin = new Vector2(32f, 20f);
            label.rectTransform.offsetMax = new Vector2(-32f, -20f);
            group.alpha = 0f;
        }

        void LateUpdate()
        {
            if (bubble == null) return;
            if (string.IsNullOrEmpty(text) || Time.time > until || anchor == null)
            {
                group.alpha = 0f;
                return;
            }
            var cam = Camera.main;
            if (cam == null) return;

            Vector3 sp = cam.WorldToScreenPoint(anchor.position + worldOffset);
            if (sp.z < 0f) sp = new Vector3(Screen.width * 0.6f, Screen.height * 0.5f, 1f);
            RectTransformUtility.ScreenPointToLocalPointInRectangle(canvasRt, sp, null, out var local);
            var size = canvasRt.rect.size;
            var p = local + size * 0.5f; // bottom-left origin
            float half = bubble.sizeDelta.x * 0.5f;
            float x = Mathf.Clamp(p.x, half + 16f, size.x - half - 16f);
            float top = Mathf.Max(minTopPx, GameHud.ReservedTopPx); // stay below the lobby card / banners
            float y = Mathf.Clamp(p.y, 70f, size.y - top - bubble.sizeDelta.y); // room for the tail
            bubble.anchoredPosition = new Vector2(x, y);
            // Keep the tail under the hand even when the bubble is clamped sideways.
            tail.anchoredPosition = new Vector2(Mathf.Clamp(p.x - x, -half + 44f, half - 44f), 0f);

            float age = Time.time - shownAt;
            bubble.localScale = Vector3.one * Mathf.Lerp(0.6f, 1f, UiKit.Pop(age / 0.25f));
            group.alpha = Mathf.Clamp01(age / 0.08f) * Mathf.Clamp01((until - Time.time) / 0.35f);
        }
    }
}
