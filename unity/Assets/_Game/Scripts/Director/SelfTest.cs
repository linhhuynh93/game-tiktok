using System.Collections;
using System.IO;
using System.Text;
using TinySiege.Audio;
using TinySiege.Bridge;
using TinySiege.Units;
using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>
    /// Built players only: run with "-selftest &lt;folder&gt; [seconds]" to write selftest.txt (data
    /// folders found, bridge, scenarios, units, fps, window) and selftest.png, then quit.
    /// Lets a build be checked without anyone looking at the screen.
    /// </summary>
    public class SelfTest : MonoBehaviour
    {
        string outDir;
        float seconds = 20f;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Init()
        {
            var args = System.Environment.GetCommandLineArgs();
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (args[i] != "-selftest") continue;
                var t = new GameObject("SelfTest").AddComponent<SelfTest>();
                DontDestroyOnLoad(t.gameObject);
                t.outDir = args[i + 1];
                if (i + 2 < args.Length && float.TryParse(args[i + 2], System.Globalization.NumberStyles.Float,
                        System.Globalization.CultureInfo.InvariantCulture, out float s)) t.seconds = s;
                return;
            }
        }

        IEnumerator Start()
        {
            Directory.CreateDirectory(outDir);
            float fpsSum = 0f;
            int frames = 0;
            float until = Time.realtimeSinceStartup + seconds;
            while (Time.realtimeSinceStartup < until)
            {
                if (Time.realtimeSinceStartup > until - 5f) { fpsSum += Time.unscaledDeltaTime; frames++; }
                yield return null;
            }
            ScreenCapture.CaptureScreenshot(Path.Combine(outDir, "selftest.png"));
            yield return null;
            yield return null;

            var sb = new StringBuilder();
            sb.AppendLine($"platform={Application.platform} window={Screen.width}x{Screen.height}");
            sb.AppendLine($"fps(last 5s)={(frames > 0 ? frames / fpsSum : 0f):0}");
            sb.AppendLine($"scenarios dir={ScenarioLibrary.FindDir() ?? "(KHÔNG THẤY)"}");
            sb.AppendLine($"operator json={OperatorConsole.ConfigPath} exists={File.Exists(OperatorConsole.ConfigPath)}");
            var director = FindAnyObjectByType<HandDirector>();
            if (director != null) sb.AppendLine($"scenarios loaded={director.Library.Scenarios.Count} last={director.LastFired}");
            var op = FindAnyObjectByType<OperatorConsole>();
            if (op != null) sb.AppendLine($"hotkeys={op.Hotkeys.Count}");
            var bridge = FindAnyObjectByType<BridgeClient>();
            if (bridge != null) sb.AppendLine($"bridge={bridge.State} events={bridge.EventsReceived} tts={bridge.TtsAvailable}");
            var units = FindAnyObjectByType<UnitManager>();
            if (units != null) sb.AppendLine($"units alive={units.ActiveCount}");
            var voice = FindAnyObjectByType<VoicePlayer>();
            if (voice != null) sb.AppendLine($"voice last={voice.LastSource} recordings={voice.RecordingCount}");
            var match = FindAnyObjectByType<MatchDirector>();
            if (match != null) sb.AppendLine($"match={match.State} wave={match.Wave}");
            File.WriteAllText(Path.Combine(outDir, "selftest.txt"), sb.ToString());
            Application.Quit();
        }
    }
}
