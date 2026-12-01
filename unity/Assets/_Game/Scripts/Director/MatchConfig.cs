using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>Match, wave, castle and tower balance. Edit the asset, not the code.</summary>
    [CreateAssetMenu(menuName = "TinySiege/Match Config", fileName = "MatchConfig")]
    public class MatchConfig : ScriptableObject
    {
        [Header("Nhịp trận (giây)")]
        [Tooltip("Chuẩn bị trước trận: lính kéo tới nhưng chưa đánh được.")]
        public float lobbySec = 8f;
        public int waveCount = 5;
        public float waveDurationSec = 45f;
        [Tooltip("Màn kết quả trước khi sang ván mới.")]
        public float endScreenSec = 12f;

        [Header("Lâu đài")]
        public int castleMaxHp = 12000;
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
    }
}
