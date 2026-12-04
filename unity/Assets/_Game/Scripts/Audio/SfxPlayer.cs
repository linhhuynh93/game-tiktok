using System;
using System.Collections.Generic;
using UnityEngine;

namespace TinySiege.Audio
{
    public enum Sfx { Flick, Slam, Pinch, Capture, Gift, BigGift, Wave, Win, Lose, CastleHit, Whee, Boing, Pop, Record }

    /// <summary>One-shot sound effects with a small voice pool and per-sound spam guard.</summary>
    public class SfxPlayer : MonoBehaviour
    {
        [Serializable]
        public struct Entry
        {
            public Sfx id;
            public AudioClip[] clips;
            [Range(0f, 1f)] public float volume;
            [Tooltip("Lệch cao độ ngẫu nhiên ±")] public float pitchJitter;
        }

        [SerializeField] AudioConfig config;
        [SerializeField] Entry[] entries;
        [SerializeField] int voices = 8;

        AudioSource[] pool;
        int next;
        readonly Dictionary<Sfx, float> lastPlayed = new();
        readonly Dictionary<Sfx, Entry> map = new();

        void Awake()
        {
            pool = new AudioSource[voices];
            for (int i = 0; i < voices; i++)
            {
                pool[i] = gameObject.AddComponent<AudioSource>();
                pool[i].playOnAwake = false;
                pool[i].spatialBlend = 0f;
            }
            if (entries != null) foreach (var e in entries) map[e.id] = e;
        }

        public void Play(Sfx id, float volumeScale = 1f)
        {
            if (!map.TryGetValue(id, out var e) || e.clips == null || e.clips.Length == 0) return;
            if (lastPlayed.TryGetValue(id, out var t) && Time.unscaledTime - t < config.sfxMinGapSec) return;
            lastPlayed[id] = Time.unscaledTime;
            var src = pool[next];
            next = (next + 1) % pool.Length;
            src.pitch = 1f + UnityEngine.Random.Range(-e.pitchJitter, e.pitchJitter);
            src.PlayOneShot(e.clips[UnityEngine.Random.Range(0, e.clips.Length)], e.volume * volumeScale * config.sfxVolume);
        }
    }
}
