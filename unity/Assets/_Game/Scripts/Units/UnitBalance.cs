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
        [Tooltip("Tạo sẵn chừng này lính (ẩn) lúc mở game, để quà lớn đầu tiên không làm khựng hình. 0 = tắt.")]
        public int prewarmInfantry = 240;
        [Tooltip("Tạo sẵn mỗi mẫu xe công thành chừng này chiếc.")]
        public int prewarmSiegePerPrefab = 4;
        [Tooltip("Số lính tạo sẵn mỗi frame (rải ra cho mượt).")]
        public int prewarmPerFrame = 6;

        [Header("Di chuyển")]
        public float moveSpeedJitter = 0.25f;
        [Tooltip("Lính đánh gần dừng cách tâm lâu đài khoảng này (+ ngẫu nhiên).")]
        public float stopRadius = 2.4f;
        public float stopRadiusJitter = 0.8f;
        [Tooltip("Mép lâu đài tính từ tâm (lính đánh xa đứng ở mép + tầm bắn).")]
        public float castleEdgeRadius = 1.8f;
        public float turnSpeedDeg = 540f;

        [Header("Trèo lên bàn")]
        [Tooltip("Lính bắt đầu dưới mặt bàn bao xa (đơn vị; bàn dày 0.4).")]
        public float climbDepth = 0.9f;
        public float climbSec = 1.1f;
        public float climbHopSec = 0.35f;

        [Header("Bị bàn tay hất văng (không chết)")]
        [Tooltip("Rơi xuống bàn thì nằm choáng chừng này giây rồi đánh tiếp.")]
        public float stunSec = 0.9f;
        [Tooltip("Văng khỏi bàn thì biến mất chừng này giây rồi trèo lại mép bàn gần chỗ rơi, giữ nguyên máu.")]
        public float returnDelaySec = 4f;
        [Tooltip("Xe công thành nặng: lực hất nhân hệ số này, không văng khỏi bàn.")]
        [Range(0f, 1f)] public float heavyKnockScale = 0.3f;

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
        public float labelHeight = 1.05f;
        public float labelFontSize = 3.6f;
        [Tooltip("Ẩn tên bị chồng lên tên khác: kiểm tra mỗi chừng này giây.")]
        public float labelDeclutterSec = 0.15f;
        [Tooltip("Khoảng trống quanh mỗi tên (pixel ở khung 1080x1920).")]
        public float labelPaddingPx = 4f;
        [Tooltip("Bù phối cảnh cho tên: 0 = tên gần camera to hẳn, 1 = mọi tên cùng cỡ trên màn hình.")]
        [Range(0f, 1f)] public float labelDistanceCompensation = 0.7f;
        [Tooltip("Giới hạn hệ số co/giãn tên (nhỏ nhất, lớn nhất).")]
        public Vector2 labelScaleRange = new(0.6f, 1.5f);
    }
}
