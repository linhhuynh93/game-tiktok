using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using TinySiege.Castle;
using TinySiege.Director;
using TinySiege.Hand;
using TinySiege.Units;
using UnityEditor;
using UnityEngine;

namespace TinySiege.EditorTools
{
    /// <summary>
    /// File-based remote control of the Editor, so an external tool (e.g. a coding agent
    /// without an MCP connection) can build, play, screenshot and read errors.
    ///
    /// Protocol (folder unity/Temp/EditorAutomation/, git-ignored):
    ///   write  command.txt  – one command per line (see Run below), processed then deleted
    ///   read   result.txt   – "done <id>" + output, written when all lines finished
    /// Commands: refresh | build | play | stop | wait &lt;sec&gt; | screenshot &lt;path&gt; |
    ///           hand flick|pinch|slam|capture|demo on|demo off | match skip|chatwin|streamerwin | scenario <id> | status | errors
    /// </summary>
    [InitializeOnLoad]
    public static class EditorAutomation
    {
        static readonly string Dir = Path.GetFullPath(Path.Combine(Application.dataPath, "../Temp/EditorAutomation"));
        static string CommandFile => Path.Combine(Dir, "command.txt");
        static string ResultFile => Path.Combine(Dir, "result.txt");

        // Pending work survives domain reloads (refresh/build/play) via SessionState.
        const string QueueKey = "TinySiege.Automation.Queue";
        const string OutKey = "TinySiege.Automation.Out";
        const string IdKey = "TinySiege.Automation.Id";
        const string WaitKey = "TinySiege.Automation.WaitUntil";

        static double nextPoll;
        static readonly List<string> logBuffer = new();

        static EditorAutomation()
        {
            Directory.CreateDirectory(Dir);
            EditorApplication.update += Tick;
            Application.logMessageReceived += OnLog;
        }

        static void OnLog(string msg, string stack, LogType type)
        {
            if (type == LogType.Log) return;
            if (msg.Contains("NoSubscription") || msg.Contains("Curl error")) return; // Unity cloud noise
            lock (logBuffer)
            {
                logBuffer.Add($"[{type}] {msg}" + (type == LogType.Exception ? "\n" + FirstLines(stack, 4) : ""));
                if (logBuffer.Count > 200) logBuffer.RemoveAt(0);
            }
        }

        static string FirstLines(string s, int n)
        {
            var lines = (s ?? "").Split('\n');
            return string.Join("\n", lines, 0, Math.Min(n, lines.Length));
        }

        static void Tick()
        {
            if (EditorApplication.timeSinceStartup < nextPoll) return;
            nextPoll = EditorApplication.timeSinceStartup + 0.25;
            if (EditorApplication.isCompiling || EditorApplication.isUpdating) return;

            // New command file → enqueue.
            if (File.Exists(CommandFile) && string.IsNullOrEmpty(SessionState.GetString(QueueKey, "")))
            {
                string text;
                try { text = File.ReadAllText(CommandFile); File.Delete(CommandFile); }
                catch (IOException) { return; }
                if (File.Exists(ResultFile)) File.Delete(ResultFile);
                SessionState.SetString(QueueKey, text.Replace("\r", "").Trim());
                SessionState.SetString(OutKey, "");
                SessionState.SetInt(IdKey, SessionState.GetInt(IdKey, 0) + 1);
                lock (logBuffer) logBuffer.Clear();
            }
            RunQueue();
        }

        static void RunQueue()
        {
            string queue = SessionState.GetString(QueueKey, "");
            if (string.IsNullOrEmpty(queue)) return;

            // A "wait" in progress?
            if (double.TryParse(SessionState.GetString(WaitKey, ""), out double until) &&
                EditorApplication.timeSinceStartup < until) return;
            SessionState.EraseString(WaitKey);

            // Don't run the next step while entering/leaving play mode.
            if (EditorApplication.isPlayingOrWillChangePlaymode != EditorApplication.isPlaying) return;

            int nl = queue.IndexOf('\n');
            string line = (nl < 0 ? queue : queue.Substring(0, nl)).Trim();
            string rest = nl < 0 ? "" : queue.Substring(nl + 1);
            SessionState.SetString(QueueKey, rest); // pop first: a step may trigger a domain reload

            string output;
            try { output = Run(line); }
            catch (Exception e) { output = $"ERROR {e.GetType().Name}: {e.Message}"; }
            Append($"> {line}\n{output}");

            if (string.IsNullOrEmpty(rest.Trim())) Finish();
        }

