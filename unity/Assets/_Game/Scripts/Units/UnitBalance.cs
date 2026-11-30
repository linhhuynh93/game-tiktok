using UnityEngine;

namespace TinySiege.Units
{
    /// <summary>
    /// Army-wide numbers (limits, movement feel, physics, labels). Per-type stats live in
    /// UnitTypeDef assets; interaction → army rules live in ArmyRules.
    /// </summary>
    [CreateAssetMenu(menuName = "TinySiege/Unit Balance", fileName = "UnitBalance")]
    public class UnitBalance : ScriptableObject
    {
        [Header("Giới hạn")]
        [Tooltip("Số lính tối đa trên bàn (mục tiêu hiệu năng: 300).")]
        public int maxUnitsAlive = 300;
        [Tooltip("Số lính tối đa được spawn mỗi frame (rải đều khi quà lớn).")]
        public int maxSpawnsPerFrame = 6;
        [Tooltip("Hàng đợi spawn tối đa; vượt quá thì bỏ.")]
        public int maxQueuedSpawns = 600;

        [Header("Di chuyển")]
        public float moveSpeedJitter = 0.25f;
        [Tooltip("Lính đánh gần dừng cách tâm lâu đài khoảng này (+ ngẫu nhiên).")]
        public float stopRadius = 1.9f;
        public float stopRadiusJitter = 0.8f;
        [Tooltip("Mép lâu đài tính từ tâm (lính đánh xa đứng ở mép + tầm bắn).")]
        public float castleEdgeRadius = 1.3f;
        public float turnSpeedDeg = 540f;

        [Header("Trèo lên bàn")]
        [Tooltip("Lính bắt đầu dưới mặt bàn bao xa (đơn vị; bàn dày 0.4).")]
        public float climbDepth = 0.9f;
        public float climbSec = 1.1f;
        public float climbHopSec = 0.35f;

        [Header("Chết")]
        [Tooltip("Thời gian lính ngã trước khi biến mất.")]
        public float deathDurationSec = 1.1f;

        [Header("Bị búng / ném")]
        [Tooltip("Trọng lực khi lính bay (đơn vị/giây²; 1 đơn vị = 10cm).")]
        public float flingGravity = 30f;
        [Range(0f, 1f)] public float flingBounce = 0.35f;
        [Range(0f, 1f)] public float flingFriction = 0.55f;
        [Tooltip("Lính bay quá lâu thì xoá (giây).")]
        public float flingMaxSec = 5f;

        [Header("Hiển thị")]
        [Tooltip("Chỉ hiện tên trên 1 lính 'đội trưởng' mỗi người xem (đỡ rối + nhẹ hơn).")]
        public bool labelLeaderOnly = true;
        public float labelHeight = 0.9f;
        public float labelFontSize = 2.6f;
    }
}
