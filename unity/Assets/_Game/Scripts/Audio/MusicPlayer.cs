using TinySiege.Director;
using UnityEngine;

namespace TinySiege.Audio
{
    /// <summary>
    /// Looping background music in two sample-synced layers: the base (always) and drums
    /// (faded in during battle, louder in the last wave). Ducks while the hand is talking,
    /// pauses for the win/lose jingle, then comes back for the next lobby.
    /// </summary>
    public class MusicPlayer : MonoBehaviour
    {
        [SerializeField] AudioConfig config;
        [SerializeField] AudioClip baseLayer;
        [SerializeField] AudioClip drumLayer;
        [SerializeField] MatchDirector match;
        [SerializeField] AudioSource voice;

        AudioSource baseSrc, drumSrc;
        float master = 1f, masterTarget = 1f;
        float drums, drumsTarget;
        float duck = 1f;
        float resumeAt = -1f;

        public float BaseVolume => baseSrc != null ? baseSrc.volume : 0f;
        public float DrumVolume => drumSrc != null ? drumSrc.volume : 0f;
        /// <summary>Extra duck factor (1 = none), e.g. the operator talking on the mic.</summary>
        public System.Func<float> ExtraDuck;

        void Awake()
        {
            baseSrc = MakeSource(baseLayer);
            drumSrc = MakeSource(drumLayer);
            // Start both on the same DSP tick so the layers stay locked together.
            double t = AudioSettings.dspTime + 0.1;
            if (baseLayer != null) baseSrc.PlayScheduled(t);
            if (drumLayer != null) drumSrc.PlayScheduled(t);
        }

        AudioSource MakeSource(AudioClip clip)
        {
            var s = gameObject.AddComponent<AudioSource>();
            s.clip = clip;
            s.loop = true;
            s.playOnAwake = false;
            s.spatialBlend = 0f;
            s.volume = 0f;
            s.priority = 0;
            return s;
        }

        void OnEnable()
        {
            if (match == null) return;
            match.StateChanged += OnState;
            match.WaveStarted += OnWave;
            match.MatchEnded += OnEnd;
        }

        void OnDisable()
        {
            if (match == null) return;
            match.StateChanged -= OnState;
            match.WaveStarted -= OnWave;
            match.MatchEnded -= OnEnd;
        }

        void OnState(MatchState s)
        {
            if (s == MatchState.Lobby) { masterTarget = 1f; drumsTarget = 0f; resumeAt = -1f; }
            else if (s == MatchState.Playing) { masterTarget = 1f; drumsTarget = config.musicBattleDrums; }
        }

        void OnWave(int wave)
        {
            if (match != null && wave >= match.WaveCount) drumsTarget = 1f; // final wave: full drums
        }

        void OnEnd(MatchResult r)
        {
            // Let the win/lose jingle play alone, then bring the base back softly.
            masterTarget = 0f;
            drumsTarget = 0f;
            resumeAt = Time.unscaledTime + config.musicPauseAfterEndSec;
        }

        void Update()
        {
            float dt = Time.unscaledDeltaTime;
            if (resumeAt > 0f && Time.unscaledTime >= resumeAt) { masterTarget = 0.7f; resumeAt = -1f; }
            float fade = dt / Mathf.Max(0.05f, config.musicFadeSec);
            master = Mathf.MoveTowards(master, masterTarget, fade);
            drums = Mathf.MoveTowards(drums, drumsTarget, fade);
            float duckTarget = voice != null && voice.isPlaying ? config.musicDuckWhileTalking : 1f;
            if (ExtraDuck != null) duckTarget = Mathf.Min(duckTarget, Mathf.Clamp01(ExtraDuck()));
            // duck fast, recover slowly
            duck = Mathf.MoveTowards(duck, duckTarget, dt * (duckTarget < duck ? 6f : 1.5f));
            float v = config.musicVolume * master * duck;
            baseSrc.volume = v;
            drumSrc.volume = v * drums;
        }
    }
}
