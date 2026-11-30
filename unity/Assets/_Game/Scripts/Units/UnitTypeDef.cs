using UnityEngine;

namespace TinySiege.Units
{
    public enum ProjectileKind { None, Arrow, Boulder }

    public enum UnitEntry
    {
        /// <summary>Climbs up a table edge from underneath.</summary>
        ClimbEdge,
        /// <summary>Rolls out of the siege gate (heavy engines can't climb).</summary>
        SiegeGate,
    }

    public enum AttackMotion
    {
        /// <summary>Animated characters play their attack clip; others jab forward.</summary>
        Lunge,
        /// <summary>Siege engines kick back when firing.</summary>
        Recoil,
    }

    /// <summary>One kind of attacker (footman, archer, catapult…). All numbers live here.</summary>
    [CreateAssetMenu(menuName = "TinySiege/Unit Type", fileName = "UnitType")]
    public class UnitTypeDef : ScriptableObject
    {
        [Header("Nhận diện")]
        public string displayName = "Bộ binh";
        [Tooltip("Look variants; a viewer always gets the same one (hash of their id).")]
        public Unit[] prefabs;

        [Header("Chỉ số")]
        public int hp = 1;
        public float moveSpeed = 1.2f;
        [Tooltip("Sát thương mỗi đòn vào lâu đài.")]
        public int damage = 1;
        public float attackIntervalSec = 1.5f;
        [Tooltip("0 = đánh gần (đứng sát thành). >0 = đứng cách mép thành chừng này và bắn.")]
        public float attackRange = 0f;
        public ProjectileKind projectile = ProjectileKind.None;
        public float projectileSpeed = 9f;
        public float projectileArc = 1.2f;

        [Header("Hành vi")]
        public UnitEntry entry = UnitEntry.ClimbEdge;
        public AttackMotion attackMotion = AttackMotion.Lunge;
        [Tooltip("Bàn tay có thể búng/nhón (lính bộ). Xe công thành thì không, chỉ đập được.")]
        public bool handCanGrab = true;
        [Tooltip("Xe công thành: tháp ưu tiên bắn, luôn hiện tên người tặng.")]
        public bool isSiege = false;
        [Tooltip("Lăn bánh (rung nhẹ) thay vì nhún bước.")]
        public bool wheeled = false;

        public bool IsRanged => attackRange > 0f && projectile != ProjectileKind.None;
    }
}
