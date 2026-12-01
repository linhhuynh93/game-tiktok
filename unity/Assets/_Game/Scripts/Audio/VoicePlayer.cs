using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using TinySiege.Bridge;
using UnityEngine;
using UnityEngine.Networking;
using Random = UnityEngine.Random;

namespace TinySiege.Audio
{
    /// <summary>
    /// Speaks the hand's lines. Fixed lines use the human recordings in assets/audio/lines
    /// (id.wav, id-2.wav ...); lines with a viewer's name are spoken by the bridge's TTS
    /// (the bridge filters the text again before speaking). A new line cuts the previous one.
    /// </summary>
    [RequireComponent(typeof(AudioSource))]
    public class VoicePlayer : MonoBehaviour
    {
        [SerializeField] AudioConfig config;
        [SerializeField] BridgeClient bridge;

        static readonly string[] Extensions = { ".wav", ".ogg", ".mp3" };

        AudioSource source;
        readonly Dictionary<string, List<string>> recordings = new();
        readonly Dictionary<string, AudioClip> clipCache = new();
        string pendingTtsId;
        float pendingSince;
        int requestSeq;

        /// <summary>Fires when a clip starts: (line id, clip length in seconds).</summary>
        public event Action<string, float> Started;
        public string LastSource { get; private set; } = "";
        public AudioConfig Config => config;
        public int RecordingCount => recordings.Count;

        void Awake()
        {
            source = GetComponent<AudioSource>();
            source.playOnAwake = false;
            source.spatialBlend = 0f;
            ScanRecordings();
        }

        void OnEnable() { if (bridge != null) bridge.TtsReplied += OnTts; }
        void OnDisable() { if (bridge != null) bridge.TtsReplied -= OnTts; }

        public static string RepoPath(string relative) =>
            Path.IsPathRooted(relative) ? relative : Path.GetFullPath(Path.Combine(Application.dataPath, "../..", relative));

        public void ScanRecordings()
        {
            recordings.Clear();
            string dir = RepoPath(config.linesDir);
            if (!Directory.Exists(dir)) return;
            foreach (var f in Directory.GetFiles(dir))
            {
                string ext = Path.GetExtension(f).ToLowerInvariant();
                if (Array.IndexOf(Extensions, ext) < 0) continue;
                string name = Path.GetFileNameWithoutExtension(f);
                int dash = name.IndexOf('-');
                string id = dash > 0 ? name.Substring(0, dash) : name;
                if (!recordings.TryGetValue(id, out var list)) recordings[id] = list = new List<string>();
                list.Add(f);
            }
        }

        public bool HasRecording(string lineId) => recordings.ContainsKey(lineId);

        /// <param name="lineId">id in scenarios/_lines.json</param>
        /// <param name="text">final text (placeholders filled)</param>
        /// <param name="personalized">the line had {name}/{gift}/{count}</param>
        public void Speak(string lineId, string text, bool personalized)
        {
            pendingTtsId = null; // a newer line replaces anything still in flight
            if (!personalized && recordings.TryGetValue(lineId, out var files))
            {
                StartCoroutine(PlayFile(lineId, files[Random.Range(0, files.Count)], "rec"));
                return;
            }
            bool tts = config.useTts && (personalized || config.ttsForMissingRecordings);
            if (!tts || bridge == null || !bridge.TtsAvailable) return;
            pendingTtsId = $"{lineId}#{++requestSeq}";
            pendingSince = Time.unscaledTime;
            bridge.RequestTts(pendingTtsId, text);
        }

        public void Stop()
        {
            pendingTtsId = null;
            source.Stop();
        }

        void OnTts(string id, bool ok, string path)
        {
            if (id != pendingTtsId) return; // superseded
            pendingTtsId = null;
            if (!ok || string.IsNullOrEmpty(path)) return;
            if (Time.unscaledTime - pendingSince > config.ttsMaxLatencySec) return;
            int hash = id.IndexOf('#');
            StartCoroutine(PlayFile(hash > 0 ? id.Substring(0, hash) : id, path, "tts", cache: false));
        }

        IEnumerator PlayFile(string lineId, string path, string kind, bool cache = true)
        {
            if (!cache || !clipCache.TryGetValue(path, out var clip))
            {
                var type = path.EndsWith(".ogg", StringComparison.OrdinalIgnoreCase) ? AudioType.OGGVORBIS
                    : path.EndsWith(".mp3", StringComparison.OrdinalIgnoreCase) ? AudioType.MPEG : AudioType.WAV;
                using var req = UnityWebRequestMultimedia.GetAudioClip(new Uri(path).AbsoluteUri, type);
                yield return req.SendWebRequest();
                if (req.result != UnityWebRequest.Result.Success)
                {
                    Debug.LogWarning($"[Voice] Không mở được {path}: {req.error}");
                    yield break;
                }
                clip = DownloadHandlerAudioClip.GetContent(req);
                clip.name = Path.GetFileNameWithoutExtension(path);
                if (cache) clipCache[path] = clip;
            }
            source.Stop();
            // TTS clips are one-off: free the previous one when it isn't a cached recording.
            if (source.clip != null && source.clip != clip && !clipCache.ContainsValue(source.clip)) Destroy(source.clip);
            source.clip = clip;
            source.volume = config.voiceVolume;
            source.pitch = config.voicePitch;
            source.Play();
            LastSource = $"{kind}:{clip.name} {clip.length:0.0}s";
            Started?.Invoke(lineId, clip.length / Mathf.Max(0.1f, config.voicePitch));
        }
    }
}
