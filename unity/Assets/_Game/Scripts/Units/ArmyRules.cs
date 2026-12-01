using System;
using System.Collections.Generic;
using UnityEngine;

namespace TinySiege.Units
{
    /// <summary>How many units of a type an event grants.</summary>
    [Serializable]
    public class SpawnGrant
    {
        public UnitTypeDef type;
        [Tooltip("Số cố định.")]
        public int baseCount = 1;
        [Tooltip("Cộng thêm theo tổng xu của quà.")]
        public float perCoin = 0f;
        [Tooltip("Cộng thêm theo số lượng quà (vd. tặng 3 Doughnut = 3 máy bắn đá).")]
        public int perGiftItem = 0;
        public int max = 10;

        public int Count(int totalCoins = 0, int giftItems = 0)
        {
            int n = baseCount + Mathf.FloorToInt(totalCoins * perCoin) + perGiftItem * giftItems;
            return Mathf.Clamp(n, 0, max);
        }
    }

    [Serializable]
    public class GiftTier
    {
        public string label = "Quà nhỏ";
        [Tooltip("Áp dụng khi giá 1 món quà >= mức này (xu).")]
        public int minCoinsPerGift = 0;
        public List<SpawnGrant> grants = new();
    }

    /// <summary>
    /// Viewer interaction → army. Edit this asset to rebalance; ArmySpawner reads it.
    /// </summary>
    [CreateAssetMenu(menuName = "TinySiege/Army Rules", fileName = "ArmyRules")]
    public class ArmyRules : ScriptableObject
    {
        [Header("Comment")]
        [Tooltip("Comment chứa một trong các từ này gọi lính (nếu người xem chưa có lính).")]
        public string[] joinKeywords = { "join", "vào", "vao", "zô", "zo" };
        [Tooltip("Bật: BẤT KỲ comment nào cũng gọi lính cho người chưa có lính.")]
        public bool anyCommentSpawns = false;
        public List<SpawnGrant> onJoin = new();
        [Tooltip("Sự kiện vào phòng (member join) cũng gọi lính như comment join.")]
        public bool roomJoinSpawns = false;

        [Header("Chọn hướng tấn công (comment; cũng tính là join)")]
        public string[] laneLeftWords = { "trái", "trai" };
        public string[] laneRightWords = { "phải", "phai" };
        public string[] laneMiddleWords = { "giữa", "giua" };

        [Header("Thả tim")]
        [Tooltip("Mỗi người xem thả đủ chừng này tim thì được thưởng lính.")]
        public int likesPerReward = 20;
        public List<SpawnGrant> onLikeReward = new();

        [Header("Follow / Share")]
        public List<SpawnGrant> onFollow = new();
        public List<SpawnGrant> onShare = new();

        [Header("Lính báo thù (lính bị bàn tay búng/nhón/đập/bắt → chủ lính được bù)")]
        public List<SpawnGrant> onHandHit = new();
        [Tooltip("Mỗi người xem được báo thù tối đa 1 lần trong khoảng này (giây).")]
        public float revengeCooldownSec = 8f;
        [Tooltip("Mỗi người xem được báo thù tối đa chừng này lần mỗi ván (0 = không giới hạn).")]
        public int revengeMaxPerMatch = 6;

        [Header("Quà (xếp từ mức thấp đến cao; chọn mức cao nhất thoả điều kiện)")]
        public List<GiftTier> giftTiers = new();

        public GiftTier TierFor(int coinsPerGift)
        {
            GiftTier best = null;
            foreach (var t in giftTiers)
                if (coinsPerGift >= t.minCoinsPerGift && (best == null || t.minCoinsPerGift >= best.minCoinsPerGift))
                    best = t;
            return best;
        }
    }
}
