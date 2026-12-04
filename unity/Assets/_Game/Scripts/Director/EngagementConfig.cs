using System;
using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>A wave bonus chat can vote for (comment its number).</summary>
    [Serializable]
    public class VoteOption
    {
        public string label = "Xung phong";
        [Tooltip("Mô tả ngắn hiện trên bảng bình chọn.")]
        public string hint = "lính chạy nhanh";
        [Tooltip("Nhân tốc độ chạy của lính chat trong đợt đó.")]
        public float speed = 1f;
        [Tooltip("Nhân sát thương lính chat gây cho thành.")]
        public float castleDamage = 1f;
        [Tooltip("Nhân sát thương lính chat nhận từ mũi tên.")]
        public float arrowDamageTaken = 1f;
    }

    /// <summary>
    /// Keep-viewers-coming-back systems: viewer levels and leaderboards, wave votes, jailbreak,
    /// golden hour and gift combos. Edit the asset, not the code.
    /// </summary>
    [CreateAssetMenu(menuName = "TinySiege/Engagement Config", fileName = "EngagementConfig")]
    public class EngagementConfig : ScriptableObject
    {
        [Header("Cấp người xem (lưu giữa các ván và các buổi live)")]
        public bool progressEnabled = true;
        [Tooltip("XP cho mỗi ván có tham gia (có lính).")]
        public int xpPerMatch = 10;
        [Tooltip("XP cho mỗi điểm sát thương vào thành (0.05 = 20 sát thương được 1 XP).")]
        public float xpPerCastleDamage = 0.05f;
        [Tooltip("XP cho mỗi xu quà.")]
        public float xpPerCoin = 1f;
        [Tooltip("XP cho mỗi lính chat mà tù binh của người xem bắn hạ (làm tù binh vẫn có lợi).")]
        public int xpPerPrisonerKill = 3;
        [Tooltip("XP thưởng thêm khi chat thắng (cho người có tham gia).")]
        public int xpWinBonus = 25;
        [Tooltip("Lên cấp L cần tổng XP = base × L(L-1)/2 (cấp 2: 50, cấp 3: 150, cấp 5: 500, cấp 10: 2250).")]
        public int xpLevelBase = 50;
        public int maxLevel = 99;
        [Tooltip("Lính bền hơn chừng này mỗi cấp trên cấp 1.")]
        public float hpBonusPerLevel = 0.03f;
        [Tooltip("Tối đa (0.3 = +30% máu).")]
        public float hpBonusMax = 0.3f;
        [Tooltip("Số người trong mỗi bảng xếp hạng ở màn kết quả.")]
        public int leaderboardSize = 5;

        [Header("Bình chọn đợt sau (comment 1 / 2 / 3)")]
        public bool votesEnabled = true;
        public VoteOption[] voteOptions =
        {
            new() { label = "Xung phong", hint = "lính chạy nhanh", speed = 1.4f },
            new() { label = "Khiên gỗ", hint = "ít đau vì tên", arrowDamageTaken = 0.6f },
            new() { label = "Búa tạ", hint = "đánh thành mạnh", castleDamage = 1.4f },
        };
        [Tooltip("Cần ít nhất chừng này phiếu thì mới áp dụng (ít hơn: đợt sau bình thường).")]
        public int minVotes = 1;

        [Header("Vượt ngục (comment để cứu tù binh)")]
        public bool jailbreakEnabled = true;
        public string[] jailbreakWords = { "vượt ngục", "vuot nguc", "cứu", "cuu" };
        [Tooltip("Số điểm cần để 1 tù binh thoát.")]
        public int jailbreakNeeded = 12;
        [Tooltip("Chủ của tù binh comment được tính chừng này điểm (người khác 1).")]
        public int jailbreakOwnerPoints = 3;
        [Tooltip("Mỗi người góp điểm tối đa 1 lần trong khoảng này (giây), chống spam.")]
        public float jailbreakUserCooldownSec = 3f;
        [Tooltip("Chủ tù binh thả đủ chừng này tim = 1 điểm vượt ngục (tháo dây). 0 = tắt.")]
        public int jailbreakLikesPerPoint = 15;

        [Header("Giờ vàng (cuối đợt cuối: quà nhân lính)")]
        public bool goldenHourEnabled = true;
        public float goldenHourSec = 30f;
        public float goldenHourMultiplier = 2f;

        [Header("Combo quà (cùng 1 người tặng liên tục)")]
        public bool comboEnabled = true;
        [Tooltip("Quà kế tiếp trong khoảng này (giây) thì tính tiếp combo.")]
        public float comboWindowSec = 12f;
        [Tooltip("Mỗi bậc combo cộng thêm chừng này vào hệ số lính (combo 3 = 1 + 2×0.25 = x1.5).")]
        public float comboStep = 0.25f;
        public float comboMaxMultiplier = 2f;

        [Header("Lính tự do (quân của game khi phòng vắng, KHÔNG giả người xem)")]
        public bool freeArmyEnabled = true;
        [Tooltip("Tên hiện trên lính tự do (rõ là quân của game, không đặt tên giống người thật).")]
        public string[] freeArmyNames = { "Lính tự do", "Quân đánh thuê", "Lính hoang" };
        [Tooltip("Màu tên lính tự do (khác màu trắng của người xem).")]
        public Color freeArmyLabelColor = new(0.72f, 0.72f, 0.72f, 1f);
        [Tooltip("Số tốp lính tự do tối đa trên bàn khi không có ai chơi.")]
        public int freeArmyMaxSquads = 5;
        [Tooltip("Mỗi tốp = chừng này lần lính của 1 comment join (người xem vào thay chỗ nhận cả tốp).")]
        public int freeArmySquadSize = 2;
        [Tooltip("Có chừng này người xem thật đang có lính thì không gọi thêm lính tự do (rút dần theo tỉ lệ).")]
        public int freeArmyFullAtViewers = 6;
        [Tooltip("Giây giữa 2 lần gọi thêm 1 tốp.")]
        public float freeArmySpawnIntervalSec = 4f;
        [Tooltip("Gọi lính tự do cả lúc chuẩn bị (sảnh chờ) để bàn không trống.")]
        public bool freeArmyInLobby = true;
        [Tooltip("Nhân sát thương lính tự do gây cho thành.")]
        public float freeArmyCastleDamageMultiplier = 0.5f;
        [Tooltip("Lính tự do không đánh được thành xuống dưới mức máu này (0.5 = 50%): chỉ người xem thật mới phá được thành.")]
        [Range(0f, 1f)] public float freeArmyCastleFloor = 0.5f;
        [Tooltip("Người xem mới comment join thì nhận luôn 1 tốp lính tự do đang đánh (đổi tên ngay).")]
        public bool freeArmyAdopt = true;
        [Tooltip("Mỗi chừng này giây hiện 1 lời mời khi còn lính tự do trên bàn (0 = tắt).")]
        public float freeArmyInviteEverySec = 25f;

        public int LevelForXp(long xp)
        {
            if (xpLevelBase <= 0) return 1;
            int l = Mathf.FloorToInt((1f + Mathf.Sqrt(1f + 8f * xp / xpLevelBase)) * 0.5f);
            return Mathf.Clamp(l, 1, maxLevel);
        }

        public long XpForLevel(int level) => (long)xpLevelBase * level * (level - 1) / 2;

        public float HpMultiplier(int level) => 1f + Mathf.Min(hpBonusMax, hpBonusPerLevel * Mathf.Max(0, level - 1));
    }
}
