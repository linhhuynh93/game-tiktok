using System;
using System.Collections.Generic;
using System.IO;
using TinySiege.Audio;
using UnityEngine;
using UnityEngine.InputSystem;

namespace TinySiege.Director
{
    /// <summary>
    /// The person on duty (TikTok wants a human present, not a fully automated stream):
    /// - Hotkeys fire hand scenarios on demand (scenarios/_operator.json).
    /// - A key toggles the automatic director (off = the hand only does what the operator fires).
    /// - Auto-restart loop: settings autoRestart / stopAfterMatches; a key (F4) stops after this match
    ///   or, once stopped, starts the next one.
    /// - Optional mic monitor: while the operator talks, music ducks and automatic hand lines wait.
    /// </summary>
    public class OperatorConsole : MonoBehaviour
    {
        [SerializeField] HandDirector director;
        [SerializeField] MusicPlayer music;
        [SerializeField] MatchDirector match;

        [Serializable]
        public class Hotkey
        {
            public string key;
            public string scenario;
            public string label;
            [NonSerialized] public Key parsed;
        }

        [Serializable]
        public class MicSettings
        {
            public bool enabled;
            public string device = "";
            public float threshold = 0.02f;
            public float holdSec = 0.8f;
            public float musicDuck = 0.35f;
        }

        [Serializable]
        class FileData
        {
            public string autoToggleKey = "F12";
            public string micToggleKey = "F11";
            public string loopToggleKey = "F4";
            public bool autoRestart = true;
            public int stopAfterMatches;
            public List<Hotkey> hotkeys = new();
            public MicSettings mic = new();
        }

        FileData data = new();
        Key autoKey = Key.F12, micKey = Key.F11, loopKey = Key.F4;
        AudioClip micClip;
        string micDevice;
        readonly float[] samples = new float[512];
        float lastLoudAt = -99f;

        public IReadOnlyList<Hotkey> Hotkeys => data.hotkeys;
        public string AutoKeyName => data.autoToggleKey;
        public string MicKeyName => data.micToggleKey;
        public string LoopKeyName => data.loopToggleKey;
        public MatchDirector Match => match;
        public bool MicOn => micClip != null;
        /// <summary>Mic level (RMS, 0..1) of the last frame.</summary>
        public float MicLevel { get; private set; }
        /// <summary>The operator is talking (or was within holdSec).</summary>
        public bool Talking => (MicOn || simulatedLevel >= 0f) && Time.unscaledTime - lastLoudAt < data.mic.holdSec;
        public string LastMessage { get; private set; } = "";

        float simulatedLevel = -1f;

        public static string ConfigPath => VoicePlayer.RepoPath("scenarios/_operator.json");

        void Awake()
        {
            if (match == null) match = FindAnyObjectByType<MatchDirector>();
            Load();
        }

        void OnEnable()
        {
            if (director != null) director.HoldAutomatic = () => Talking;
            if (music != null) music.ExtraDuck = () => Talking ? data.mic.musicDuck : 1f;
            if (data.mic.enabled) StartMic();
        }

        void OnDisable()
        {
            StopMic();
            if (director != null) director.HoldAutomatic = null;
            if (music != null) music.ExtraDuck = null;
        }

        public void Load()
        {
            try
            {
                if (File.Exists(ConfigPath)) data = JsonUtility.FromJson<FileData>(File.ReadAllText(ConfigPath)) ?? new FileData();
            }
            catch (Exception e)
            {
                Debug.LogError($"[TinySiege] _operator.json lỗi: {e.Message}");
                data = new FileData();
            }
            data.mic ??= new MicSettings();
            autoKey = ParseKey(data.autoToggleKey, Key.F12);
            micKey = ParseKey(data.micToggleKey, Key.F11);
            loopKey = ParseKey(data.loopToggleKey, Key.F4);
            if (match != null)
            {
                match.AutoRestart = data.autoRestart;
                match.StopAfterMatches = Mathf.Max(0, data.stopAfterMatches);
            }
            foreach (var h in data.hotkeys)
            {
                h.parsed = ParseKey(h.key, Key.None);
                if (h.parsed == Key.None) Debug.LogWarning($"[TinySiege] _operator.json: phím '{h.key}' không hợp lệ");
            }
        }