        static void Append(string s) => SessionState.SetString(OutKey, SessionState.GetString(OutKey, "") + s + "\n");

        static void Finish()
        {
            SessionState.EraseString(QueueKey);
            var sb = new StringBuilder();
            sb.AppendLine($"done {SessionState.GetInt(IdKey, 0)}");
            sb.Append(SessionState.GetString(OutKey, ""));
            File.WriteAllText(ResultFile, sb.ToString());
        }

        static string Run(string line)
        {
            if (string.IsNullOrEmpty(line) || line.StartsWith("#")) return "";
            var parts = line.Split(new[] { ' ' }, 2, StringSplitOptions.RemoveEmptyEntries);
            string cmd = parts[0].ToLowerInvariant();
            string arg = parts.Length > 1 ? parts[1].Trim() : "";

            switch (cmd)
            {
                case "refresh":
                    AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
                    return "refreshed";
                case "build":
                    if (EditorApplication.isPlaying) return "ERROR stop play mode first";
                    MainSceneBuilder.BuildUnattended();
                    return "built";
                case "play":
                    EditorApplication.isPlaying = true;
                    return "entering play mode";
                case "stop":
                    EditorApplication.isPlaying = false;
                    return "leaving play mode";
                case "wait":
                    double sec = double.TryParse(arg, out var s) ? s : 1.0;
                    SessionState.SetString(WaitKey, (EditorApplication.timeSinceStartup + sec).ToString("R"));
                    return $"waiting {sec}s";
                case "screenshot":
                    return Screenshot(string.IsNullOrEmpty(arg) ? Path.Combine(Dir, "shot.png") : arg);
                case "hand":
                    return Hand(arg);
                case "match":
                    return Match(arg);
                case "operator":
                {
                    // "operator <n>" fire hotkey n (0-based) · "operator auto" toggle automatic ·
                    // "operator talk <level>" simulate the mic level (-1 = off)
                    if (!EditorApplication.isPlaying) return "ERROR not playing";
                    var op = UnityEngine.Object.FindAnyObjectByType<OperatorConsole>();
                    if (op == null) return "ERROR no OperatorConsole";
                    var opArgs = arg.Split(' ');
                    if (opArgs[0] == "auto") { op.ToggleAutomatic(); return op.LastMessage; }
                    if (opArgs[0] == "loop") { op.ToggleLoop(); return $"{op.LastMessage} · {op.LoopState()}"; }
                    if (opArgs[0] == "talk" && opArgs.Length > 1 && float.TryParse(opArgs[1], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out float lv))
                    { op.SimulateLevel(lv); return $"mic level {lv}"; }
                    if (int.TryParse(opArgs[0], out int idx)) return op.FireIndex(idx) ? op.LastMessage : "ERROR no hotkey";
                    return "ERROR usage: operator <n> | auto | loop | talk <level>";
                }
                case "progress":
                {
                    // "progress reset": forget all viewer levels (deletes viewers.json).
                    var prog = UnityEngine.Object.FindAnyObjectByType<ViewerProgress>();
                    if (prog != null) { prog.ResetAll(); return "viewer progress reset"; }
                    var f = System.IO.Path.Combine(UnityEngine.Application.persistentDataPath, "viewers.json");
                    if (System.IO.File.Exists(f)) System.IO.File.Delete(f);
                    return "viewer progress file deleted";
                }
                case "freearmy":
                {
                    // "freearmy on|off": switch the free army for this Play session.
                    var fa2 = UnityEngine.Object.FindAnyObjectByType<FreeArmy>();
                    if (fa2 == null) return "ERROR no FreeArmy";
                    if (arg == "on" || arg == "off") fa2.Enabled = arg == "on";
                    return fa2.Status();
                }
                case "difficulty":
                    // "difficulty reset": forget the remembered adaptive castle HP (takes effect next Play).
                    UnityEngine.PlayerPrefs.DeleteKey("TinySiege.AdaptiveCastleHp");
                    UnityEngine.PlayerPrefs.Save();
                    return "adaptive castle HP reset";
                case "scenario":
                {
                    if (!EditorApplication.isPlaying) return "ERROR not playing";
                    var d = UnityEngine.Object.FindAnyObjectByType<HandDirector>();
                    return d != null && d.Fire(arg) ? $"queued {arg}" : $"ERROR no scenario '{arg}'";
                }
                case "director":
                {
                    if (!EditorApplication.isPlaying) return "ERROR not playing";
                    var d = UnityEngine.Object.FindAnyObjectByType<HandDirector>();
                    if (d == null) return "ERROR no HandDirector";
                    d.enabled = arg != "off";
                    return $"director {(d.enabled ? "on" : "off")}";
                }
                case "prisoners":
                    return Prisoners();
                case "handinfo":
                    return HandInfo(arg);
                case "plate":
                {
                    // plate synth [w h]  → fake real-table photo + fSpy file in assets/table/
                    // plate clear        → remove assets/table/plate.json (back to the 3D table)
                    if (EditorApplication.isPlaying) return "ERROR stop play mode first";
                    var a = arg.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                    if (a.Length > 0 && a[0] == "clear")
                    {
                        var f = Path.Combine(MainSceneBuilder.PlateDir, "plate.json");
                        if (File.Exists(f)) File.Delete(f);
                        return "plate.json removed";
                    }
                    int w = a.Length > 2 ? int.Parse(a[1]) : 1440, h = a.Length > 2 ? int.Parse(a[2]) : 1920;
                    return MainSceneBuilder.WriteSyntheticPlate(w, h, new Vector3(1.5f, -1f, 1f), 56f);
                }
                case "component": // component <TypeName> on|off  (bisect per-frame costs)
                {
                    var ca = arg.Split(' ');
                    int hits = 0;
                    foreach (var mb in UnityEngine.Object.FindObjectsByType<MonoBehaviour>(FindObjectsInactive.Include, FindObjectsSortMode.None))
                        if (mb.GetType().Name == ca[0]) { mb.enabled = ca.Length < 2 || ca[1] != "off"; hits++; }
                    return $"{ca[0]}: {hits} component(s) {(ca.Length < 2 || ca[1] != "off" ? "on" : "off")}";
                }
                case "opwindow":
                    if (arg == "close")
                    {
                        foreach (var w in Resources.FindObjectsOfTypeAll<OperatorWindow>()) w.Close();
                        return "operator window closed";
                    }
                    OperatorWindow.Open();
                    return "operator window open";
                case "reimport": // reimport <Assets/...folder or file> (fix stale in-memory assets)
                    if (EditorApplication.isPlaying) return "ERROR stop play mode first";
                    AssetDatabase.ImportAsset(arg, ImportAssetOptions.ForceUpdate | ImportAssetOptions.ImportRecursive | ImportAssetOptions.ForceSynchronousImport);
                    return $"reimported {arg}";
                case "labels": // dump name-label materials of live units (readability debugging)
                {
                    if (!EditorApplication.isPlaying) return "ERROR not playing";
                    var sbl = new System.Text.StringBuilder();
                    foreach (var u in UnityEngine.Object.FindObjectsByType<Unit>(FindObjectsSortMode.None))
                    {
                        var l = u.Label;
                        if (l == null || !l.gameObject.activeInHierarchy) continue;
                        var mr = l.GetComponent<Renderer>();
                        sbl.Append($"{u.DisplayName}: enabled={l.enabled} color={l.color} shared={l.fontSharedMaterial?.name} shader={l.fontSharedMaterial?.shader?.name} kw=[{string.Join(",", l.fontSharedMaterial?.shaderKeywords ?? new string[0])}] mr={mr?.sharedMaterial?.name} subs={l.GetComponentsInChildren<TMPro.TMP_SubMesh>().Length} scale={l.transform.lossyScale.x:0.000}\n");
                    }
                    return sbl.ToString();
                }
                case "table": // table light [lightness] [grain] | table walnut
                    return TableLook.Command(arg);
                case "save": // save open scenes + assets (before quitting the Editor)
                    if (EditorApplication.isPlaying) return "ERROR stop play mode first";
                    UnityEditor.SceneManagement.EditorSceneManager.SaveOpenScenes();
                    AssetDatabase.SaveAssets();
                    return "saved";
                case "quit": // quit the Editor (after "save"); the result file is written first
                    EditorApplication.delayCall += () => EditorApplication.Exit(0);
                    return "quitting";
                case "player": // player win|mac  → Builds/<Platform>/TinySiegeLive
                    if (EditorApplication.isPlaying) return "ERROR stop play mode first";
                    return PlayerBuilder.Build(arg == "mac" ? BuildTarget.StandaloneOSX : BuildTarget.StandaloneWindows64);
                case "perf":
                    return arg == "start" ? PerfProbe.Start() : arg == "deep start" ? PerfProbe.DeepStart() : arg == "deep" ? PerfProbe.DeepReport() : arg == "deep time" ? PerfProbe.DeepReport(true, 40) : PerfProbe.Report();
                case "status":
                    return Status();
                case "errors":
                    lock (logBuffer) return logBuffer.Count == 0 ? "(no warnings/errors)" : string.Join("\n", logBuffer);
                default:
                    return $"ERROR unknown command '{cmd}'";
            }
        }

