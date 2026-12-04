using UnityEngine;

namespace TinySiege.Hand
{
    /// <summary>Hand damage scales with the target so it matters against everything
    /// but never one-shots siege engines.</summary>
    [System.Serializable]
    public struct HandDamage
    {
        public int flat;
        [Range(0f, 1f)] public float percentMaxHp;

        public int For(int maxHp, float multiplier = 1f) =>
            Mathf.Max(0, Mathf.RoundToInt((flat + percentMaxHp * maxHp) * multiplier));
    }

    /// <summary>Hand timing, reach and force tuning. 1 world unit = 10 cm.</summary>
    [CreateAssetMenu(menuName = "TinySiege/Hand Config", fileName = "HandConfig")]
    public class HandConfig : ScriptableObject
    {
        [Tooltip("Độ to của bàn tay (1 = bàn tay người thật so với bàn 1.4 x 2.2 m).")]
        public float handScale = 1.25f;

        [Header("Vai ảo: cánh tay luôn chĩa từ đây (sau-phải camera) tới bàn tay")]
        public Vector3 shoulderPosition = new(12f, 4f, -8f); // off to the right at table height → the arm comes in from the right edge, never across the lens

        [Header("Chỗ nghỉ (tay thò vào từ góc dưới-phải)")]
        public Vector3 restPosition = new(4.3f, 3f, -4.8f);
        public float restPitchDeg = 18f;
        public float idleBobAmount = 0.06f;

        [Header("Cử chỉ (chỉ tay, vẫy, ngón cái) – tay đưa lên trước camera")]
        public Vector3 presentPosition = new(2.2f, 5f, -8f);
        public float gestureHoldSec = 1.4f;

        [Header("Tốc độ chung")]
        public float approachSec = 0.55f;
        public float returnSec = 0.7f;

        [Header("Sát thương của bàn tay = cố định + % máu tối đa của mục tiêu")]
        [Tooltip("Búng: nhanh, 1 mục tiêu. Mặc định 10 + 5%: bộ binh còn 9, hiệp sĩ còn 47, máy bắn đá lớn -85.")]
        public HandDamage flick = new() { flat = 10, percentMaxHp = 0.05f };
        [Tooltip("Nhón (chỉ lính bộ): bóp rồi ném. Mặc định 25 + 25%: lính mỏng chết, hiệp sĩ khiên còn 20.")]
        public HandDamage pinch = new() { flat = 25, percentMaxHp = 0.25f };
        [Tooltip("Đập: diện rộng, mạnh nhất. Mặc định 40 + 15% ở tâm: máy bắn đá cần 4 lần, máy bắn đá lớn 6 lần.")]
        public HandDamage slam = new() { flat = 40, percentMaxHp = 0.15f };
        [Tooltip("Ở rìa vùng đập còn chừng này phần sát thương.")]
        [Range(0f, 1f)] public float slamEdgeDamageFactor = 0.5f;

        [Header("Búng (flick)")]
        public float flickSpeed = 11f;
        public float flickUpSpeed = 6f;
        public float flickSpinDeg = 900f;
        public float flickWindupSec = 0.22f;
        [Tooltip("Lực búng ngẫu nhiên: nhân tốc độ trong khoảng này (bay xa gần khác nhau, có kỷ lục để đua).")]
        public Vector2 flickPowerRange = new(0.75f, 1.25f);
        [Tooltip("Thỉnh thoảng búng cực mạnh (SIÊU BÚNG).")]
        [Range(0f, 1f)] public float superFlickChance = 0.12f;
        public float superFlickMultiplier = 1.6f;

        [Header("Nhón (pinch)")]
        public float pinchLiftHeight = 2.4f;
        public float pinchHoldSec = 1.0f;
        public float pinchShakeDeg = 9f;
        public float pinchThrowSpeed = 9f;

        [Header("Bắt tù binh (grab_to_tower)")]
        [Tooltip("Lắc lính trước khi mang lên tháp canh (giây).")]
        public float captureShakeSec = 0.5f;
        [Tooltip("Thời gian mang lính tới tháp canh (giây).")]
        public float captureCarrySec = 0.75f;
        [Tooltip("Lơ lửng trên tháp trước khi thả xuống (đơn vị).")]
        public float captureHoverHeight = 1.0f;

        [Header("Đập (slam)")]
        public float slamRadius = 2.0f;
        public float slamRaiseHeight = 3.5f;
        public float slamHoldSec = 0.3f;
        public float slamDropSec = 0.09f;
        public float slamUpSpeed = 5f;
        public float slamOutSpeed = 3.5f;
        public float slamShake = 0.18f;
        [Tooltip("Không đập trùm lên lâu đài: tâm đập cách lâu đài ít nhất bán kính lâu đài + khoảng này.")]
        public float slamCastleClearance = 1.0f;

        [Header("Demo tự động (tạm thời, Director thay ở bước 6)")]
        public bool autoDemo = true;
        public Vector2 autoDemoIntervalSec = new(4f, 8f);
    }
}
