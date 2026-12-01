using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>Match, wave, castle and tower balance. Edit the asset, not the code.</summary>
    [CreateAssetMenu(menuName = "TinySiege/Match Config", fileName = "MatchConfig")]
    public class MatchConfig : ScriptableObject
    {
        [Header("Nhịp trận (giây)")]
        [Tooltip("Chuẩn bị trước trận: lính kéo tới nhưng chưa đánh được.")]
        public float lobbySec = 15f;
        [Tooltip("Mỗi người xem MỚI vào trong màn chờ kéo dài thêm chừng này giây...")]
        public float lobbyExtendPerJoinSec = 2f;
        [Tooltip("...nhưng màn chờ không dài quá chừng này giây.")]
        public float lobbyMaxSec = 25f;
        public int waveCount = 5;
        public float waveDurationSec = 45f;
        [Tooltip("Màn kết quả trước khi sang ván mới.")]
        public float endScreenSec = 12f;

        [Header("Lâu đài")]
        [Tooltip("Máu thành khi TẮT tự cân bằng.")]
        public int castleMaxHp = 12000;

        [Header("Tự cân bằng độ khó (máu thành theo sức chat các ván trước)")]
        [Tooltip("Bật: máu thành mỗi ván tính từ lượng sát thương chat gây được ở các ván trước.")]
        public bool adaptiveCastleHp = true;
        [Tooltip("Máu thành ván đầu tiên (chưa có số liệu).")]
        public int adaptiveStartHp = 3000;
        public int adaptiveMinHp = 1200;
        public int adaptiveMaxHp = 80000;
        [Tooltip("Máu ván sau = sức chat ước tính × hệ số này. < 1: chat cùng sức như ván trước sẽ thắng sát nút.")]
        [Range(0.5f, 1.5f)] public float adaptiveTargetRatio = 0.9f;
        [Tooltip("Mỗi ván tiến về mục tiêu bao nhiêu (1 = nhảy hẳn, 0.5 = nửa đường) để không giật cục.")]
        [Range(0.1f, 1f)] public float adaptiveRate = 0.6f;
        [Tooltip("Chat thắng sớm thì sức chat ước tính = sát thương / tỉ lệ thời gian đã dùng (tối thiểu chừng này).")]
        [Range(0.1f, 1f)] public float adaptiveMinTimeFraction = 0.35f;
        [Tooltip("Nhớ máu thành qua các lần mở game (PlayerPrefs).")]
        public bool adaptiveRemember = true;
        [Tooltip("Hồi % máu tối đa khi sang đợt mới.")]
        [Range(0f, 0.5f)] public float castleHealPerWave = 0.05f;

        [Header("Tháp phòng thủ")]
        [Tooltip("Mỗi tháp bắn 1 mũi tên sau mỗi khoảng này (đợt 1).")]
        public float towerFireIntervalSec = 0.8f;
        [Tooltip("Mỗi đợt sau, tốc độ bắn tăng thêm chừng này (0.25 = +25%).")]
        public float towerRatePerWave = 0.25f;
        public float towerRange = 10f;
        [Tooltip("Sát thương mỗi mũi tên của tháp (bộ binh 20 máu = 2 mũi).")]
        public int arrowDamage = 10;
        public float arrowSpeed = 10f;
        public float arrowArcHeight = 1.2f;

        [Header("Tù binh trên tháp canh (lính bị tay bắt, đổi phe)")]
        [Tooltip("Sát thương mỗi mũi tên của tù binh.")]
        public int prisonerArrowDamage = 12;
        [Tooltip("Tù binh bắn 1 mũi sau mỗi khoảng này (cũng tăng theo đợt như tháp).")]
        public float prisonerFireIntervalSec = 1.1f;
        public float prisonerRange = 9f;

        public float TowerRateMultiplier(int wave) => 1f + towerRatePerWave * Mathf.Max(0, wave - 1);

        public float MatchDurationSec => waveCount * waveDurationSec;

        /// <summary>
        /// Castle HP for the next match from how the last one went.
        /// Chat lost: its strength ≈ damage dealt in the full match.
        /// Chat won early: strength ≈ damage / share of match time used (it had more to give).
        /// Next HP moves part of the way toward strength × targetRatio, clamped.
        /// </summary>
        public int NextAdaptiveHp(int currentHp, int damageDealt, bool chatWon, float timeUsedFraction)
        {
            float strength = chatWon
                ? damageDealt / Mathf.Clamp(timeUsedFraction, adaptiveMinTimeFraction, 1f)
                : damageDealt;
            float target = strength * adaptiveTargetRatio;
            float next = Mathf.Lerp(currentHp, target, adaptiveRate);
            return Mathf.Clamp(Mathf.RoundToInt(next / 100f) * 100, adaptiveMinHp, adaptiveMaxHp);
        }
    }
}
