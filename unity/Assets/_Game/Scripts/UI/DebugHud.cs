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
        [SerializeField] bool visible = true;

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
            if (kb.digit1Key.wasPressedThisFrame) InjectComment("join");
            if (kb.digit2Key.wasPressedThisFrame) InjectGift("Rose", 1, 5);
            if (kb.digit3Key.wasPressedThisFrame) InjectGift("Galaxy", 1000, 1);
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

        void InjectComment(string text)
        {
            int n = ++testCounter;
            bridge.Inject($"{{\"type\":\"comment\",\"user\":{{\"id\":\"test{n}\",\"name\":\"Tester {n}\"}},\"comment\":{{\"text\":\"{text}\"}}}}");
        }

        void InjectGift(string gift, int coins, int count)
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
                fontSize = Mathf.RoundToInt(Screen.height / 70f),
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
                $"FPS: {fps:0}   [1] join  [2] Rose x5  [3] Galaxy  [0] xoá lính\n[N] qua pha  [W] chat thắng  [L] streamer thắng\nTay: [F] búng  [P] nhón  [S] đập   [F1] ẩn";
            float w = Screen.width * 0.94f;
            GUI.Box(new Rect(Screen.width * 0.03f, Screen.height * 0.01f, w, style.fontSize * 7f), text, style);
        }
    }
}
