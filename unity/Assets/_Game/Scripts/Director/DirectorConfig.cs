using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>Pacing of the automatic hand (the scenario files decide *what*, this decides *how often*).</summary>
    [CreateAssetMenu(menuName = "TinySiege/Director Config", fileName = "DirectorConfig")]
    public class DirectorConfig : ScriptableObject
    {
        [Header("Nhịp chung")]
        [Tooltip("Khoảng nghỉ tối thiểu giữa 2 hành động bất kỳ của tay (giây).")]
        public float minGapSec = 1.2f;
        [Tooltip("Tối đa số kịch bản chờ xử lý; cũ nhất bị bỏ khi đầy.")]
        public int maxPending = 12;

        [Header("Hồi chiêu theo hành động (giây)")]
        public float flickCooldown = 1.5f;
        public float pinchCooldown = 5f;
        public float slamCooldown = 7f;
        public float gestureCooldown = 3f;

        [Header("Theo dõi trận")]
        [Tooltip("Kiểm tra máu thành / đám đông / rảnh tay mỗi chừng này giây.")]
        public float pollSec = 0.5f;

        [Header("Thoại")]
        public float subtitleSec = 2.8f;
    }
}
