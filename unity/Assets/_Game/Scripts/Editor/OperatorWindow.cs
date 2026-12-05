using TinySiege.Bridge;
using TinySiege.Director;
using TinySiege.Hand;
using TinySiege.UI;
using UnityEditor;
using UnityEngine;

namespace TinySiege.EditorTools
{
    /// <summary>
    /// Operator panel in its own Editor window (menu Tiny Siege → Bảng người trực), so the
    /// stream's Game view stays clean. Same info and test actions as the in-game DebugHud,
    /// plus clickable buttons (no need to focus the Game view for hotkeys).
    /// Opens by itself when entering Play mode (untick "Tự mở khi Play" to stop that).
    /// </summary>
    public class OperatorWindow : EditorWindow
    {
        const string AutoOpenKey = "TinySiege.OperatorWindow.AutoOpen";
        Vector2 scroll;
        GUIStyle rich;
        DebugHud hudCache;

        [MenuItem("Tiny Siege/Bảng người trực")]
        public static void Open() => GetWindow<OperatorWindow>(false, "Người trực", true);

        [InitializeOnLoadMethod]
        static void Hook()
        {
            EditorApplication.playModeStateChanged += s =>
            {
                if (s == PlayModeStateChange.EnteredPlayMode && EditorPrefs.GetBool(AutoOpenKey, true))
                    GetWindow<OperatorWindow>(false, "Người trực", false); // don't steal focus from the Game view
            };
        }

        void OnInspectorUpdate() => Repaint(); // ~10 times a second

        void OnGUI()
        {
            rich ??= new GUIStyle(EditorStyles.label) { richText = true, wordWrap = true };
            scroll = EditorGUILayout.BeginScrollView(scroll);

            bool auto = EditorPrefs.GetBool(AutoOpenKey, true);
            bool autoNew = EditorGUILayout.ToggleLeft("Tự mở khi Play", auto);
            if (autoNew != auto) EditorPrefs.SetBool(AutoOpenKey, autoNew);

            if (!EditorApplication.isPlaying)
            {
                EditorGUILayout.HelpBox("Bấm Play để điều khiển game. Bảng này không hiện lên stream.", MessageType.Info);
                EditorGUILayout.EndScrollView();
                return;
            }
            if (hudCache == null) hudCache = FindAnyObjectByType<DebugHud>();
            var hud = hudCache;
            if (hud == null)
            {
                EditorGUILayout.HelpBox("Không tìm thấy DebugHud trong scene (dựng lại scene: Tiny Siege → Build Main Scene).", MessageType.Warning);
                EditorGUILayout.EndScrollView();
                return;
            }

            Status(hud);
            SceneViewWarning();
            EditorGUILayout.Space();
            Viewers(hud);
            Hand(hud);
            Match(hud);
            Operator(hud);

            EditorGUILayout.Space();
            hud.Visible = EditorGUILayout.ToggleLeft("Hiện lớp debug trong khung game (F1) – sẽ lọt lên stream", hud.Visible);
            EditorGUILayout.EndScrollView();
        }

        void Status(DebugHud hud)
        {
            var b = hud.Bridge;
            string conn = b == null ? "?" : b.State switch
            {
                BridgeClient.ConnectionState.Connected => "<color=#5c5>ĐÃ NỐI</color>",
                BridgeClient.ConnectionState.Connecting => "<color=#cc5>đang nối…</color>",
                _ => "<color=#e55>MẤT NỐI</color>",
            };
            EditorGUILayout.LabelField("<b>Trạng thái</b>", rich);
            if (b != null)
                EditorGUILayout.LabelField($"Bridge: {conn} ({b.LiveStatus})   Xem: {b.Viewers}   Sự kiện: {b.EventsReceived}", rich);
            if (hud.Units != null && hud.Spawner != null)
                EditorGUILayout.LabelField($"Lính: {hud.Units.ActiveCount}/{hud.Units.Balance.maxUnitsAlive}   Chờ: {hud.Spawner.Queued}   FPS: {hud.Fps:0}", rich);
            var m = hud.Match;
            if (m != null)
            {
                string phase = m.State switch
                {
                    MatchState.Lobby => $"Chuẩn bị · còn {Mathf.CeilToInt(m.TimeLeft)}s",
                    MatchState.Playing => $"Đợt {m.Wave}/{m.WaveCount} · còn {Mathf.CeilToInt(m.TimeLeft)}s",
                    _ => $"Hết trận ({(m.Result == MatchResult.ChatWin ? "chat thắng" : "streamer thắng")})",
                };
                EditorGUILayout.LabelField($"Trận #{m.MatchNumber}: {phase}   Thành: {m.Castle.Hp}/{m.Castle.MaxHp}", rich);
            }
        }

