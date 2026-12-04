using TinySiege.Audio;
using TinySiege.Bridge;
using TinySiege.Castle;
using TinySiege.Director;
using TinySiege.Hand;
using TinySiege.Units;
using UnityEditor;
using UnityEngine;

namespace TinySiege.EditorTools
{
    /// <summary>Step 9: voice (recordings + bridge TTS) and synthesized sound effects.</summary>
    public static partial class MainSceneBuilder
    {
        const string SfxDir = Root + "/Audio/Sfx"; // made by tools/audio/make_sfx.py
        const string MusicDir = Root + "/Audio/Music"; // made by tools/audio/make_music.py

        // id, file, volume, pitch jitter
        static readonly (Sfx id, string file, float volume, float jitter)[] SfxTable =
        {
            (Sfx.Flick, "flick", 0.8f, 0.08f),
            (Sfx.Slam, "slam", 1f, 0.05f),
            (Sfx.Pinch, "pinch", 0.6f, 0.1f),
            (Sfx.Capture, "capture", 0.6f, 0f),
            (Sfx.Gift, "gift", 0.5f, 0.04f),
            (Sfx.BigGift, "gift_big", 0.7f, 0f),
            (Sfx.Wave, "wave", 0.7f, 0f),
            (Sfx.Win, "win", 0.8f, 0f),
            (Sfx.Lose, "lose", 0.8f, 0f),
            (Sfx.CastleHit, "castle_hit", 0.35f, 0.12f),
            (Sfx.Whee, "whee", 0.45f, 0.15f),
            (Sfx.Boing, "boing", 0.5f, 0.12f),
            (Sfx.Pop, "pop", 0.35f, 0.2f),
            (Sfx.Record, "record", 0.7f, 0f),
        };

        static VoicePlayer BuildAudio(GameObject systems, BridgeClient bridge, HandController hand, MatchDirector match,
            CastleController castle, UnitManager units)
        {
            var config = LoadOrCreate<AudioConfig>($"{ConfigDir}/AudioConfig.asset");

            var voiceGo = new GameObject("Voice");
            voiceGo.transform.SetParent(systems.transform, false);
            voiceGo.AddComponent<AudioSource>();
            var voice = voiceGo.AddComponent<VoicePlayer>();
            Wire(voice, ("config", config), ("bridge", bridge));

            var sfxGo = new GameObject("Sfx");
            sfxGo.transform.SetParent(systems.transform, false);
            var sfx = sfxGo.AddComponent<SfxPlayer>();
            Wire(sfx, ("config", config));
            var so = new SerializedObject(sfx);
            var arr = so.FindProperty("entries");
            arr.arraySize = SfxTable.Length;
            for (int i = 0; i < SfxTable.Length; i++)
            {
                var (id, file, volume, jitter) = SfxTable[i];
                var clip = AssetDatabase.LoadAssetAtPath<AudioClip>($"{SfxDir}/{file}.wav");
                if (clip == null) Debug.LogWarning($"[TinySiege] Thiếu {SfxDir}/{file}.wav (chạy tools/audio/make_sfx.py)");
                var e = arr.GetArrayElementAtIndex(i);
                e.FindPropertyRelative("id").enumValueIndex = (int)id;
                var clips = e.FindPropertyRelative("clips");
                clips.arraySize = 1;
                clips.GetArrayElementAtIndex(0).objectReferenceValue = clip;
                e.FindPropertyRelative("volume").floatValue = volume;
                e.FindPropertyRelative("pitchJitter").floatValue = jitter;
            }
            so.ApplyModifiedPropertiesWithoutUndo();

            var musicGo = new GameObject("Music");
            musicGo.transform.SetParent(systems.transform, false);
            var music = musicGo.AddComponent<MusicPlayer>();
            Wire(music, ("config", config), ("match", match), ("voice", voiceGo.GetComponent<AudioSource>()),
                ("baseLayer", AssetDatabase.LoadAssetAtPath<AudioClip>($"{MusicDir}/music_base.wav")),
                ("drumLayer", AssetDatabase.LoadAssetAtPath<AudioClip>($"{MusicDir}/music_drums.wav")));

            var game = sfxGo.AddComponent<GameAudio>();
            Wire(game, ("sfx", sfx), ("hand", hand), ("match", match), ("castle", castle), ("units", units), ("bridge", bridge));
            return voice;
        }
    }
}
