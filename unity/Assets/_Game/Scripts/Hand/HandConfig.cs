using UnityEngine;

namespace TinySiege.Hand
{
    /// <summary>Hand timing, reach and force tuning. 1 world unit = 10 cm.</summary>
    [CreateAssetMenu(menuName = "TinySiege/Hand Config", fileName = "HandConfig")]
    public class HandConfig : ScriptableObject
    {
        [Header("Vai ảo: cánh tay luôn chĩa từ đây (sau-phải camera) tới bàn tay")]
        public Vector3 shoulderPosition = new(6.5f, 7f, -10f);

        [Header("Chỗ nghỉ (tay thò vào từ góc dưới-phải)")]
        public Vector3 restPosition = new(3.5f, 1.9f, -2.6f);
        public float restPitchDeg = 18f;
        public float idleBobAmount = 0.06f;

        [Header("Tốc độ chung")]
        public float approachSec = 0.55f;
        public float returnSec = 0.7f;

        [Header("Búng (flick)")]
        public float flickSpeed = 11f;
        public float flickUpSpeed = 6f;
        public float flickSpinDeg = 900f;
        public float flickWindupSec = 0.22f;

        [Header("Nhón (pinch)")]
        public float pinchLiftHeight = 2.4f;
        public float pinchHoldSec = 1.0f;
        public float pinchShakeDeg = 9f;
        public float pinchThrowSpeed = 9f;

        [Header("Đập (slam)")]
        public float slamRadius = 1.5f;
        public float slamRaiseHeight = 3f;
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