        static string Screenshot(string path)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            if (EditorApplication.isPlaying)
            {
                // Includes the IMGUI HUD; written at the end of the frame.
                ScreenCapture.CaptureScreenshot(path);
                return $"screenshot (game view) → {path}";
            }
            var cam = Camera.main;
            if (cam == null) return "ERROR no main camera";
            var rt = new RenderTexture(1080, 1920, 24);
            var prev = cam.targetTexture;
            cam.targetTexture = rt;
            cam.Render();
            cam.targetTexture = prev;
            RenderTexture.active = rt;
            var tex = new Texture2D(rt.width, rt.height, TextureFormat.RGB24, false);
            tex.ReadPixels(new Rect(0, 0, rt.width, rt.height), 0, 0);
            tex.Apply();
            RenderTexture.active = null;
            File.WriteAllBytes(path, tex.EncodeToPNG());
            UnityEngine.Object.DestroyImmediate(tex);
            rt.Release();
            UnityEngine.Object.DestroyImmediate(rt);
            return $"screenshot (camera render, no HUD) → {path}";
        }

        static string Hand(string action)
        {
            if (!EditorApplication.isPlaying) return "ERROR not playing";
            var hand = UnityEngine.Object.FindAnyObjectByType<HandController>();
            if (hand == null) return "ERROR no HandController";
            if (action == "demo on" || action == "demo off")
            {
                hand.AutoDemoEnabled = action == "demo on";
                return $"auto demo {(hand.AutoDemoEnabled ? "on" : "off")}";
            }
            var a = action switch
            {
                "pinch" => HandAction.Pinch, "slam" => HandAction.Slam, "capture" => HandAction.Capture, _ => HandAction.Flick,
            };
            return hand.Perform(a) ? $"hand {a} started" : $"hand {a} refused (busy or no target)";
        }

