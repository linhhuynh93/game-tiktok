using UnityEngine;
using UnityEngine.InputSystem;

namespace TinySiege.UI
{
    /// <summary>
    /// Window size for built players (the Editor uses the Game view). The game is portrait
    /// 1080x1920; most monitors are shorter than 1920 px, so by default the window is the
    /// largest 9:16 that fits the screen. F2 switches to exactly 1080x1920 (portrait monitor,
    /// sharpest OBS capture) and back. "-screen-width/-screen-height" on the command line win.
    /// </summary>
    public class DisplaySetup : MonoBehaviour
    {
        const int TargetW = 1080, TargetH = 1920;
        bool full;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Init()
        {
            if (Application.isEditor) return;
            var go = new GameObject("DisplaySetup");
            DontDestroyOnLoad(go);
            var d = go.AddComponent<DisplaySetup>();
            if (!HasArg("-screen-height") && !HasArg("-screen-width")) d.Apply(false);
        }

        static bool HasArg(string name)
        {
            foreach (var a in System.Environment.GetCommandLineArgs())
                if (string.Equals(a, name, System.StringComparison.OrdinalIgnoreCase)) return true;
            return false;
        }

        void Apply(bool exact)
        {
            full = exact;
            int w = TargetW, h = TargetH;
            if (!exact)
            {
                var desk = Screen.currentResolution;
                int maxH = Mathf.Max(480, desk.height - 100); // leave room for the taskbar / title bar
                if (h > maxH)
                {
                    h = maxH;
                    w = Mathf.RoundToInt(h * 9f / 16f);
                }
            }
            Screen.SetResolution(w, h, FullScreenMode.Windowed);
            Debug.Log($"[TinySiege] Cửa sổ {w}x{h}{(exact ? " (đúng 1080x1920)" : " (vừa màn hình)")}");
        }

        void Update()
        {
            var kb = Keyboard.current;
            if (kb != null && kb.f2Key.wasPressedThisFrame) Apply(!full);
        }
    }
}