        /// <summary>
        /// A visible Scene view redraws the whole table again every frame in Play mode
        /// (measured ~7 ms/frame with 300 units, more than the game itself).
        /// </summary>
        static void SceneViewWarning()
        {
            if (SceneView.sceneViews.Count == 0) return;
            using (new EditorGUILayout.HorizontalScope())
            {
                EditorGUILayout.HelpBox("Scene view đang mở: vẽ lại bàn chơi thêm 1 lần mỗi khung (~7 ms). Khi live nên đóng, hoặc để nó chung nhóm tab sau Game view.", MessageType.Warning);
                if (GUILayout.Button("Đóng\nScene view", GUILayout.Width(90), GUILayout.ExpandHeight(true)))
                    foreach (var sv in SceneView.sceneViews.ToArray()) ((SceneView)sv).Close();
            }
        }

        static bool Btn(string label) => GUILayout.Button(label, GUILayout.MinWidth(90));

        void Viewers(DebugHud hud)
        {
            EditorGUILayout.LabelField("<b>Giả lập người xem</b> (bridge chạy --simulate hoặc --allow-inject)", rich);
            using (new EditorGUILayout.HorizontalScope())
            {
                if (Btn("Join")) hud.InjectComment("join");
                if (Btn("20 tim")) hud.InjectLikes(20);
                if (Btn("Follow")) hud.InjectSimple("follow");
                if (Btn("Share")) hud.InjectSimple("share");
            }
            using (new EditorGUILayout.HorizontalScope())
            {
                if (Btn("Rose ×5")) hud.InjectGift("Rose", 1, 5);
                if (Btn("Doughnut")) hud.InjectGift("Doughnut", 30, 1);
                if (Btn("Corgi")) hud.InjectGift("Corgi", 299, 1);
                if (Btn("Galaxy")) hud.InjectGift("Galaxy", 1000, 1);
            }
            using (new EditorGUILayout.HorizontalScope())
            {
                if (Btn("Comment 1")) hud.InjectComment("1");
                if (Btn("Comment trái")) hud.InjectComment("trái");
                if (Btn("Vượt ngục")) hud.InjectComment("vượt ngục");
                if (Btn("Xoá lính") && hud.Units != null) hud.Units.DespawnAll();
            }
        }

        void Hand(DebugHud hud)
        {
            if (hud.Hand == null) return;
            EditorGUILayout.LabelField("<b>Bàn tay</b>", rich);
            using (new EditorGUILayout.HorizontalScope())
            {
                if (Btn("Búng")) hud.Hand.Perform(HandAction.Flick);
                if (Btn("Nhón")) hud.Hand.Perform(HandAction.Pinch);
                if (Btn("Đập")) hud.Hand.Perform(HandAction.Slam);
                if (Btn("Bắt tù binh")) hud.Hand.Perform(HandAction.Capture);
            }
        }

        void Match(DebugHud hud)
        {
            var m = hud.Match;
            if (m == null) return;
            EditorGUILayout.LabelField("<b>Trận</b>", rich);
            using (new EditorGUILayout.HorizontalScope())
            {
                if (Btn("Qua pha")) m.SkipPhase();
                if (Btn("Chat thắng")) m.ForceEnd(MatchResult.ChatWin);
                if (Btn("Streamer thắng")) m.ForceEnd(MatchResult.StreamerWin);
            }
        }

        void Operator(DebugHud hud)
        {
            var op = hud.Operator;
            if (op == null) return;
            EditorGUILayout.Space();
            bool auto = hud.Director == null || hud.Director.Automatic;
            EditorGUILayout.LabelField(
                $"<b>Người trực</b>   tay: {(auto ? "<color=#5c5>TỰ ĐỘNG</color>" : "<color=#cc5>CHỈ THEO PHÍM</color>")}" +
                $"   mic: {(op.MicOn ? $"<color=#5c5>BẬT</color> {op.MicLevel:0.000}" : "tắt")}" +
                (op.Talking ? "   <color=#cc5>đang nói</color>" : ""), rich);
            int i = 0;
            while (i < op.Hotkeys.Count)
            {
                using (new EditorGUILayout.HorizontalScope())
                    for (int c = 0; c < 3 && i < op.Hotkeys.Count; c++, i++)
                    {
                        var h = op.Hotkeys[i];
                        if (Btn($"[{h.key}] {h.label}")) op.FireHotkey(h);
                    }
            }
            using (new EditorGUILayout.HorizontalScope())
            {
                if (Btn($"[{op.AutoKeyName}] Tay tự động bật/tắt")) op.ToggleAutomatic();
                if (Btn($"[{op.MicKeyName}] Mic bật/tắt")) op.ToggleMic();
                if (Btn(op.Match != null && op.Match.Halted ? $"[{op.LoopKeyName}] Chạy tiếp ván mới"
                        : op.Match != null && op.Match.StopAfterThisMatch ? $"[{op.LoopKeyName}] Bỏ dừng (tự chạy lại)"
                        : $"[{op.LoopKeyName}] Dừng sau ván này")) op.ToggleLoop();
                EditorGUILayout.LabelField($"Vòng chơi: {op.LoopState()}");
            }
            if (!string.IsNullOrEmpty(op.LastMessage)) EditorGUILayout.LabelField(op.LastMessage, rich);
        }
    }
}