        static string Match(string what)
        {
            if (!EditorApplication.isPlaying) return "ERROR not playing";
            var m = UnityEngine.Object.FindAnyObjectByType<MatchDirector>();
            if (m == null) return "ERROR no MatchDirector";
            switch (what)
            {
                case "skip": m.SkipPhase(); return "phase skipped";
                case "chatwin": m.ForceEnd(MatchResult.ChatWin); return "chat wins";
                case "streamerwin": m.ForceEnd(MatchResult.StreamerWin); return "streamer wins";
                default: return $"ERROR unknown match action '{what}'";
            }
        }

        /// <summary>Hand markers in hand space (optionally after applying a named HandPose), forearm, mesh bounds.</summary>
        static string HandInfo(string pose)
        {
            var rig = UnityEngine.Object.FindAnyObjectByType<HandRig>();
            if (rig == null) return "ERROR no HandRig";
            if (!string.IsNullOrEmpty(pose))
            {
                var f = typeof(HandPose).GetField(pose, System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.Static);
                if (f == null) return $"ERROR no pose '{pose}'";
                rig.Apply((HandPose)f.GetValue(null));
            }
            var sb = new StringBuilder();
            var root = rig.transform;
            foreach (var n in new[] { "PalmCenter", "Index_0", "Index_Tip", "Middle_End", "Pinky_End", "Thumb_0", "Thumb_Tip", "Forearm" })
            {
                var t = HandRig.FindDeep(root, n);
                if (t == null) { sb.AppendLine($"{n}: missing"); continue; }
                sb.AppendLine($"{n}: local={root.InverseTransformPoint(t.position):F3} fwd={root.InverseTransformDirection(t.forward):F2}");
            }
            foreach (var r in root.GetComponentsInChildren<Renderer>())
                if (r is SkinnedMeshRenderer smr) sb.AppendLine($"skinned {smr.name} bones={smr.bones.Length} bounds={smr.bounds.size:F2} mat={smr.sharedMaterial?.name}");
            sb.AppendLine($"renderers={root.GetComponentsInChildren<Renderer>().Length}");
            return sb.ToString().TrimEnd();
        }

