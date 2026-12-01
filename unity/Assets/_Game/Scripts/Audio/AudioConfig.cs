using UnityEngine;

namespace TinySiege.Audio
{
    /// <summary>Voice + sound effect settings (tweak in the Inspector, no code changes).</summary>
    [CreateAssetMenu(menuName = "TinySiege/Audio Config", fileName = "AudioConfig")]
    public class AudioConfig : ScriptableObject
    {
        [Header("Giọng (câu thoại)")]
        [Tooltip("Thư mục file thu âm, tính từ gốc repo. Tên file = id câu thoại (vd may_ha_buoi_01.wav); " +
                 "nhiều bản thu: may_ha_buoi_01-2.wav, -3... Hỗ trợ .wav .ogg .mp3.")]
        public string linesDir = "assets/audio/lines";
        [Tooltip("Câu có {name}/{gift}/{count} luôn đọc bằng TTS (thu âm không biết tên người xem).")]
        public bool useTts = true;
        [Tooltip("Câu không có tên nhưng chưa có file thu âm: đọc TTS thay thế.")]
        public bool ttsForMissingRecordings = true;
        [Tooltip("TTS về trễ hơn chừng này (giây) thì bỏ, khỏi nói lệch phụ đề.")]
        public float ttsMaxLatencySec = 2.5f;
        [Range(0f, 1f)] public float voiceVolume = 1f;
        [Range(0.5f, 1.5f)] public float voicePitch = 1f;
        [Tooltip("Phụ đề ở lại thêm chừng này sau khi nói xong.")]
        public float subtitlePadSec = 0.5f;

        [Header("Hiệu ứng âm thanh")]
        [Range(0f, 1f)] public float sfxVolume = 0.7f;
        [Tooltip("Chống ồn: một loại âm thanh không phát lại trong chừng này giây.")]
        public float sfxMinGapSec = 0.06f;
    }
}