        static Key ParseKey(string name, Key fallback) =>
            !string.IsNullOrEmpty(name) && Enum.TryParse(name, true, out Key k) ? k : fallback;

        void Update()
        {
            var kb = Keyboard.current;
            if (kb != null)
            {
                if (autoKey != Key.None && kb[autoKey].wasPressedThisFrame) ToggleAutomatic();
                if (micKey != Key.None && kb[micKey].wasPressedThisFrame) ToggleMic();
                if (loopKey != Key.None && kb[loopKey].wasPressedThisFrame) ToggleLoop();
                foreach (var h in data.hotkeys)
                    if (h.parsed != Key.None && kb[h.parsed].wasPressedThisFrame) FireHotkey(h);
            }
            UpdateMic();
        }

        public void FireHotkey(Hotkey h)
        {
            bool ok = director != null && director.Fire(h.scenario);
            LastMessage = ok ? $"{h.key}: {h.label}" : $"{h.key}: không có kịch bản '{h.scenario}'";
        }

        /// <summary>Fire by index (automation / tests).</summary>
        public bool FireIndex(int i)
        {
            if (i < 0 || i >= data.hotkeys.Count) return false;
            FireHotkey(data.hotkeys[i]);
            return true;
        }

        public void ToggleAutomatic()
        {
            if (director == null) return;
            director.Automatic = !director.Automatic;
            LastMessage = director.Automatic ? "Bàn tay: TỰ ĐỘNG" : "Bàn tay: CHỈ THEO PHÍM";
        }

        /// <summary>
        /// Stopped on the results screen → start the next match. Running → stop after this match
        /// (press again to cancel the stop).
        /// </summary>
        public void ToggleLoop()
        {
            if (match == null) return;
            if (match.Halted)
            {
                match.ContinueLoop();
                LastMessage = "Vòng chơi: CHẠY TIẾP";
            }
            else
            {
                match.StopAfterThisMatch = !match.StopAfterThisMatch;
                LastMessage = match.StopAfterThisMatch ? "Vòng chơi: sẽ DỪNG sau ván này" : "Vòng chơi: tự chạy lại";
            }
        }

        /// <summary>Short loop state for overlays: "tự chạy lại", "dừng sau ván này", "ĐÃ DỪNG"...</summary>
        public string LoopState()
        {
            if (match == null) return "-";
            if (match.Halted) return $"ĐÃ DỪNG ({match.HaltReason}) – bấm {data.loopToggleKey} chạy tiếp";
            if (match.StopAfterThisMatch) return "dừng sau ván này";
            if (!match.AutoRestart) return "dừng sau ván này (tắt tự chạy lại)";
            return match.StopAfterMatches > 0
                ? $"tự chạy lại, ván {match.MatchesThisRun}/{match.StopAfterMatches}"
                : "tự chạy lại mãi";
        }

        public void ToggleMic()
        {
            if (MicOn) StopMic();
            else StartMic();
            LastMessage = MicOn ? $"Mic: BẬT ({micDevice})" : "Mic: TẮT";
        }

        void StartMic()
        {
            if (Microphone.devices.Length == 0)
            {
                LastMessage = "Mic: không tìm thấy micro";
                return;
            }
            micDevice = string.IsNullOrEmpty(data.mic.device) ? Microphone.devices[0] : data.mic.device;
            micClip = Microphone.Start(micDevice, true, 1, 16000);
        }

        void StopMic()
        {
            if (micClip != null && Microphone.IsRecording(micDevice)) Microphone.End(micDevice);
            micClip = null;
        }

        /// <summary>Test hook: pretend the mic hears this level (negative = off).</summary>
        public void SimulateLevel(float level) => simulatedLevel = level;

        void UpdateMic()
        {
            float level = 0f;
            if (simulatedLevel >= 0f) level = simulatedLevel;
            else if (micClip != null)
            {
                int pos = Microphone.GetPosition(micDevice) - samples.Length;
                if (pos < 0) pos += micClip.samples;
                if (pos >= 0 && micClip.GetData(samples, pos))
                {
                    float sum = 0f;
                    foreach (var s in samples) sum += s * s;
                    level = Mathf.Sqrt(sum / samples.Length);
                }
            }
            MicLevel = level;
            if (level >= data.mic.threshold) lastLoudAt = Time.unscaledTime;
        }
    }
}