        /// <summary>Debug dump: every slot and every prisoner's pose.</summary>
        static string Prisoners()
        {
            if (!EditorApplication.isPlaying) return "ERROR not playing";
            var sb = new StringBuilder();
            foreach (var t in UnityEngine.Object.FindObjectsByType<Transform>(FindObjectsSortMode.None))
                if (t.name.StartsWith("PrisonerSlot_")) sb.AppendLine($"{t.name} pos={t.position}");
            foreach (var t in UnityEngine.Object.FindObjectsByType<Transform>(FindObjectsSortMode.None))
                if (t.name.StartsWith("Watchtower_"))
                {
                    var rs = t.GetComponentsInChildren<Renderer>();
                    var b = rs[0].bounds;
                    foreach (var r in rs) b.Encapsulate(r.bounds);
                    sb.AppendLine($"{t.name} bounds min={b.min} max={b.max}");
                }
            foreach (var u in UnityEngine.Object.FindObjectsByType<Unit>(FindObjectsSortMode.None))
                if (u.IsPrisoner)
                    sb.AppendLine($"prisoner {u.DisplayName} slot={u.PrisonSlot} pos={u.transform.position} rot={u.transform.eulerAngles} " +
                                  $"label active={u.Label?.gameObject.activeSelf} enabled={u.Label?.enabled} culled={u.LabelCulled} " +
                                  $"labelPos={u.Label?.transform.position} bounds={u.Label?.bounds.size}");
            return sb.ToString().TrimEnd();
        }

