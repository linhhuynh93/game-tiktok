using System.Text;
using TinySiege.Director;
using UnityEngine;

namespace TinySiege.UI
{
    /// <summary>
    /// Placeholder match HUD drawn with IMGUI: wave + timer, castle HP bar,
    /// wave banners and the results screen. The styled uGUI version comes in step 7.
    /// </summary>
    public class MatchHud : MonoBehaviour
    {
        [SerializeField] MatchDirector match;
        [SerializeField] float bannerSec = 2.2f;

        GUIStyle small, big, huge, center;
        string banner;
        float bannerUntil;
        int lastStyleHeight;

        void OnEnable()
        {
            match.WaveStarted += OnWave;
            match.MatchEnded += OnEnded;
        }

        void OnDisable()
        {
            match.WaveStarted -= OnWave;
            match.MatchEnded -= OnEnded;
        }

        void OnWave(int wave) => ShowBanner(wave == match.WaveCount ? "ĐỢT CUỐI!" : $"ĐỢT {wave}");

        void OnEnded(MatchResult r) => bannerUntil = 0f;

        void ShowBanner(string text)
        {
            banner = text;
            bannerUntil = Time.time + bannerSec;
        }

        void BuildStyles()
        {
            if (small != null && lastStyleHeight == Screen.height) return;
            lastStyleHeight = Screen.height;
            float u = Screen.height / 100f;
            small = new GUIStyle(GUI.skin.label) { fontSize = Mathf.RoundToInt(u * 1.9f), alignment = TextAnchor.MiddleCenter, richText = true, wordWrap = true };
            big = new GUIStyle(small) { fontSize = Mathf.RoundToInt(u * 2.8f), fontStyle = FontStyle.Bold };
            huge = new GUIStyle(small) { fontSize = Mathf.RoundToInt(u * 5f), fontStyle = FontStyle.Bold };
            center = new GUIStyle(small) { fontSize = Mathf.RoundToInt(u * 2.3f) };
        }

        static string Clock(float sec)
        {
            int s = Mathf.Max(0, Mathf.CeilToInt(sec));
            return $"{s / 60:00}:{s % 60:00}";
        }

        void OnGUI()
        {
            BuildStyles();
            float w = Screen.width, h = Screen.height;

            // --- Top bar: wave / timer + castle HP ---
            float top = h * 0.11f;
            string phase = match.State switch
            {
                MatchState.Lobby => $"Chuẩn bị · {Clock(match.TimeLeft)}",
                MatchState.Playing => $"Đợt {match.Wave}/{match.WaveCount} · {Clock(match.TimeLeft)}",
                _ => "Hết trận",
            };
            Shadowed(new Rect(0, top, w, h * 0.04f), phase, big);

            var castle = match.Castle;
            float barW = w * 0.7f, barH = h * 0.022f;
            var bar = new Rect((w - barW) / 2f, top + h * 0.045f, barW, barH);
            Fill(bar, new Color(0f, 0f, 0f, 0.6f));
            float f = castle.HpFraction;
            var hpColor = f > 0.5f ? new Color(0.3f, 0.85f, 0.35f) : f > 0.25f ? new Color(1f, 0.75f, 0.2f) : new Color(0.95f, 0.25f, 0.2f);
            Fill(new Rect(bar.x + 2, bar.y + 2, (bar.width - 4) * f, bar.height - 4), hpColor);
            Shadowed(bar, $"Thành {Mathf.CeilToInt(f * 100f)}%", small);

            // --- Center ---
            if (match.State == MatchState.Lobby)
            {
                Panel(new Rect(w * 0.08f, h * 0.36f, w * 0.84f, h * 0.12f));
                Shadowed(new Rect(w * 0.08f, h * 0.365f, w * 0.84f, h * 0.06f), "CHUẨN BỊ CÔNG THÀNH!", big);
                Shadowed(new Rect(w * 0.08f, h * 0.42f, w * 0.84f, h * 0.05f),
                    $"Comment <b>join</b> để gọi lính · bắt đầu sau {Mathf.CeilToInt(match.TimeLeft)}s", center);
            }
            else if (match.State == MatchState.Ended)
            {
                DrawResults(w, h);
            }

            if (Time.time < bannerUntil && match.State == MatchState.Playing)
                Shadowed(new Rect(0, h * 0.3f, w, h * 0.08f), banner, huge);
        }

        void DrawResults(float w, float h)
        {
            var s = match.Stats;
            bool chatWon = match.Result == MatchResult.ChatWin;
            var panel = new Rect(w * 0.06f, h * 0.27f, w * 0.88f, h * 0.4f);
            Panel(panel);

            float y = panel.y + h * 0.015f;
            Shadowed(new Rect(panel.x, y, panel.width, h * 0.06f), chatWon ? "THÀNH ĐÃ SỤP!" : "THỦ THÀNH THÀNH CÔNG!", huge);
            y += h * 0.065f;
            Shadowed(new Rect(panel.x, y, panel.width, h * 0.035f),
                chatWon ? $"Chat thắng ở đợt {match.Wave}" : $"Đợt {match.Wave} · streamer thắng", center);
            y += h * 0.05f;

            var sb = new StringBuilder();
            sb.Append("<b>Top sát thương</b>\n");
            var top = s.TopDamage(3);
            if (top.Count == 0) sb.Append("(chưa ai đánh trúng thành)\n");
            for (int i = 0; i < top.Count; i++)
                sb.Append($"{i + 1}. {top[i].name} — {top[i].damage}\n");
            var lost = s.MostLost();
            var spawned = s.MostSpawned();
            if (lost != null) sb.Append($"\nBị bắn nhiều nhất: <b>{lost.name}</b> ({lost.unitsLost})");
            if (spawned != null) sb.Append($"\nĐông quân nhất: <b>{spawned.name}</b> ({spawned.unitsSpawned})");
            Shadowed(new Rect(panel.x + w * 0.03f, y, panel.width - w * 0.06f, h * 0.22f), sb.ToString(), center);

            Shadowed(new Rect(panel.x, panel.yMax - h * 0.045f, panel.width, h * 0.035f),
                $"Ván mới sau {Mathf.CeilToInt(match.TimeLeft)}s · comment <b>join</b>", small);
        }

        static void Fill(Rect r, Color c)
        {
            var old = GUI.color;
            GUI.color = c;
            GUI.DrawTexture(r, Texture2D.whiteTexture);
            GUI.color = old;
        }

        static void Panel(Rect r) => Fill(r, new Color(0.05f, 0.04f, 0.03f, 0.78f));

        static void Shadowed(Rect r, string text, GUIStyle style)
        {
            var old = style.normal.textColor;
            style.normal.textColor = new Color(0f, 0f, 0f, 0.85f);
            float o = Mathf.Max(1f, style.fontSize * 0.06f);
            GUI.Label(new Rect(r.x + o, r.y + o, r.width, r.height), text, style);
            style.normal.textColor = Color.white;
            GUI.Label(r, text, style);
            style.normal.textColor = old;
        }
    }
}
