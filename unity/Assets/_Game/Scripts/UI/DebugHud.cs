using TinySiege.Bridge;
using TinySiege.Director;
using TinySiege.Hand;
using TinySiege.Units;
using UnityEngine;
using UnityEngine.InputSystem;

namespace TinySiege.UI
{
    /// <summary>
    /// Temporary on-screen debug info (bridge state, unit count, FPS) and test
    /// hotkeys that inject fake events through the bridge. Toggle with F1.
    /// Replaced by the real HUD in step 7.
    /// </summary>
    public class DebugHud : MonoBehaviour
    {
        [SerializeField] BridgeClient bridge;
        [SerializeField] UnitManager units;
        [SerializeField] ArmySpawner spawner;
        [SerializeField] MatchDirector match;
        [SerializeField] HandController hand;
        [SerializeField] OperatorConsole op;
        [SerializeField] HandDirector director;
        [Tooltip("Hiện lớp debug NGAY TRONG khung game (sẽ lọt lên stream). Mặc định tắt: dùng cửa sổ Tiny Siege → Bảng người trực.")]
        [SerializeField] bool visible = false;

        public bool Visible { get => visible; set => visible = value; }
        public float Fps => fps;
        public BridgeClient Bridge => bridge;
        public UnitManager Units => units;
        public ArmySpawner Spawner => spawner;
        public MatchDirector Match => match;
        public HandController Hand => hand;
        public OperatorConsole Operator => op;
        public HandDirector Director => director;

        float fps;
        GUIStyle style;
        int testCounter;

        void Update()
        {
            fps = Mathf.Lerp(fps, 1f / Mathf.Max(Time.unscaledDeltaTime, 0.0001f), 0.05f);
            var kb = Keyboard.current;
            if (kb == null) return;
            if (kb.f1Key.wasPressedThisFrame) visible = !visible;

            // Test hotkeys (bridge must run with --simulate or --allow-inject).
            if (kb.digit1Key.wasPressedThisFrame) InjectComment("join");          // bộ binh
            if (kb.digit2Key.wasPressedThisFrame) InjectLikes(20);                // lính giáo
            if (kb.digit3Key.wasPressedThisFrame) InjectSimple("follow");         // hiệp sĩ khiên
            if (kb.digit4Key.wasPressedThisFrame) InjectSimple("share");          // cung thủ
            if (kb.digit5Key.wasPressedThisFrame) InjectGift("Rose", 1, 5);       // quà nhỏ
            if (kb.digit6Key.wasPressedThisFrame) InjectGift("Doughnut", 30, 1);  // máy bắn đá
            if (kb.digit7Key.wasPressedThisFrame) InjectGift("Corgi", 299, 1);    // xe phá thành
            if (kb.digit8Key.wasPressedThisFrame) InjectGift("Galaxy", 1000, 1);  // máy bắn đá lớn
            if (kb.digit0Key.wasPressedThisFrame) units.DespawnAll();
            if (hand != null)
            {
                if (kb.fKey.wasPressedThisFrame) hand.Perform(HandAction.Flick);
                if (kb.pKey.wasPressedThisFrame) hand.Perform(HandAction.Pinch);
                if (kb.sKey.wasPressedThisFrame) hand.Perform(HandAction.Slam);
            }
            if (match != null)
            {
                if (kb.nKey.wasPressedThisFrame) match.SkipPhase();
                if (kb.wKey.wasPressedThisFrame) match.ForceEnd(MatchResult.ChatWin);
                if (kb.lKey.wasPressedThisFrame) match.ForceEnd(MatchResult.StreamerWin);
            }
        }

        public void InjectComment(string text)
        {
            int n = ++testCounter;
            bridge.Inject($"{{\"type\":\"comment\",\"user\":{{\"id\":\"test{n}\",\"name\":\"Tester {n}\"}},\"comment\":{{\"text\":\"{text}\"}}}}");
        }

        string User(int n) => $"\"user\":{{\"id\":\"test{n}\",\"name\":\"Tester {n}\"}}";

        public void InjectSimple(string type)
        {
            int n = ++testCounter;
            bridge.Inject($"{{\"type\":\"{type}\",{User(n)}}}");
        }

        public void InjectLikes(int count)
        {
            int n = ++testCounter;
            bridge.Inject($"{{\"type\":\"like\",{User(n)},\"like\":{{\"count\":{count},\"total\":0}}}}");
        }

        public void InjectGift(string gift, int coins, int count)
        {
            int n = ++testCounter;
            bridge.Inject($"{{\"type\":\"gift\",\"user\":{{\"id\":\"test{n}\",\"name\":\"Tester {n}\"}},\"gift\":{{\"name\":\"{gift}\",\"coins\":{coins},\"count\":{count}}}}}");
        }

        void OnGUI()
        {
            if (!visible) return;
            style ??= new GUIStyle(GUI.skin.box)
            {
                alignment = TextAnchor.UpperLeft,
                fontSize = Mathf.RoundToInt(Screen.height / 92f), // stays above the LIVE pill
                richText = true,
            };
            string conn = bridge.State switch
            {
                BridgeClient.ConnectionState.Connected => "<color=#6f6>ĐÃ NỐI</color>",
                BridgeClient.ConnectionState.Connecting => "<color=#ff6>đang nối…</color>",
                _ => "<color=#f66>MẤT NỐI</color>",
            };
            string text =
                $"Bridge: {conn} ({bridge.LiveStatus})  Xem: {bridge.Viewers}\n" +
                $"Sự kiện: {bridge.EventsReceived}   Lính: {units.ActiveCount}/{units.Balance.maxUnitsAlive}" +
                $"   Chờ: {spawner.Queued}\n" +
                $"FPS: {fps:0}   [1] join [2] 20 tim [3] follow [4] share [0] xoá lính\n" +
                $"Quà: [5] Rose x5  [6] Doughnut  [7] Corgi  [8] Galaxy\n[N] qua pha  [W] chat thắng  [L] streamer thắng\nTay: [F] búng  [P] nhón  [S] đập   [F1] ẩn";
            int lines = 7;
            if (op != null)
            {
                // Operator hotkeys (the person on duty fires hand moves; F12 = automatic on/off).
                var sb = new System.Text.StringBuilder("\n<b>Người trực:</b> ");
                foreach (var h in op.Hotkeys) sb.Append($"[{h.key}] {h.label}  ");
                bool auto = director == null || director.Automatic;
                sb.Append($"\n[{op.AutoKeyName}] tay {(auto ? "<color=#6f6>TỰ ĐỘNG</color>" : "<color=#ff6>CHỈ THEO PHÍM</color>")}" +
                          $"   [{op.MicKeyName}] mic {(op.MicOn ? $"<color=#6f6>BẬT</color> {op.MicLevel:0.000}" : "tắt")}" +
                          (op.Talking ? "  <color=#ff6>đang nói</color>" : "") +
                          $"   [{op.LoopKeyName}] vòng chơi: {(op.Match != null && (op.Match.Halted || op.Match.StopAfterThisMatch) ? $"<color=#ff6>{op.LoopState()}</color>" : op.LoopState())}" +
                          (string.IsNullOrEmpty(op.LastMessage) ? "" : $"   · {op.LastMessage}"));
                text += sb.ToString();
                lines += 3;
            }
            float w = Screen.width * 0.94f;
            GUI.Box(new Rect(Screen.width * 0.03f, Screen.height * 0.01f, w, style.fontSize * (lines + 1.4f)), text, style);
        }
    }
}
