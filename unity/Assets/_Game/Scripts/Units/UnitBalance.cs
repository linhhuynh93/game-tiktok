using UnityEngine;

namespace TinySiege.Units
{
    /// <summary>All unit/spawn balance numbers. Edit the asset, not the code.</summary>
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

        [Header("Comment")]
        [Tooltip("Comment chứa một trong các từ này sẽ gọi 1 lính (nếu người xem chưa có lính).")]
        public string[] joinKeywords = { "join", "vào", "vao", "zô", "zo" };
        [Tooltip("Bật: BẤT KỲ comment nào cũng gọi 1 lính cho người chưa có lính.")]
        public bool anyCommentSpawns = false;
        [Tooltip("Sự kiện vào phòng (member join) có gọi lính không.")]
        public bool roomJoinSpawns = false;

        [Header("Quà")]
        [Tooltip("Số lính = base + tổng xu * perCoin, làm tròn, giới hạn max.")]
        public float giftBaseUnits = 2f;
        public float giftUnitsPerCoin = 0.5f;
        public int giftMaxUnits = 40;

        [Header("Follow / Share")]
        public int followUnits = 1;
        public int shareUnits = 0;

        [Header("Di chuyển")]
        public float moveSpeed = 1.2f;
        public float moveSpeedJitter = 0.25f;
        [Tooltip("Lính dừng cách tâm lâu đài khoảng này (+ ngẫu nhiên).")]
        public float stopRadius = 1.9f;
        public float stopRadiusJitter = 0.8f;
        public float turnSpeedDeg = 540f;

        [Header("Chiến đấu")]
        public int unitHp = 1;
        [Tooltip("Sát thương mỗi nhát vào lâu đài.")]
        public int attackDamage = 1;
        public float attackIntervalSec = 1.5f;
        [Tooltip("Thời gian lính ngã trước khi biến mất.")]
        public float deathDurationSec = 0.6f;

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
        public float labelHeight = 0.75f;
        public float labelFontSize = 2.6f;

        public int UnitsForGift(int totalCoins)
        {
            int n = Mathf.FloorToInt(giftBaseUnits + totalCoins * giftUnitsPerCoin + 0.5f);
            return Mathf.Clamp(n, 1, giftMaxUnits);
        }
    }
}