        static string Status()
        {
            var sb = new StringBuilder();
            sb.AppendLine($"playing={EditorApplication.isPlaying} compiling={EditorApplication.isCompiling}");
            sb.AppendLine($"scene={UnityEngine.SceneManagement.SceneManager.GetActiveScene().path}");
            if (!EditorApplication.isPlaying) return sb.ToString().TrimEnd();
            sb.AppendLine($"fps≈{1f / Mathf.Max(Time.smoothDeltaTime, 0.0001f):0}");
            var units = UnityEngine.Object.FindAnyObjectByType<UnitManager>();
            if (units != null) sb.AppendLine($"units alive={units.ActiveCount}");
            var towers = UnityEngine.Object.FindAnyObjectByType<TinySiege.Castle.PrisonerTowers>();
            if (towers != null) sb.AppendLine($"prisoners={towers.PrisonerCount}/{towers.SlotCount}");
            var m = UnityEngine.Object.FindAnyObjectByType<MatchDirector>();
            if (m != null)
                sb.AppendLine($"match={m.State} wave={m.Wave}/{m.WaveCount} timeLeft={m.TimeLeft:0} castle={m.Castle.Hp}/{m.Castle.MaxHp}");
                sb.AppendLine($"difficulty: nextHp={m.CastleHp} last=[{m.LastAdaptNote}] revengeUnits={m.Stats.TotalRevenge}");
                var ops = UnityEngine.Object.FindAnyObjectByType<LiveOps>();
                if (ops != null)
                    sb.AppendLine($"liveops: voteOpen={ops.VotingOpen} forWave={ops.VotingForWave} votes={ops.VoteCount(0)}/{ops.VoteCount(1)}/{ops.VoteCount(2)} active={ops.ActiveVote?.label ?? "-"} jail={ops.JailbreakPoints}/{ops.JailbreakNeeded} golden={ops.GoldenHour} lastCombo={ops.LastCombo} lastMul={ops.LastGiftMultiplier:0.##}");
                var fun = UnityEngine.Object.FindAnyObjectByType<TinySiege.UI.FunFx>();
                if (fun != null) sb.AppendLine(fun.Status());
                var fa = UnityEngine.Object.FindAnyObjectByType<FreeArmy>();
                if (fa != null) sb.AppendLine(fa.Status());
                sb.AppendLine($"operatorWindow open={EditorWindow.HasOpenInstances<OperatorWindow>()} inGameOverlay={UnityEngine.Object.FindAnyObjectByType<TinySiege.UI.DebugHud>()?.Visible}");
                var opc = UnityEngine.Object.FindAnyObjectByType<OperatorConsole>();
                var dir = UnityEngine.Object.FindAnyObjectByType<HandDirector>();
                if (opc != null)
                    sb.AppendLine($"operator: hotkeys={opc.Hotkeys.Count} auto={dir?.Automatic} mic={opc.MicOn} talking={opc.Talking} loop=[{opc.LoopState()}] matchNo={m.MatchNumber} last=[{opc.LastMessage}] lobbyExtended={m.LobbyExtendedSec:0}s");
                var prog = UnityEngine.Object.FindAnyObjectByType<ViewerProgress>();
                if (prog != null)
                {
                    var top = prog.TopSession(3);
                    sb.AppendLine($"progress: viewers={prog.Count} file={prog.SavePath} top=[{string.Join(", ", top.ConvertAll(r => $"{r.name} Lv{prog.Config.LevelForXp(r.xp)} {r.sessionXp}xp"))}] levelUps={prog.LastLevelUps.Count}");
                }
            var hand = UnityEngine.Object.FindAnyObjectByType<HandController>();
            if (hand != null) sb.AppendLine($"hand busy={hand.Busy} action={hand.CurrentAction}");
            var director = UnityEngine.Object.FindAnyObjectByType<HandDirector>();
            if (director != null) sb.AppendLine($"director last={director.LastFired} scenarios={director.Library.Scenarios.Count} recent=[{string.Join(" ", director.Recent)}]");
            var speech = UnityEngine.Object.FindAnyObjectByType<TinySiege.UI.SpeechBubble>();
            if (speech != null && speech.Current != null) sb.AppendLine($"speech=\"{speech.Current}\"");
            var voice = UnityEngine.Object.FindAnyObjectByType<TinySiege.Audio.VoicePlayer>();
            var br = UnityEngine.Object.FindAnyObjectByType<TinySiege.Bridge.BridgeClient>();
            if (voice != null)
            {
                var src = voice.GetComponent<AudioSource>();
                sb.AppendLine($"voice last={voice.LastSource} playing={src.isPlaying} recordings={voice.RecordingCount} tts={br?.TtsAvailable}");
            }
            var music = UnityEngine.Object.FindAnyObjectByType<TinySiege.Audio.MusicPlayer>();
            if (music != null) sb.AppendLine($"music base={music.BaseVolume:0.00} drums={music.DrumVolume:0.00}");
            return sb.ToString().TrimEnd();
        }
    }
}
