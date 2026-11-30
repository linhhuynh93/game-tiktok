using TMPro;
using UnityEngine;

namespace TinySiege.Units
{
    public enum UnitState { Marching, AtCastle, Dying }

    /// <summary>
    /// One tiny soldier. No per-unit Update: UnitManager moves and animates all
    /// units in one loop for performance (300+ units).
    /// </summary>
    public class Unit : MonoBehaviour
    {
        [SerializeField] TextMeshPro label;
        [SerializeField] Transform body;

        public string UserId { get; private set; }
        public string DisplayName { get; private set; }
        public UnitState State { get; set; }
        public Vector3 Target { get; set; }
        public float Speed { get; set; }
        public float BobPhase { get; private set; }
        public bool IsLeader { get; private set; }
        public int Hp { get; set; }

        /// <summary>Changes on every (re)spawn so stale references (e.g. arrows in flight) can tell.</summary>
        public int Generation { get; private set; }

        public float AttackTimer { get; set; }
        public float LungeTimer { get; set; }
        public float DeathTimer { get; set; }
        public float DeathDuration { get; set; }
        public float DeathSpin { get; set; }

        public bool IsAlive => State != UnitState.Dying && gameObject.activeSelf;
        public Transform Body => body;
        public TextMeshPro Label => label;

        public void Init(string userId, string displayName, Vector3 position, Vector3 target, float speed, int hp,
            float attackInterval)
        {
            Generation++;
            UserId = userId;
            DisplayName = displayName;
            transform.position = position;
            Target = target;
            Speed = speed;
            Hp = hp;
            State = UnitState.Marching;
            BobPhase = Random.value * Mathf.PI * 2f;
            AttackTimer = Random.Range(0f, attackInterval); // desync swings
            LungeTimer = 0f;
            DeathTimer = 0f;
            if (body != null)
            {
                body.localPosition = Vector3.zero;
                body.localRotation = Quaternion.identity;
            }
            var dir = target - position;
            dir.y = 0f;
            if (dir.sqrMagnitude > 0.0001f) transform.rotation = Quaternion.LookRotation(dir);
            SetLeader(false);
        }

        public void SetLeader(bool leader)
        {
            IsLeader = leader;
            if (label == null) return;
            label.gameObject.SetActive(leader);
            if (leader) label.text = DisplayName;
        }

        public void ConfigureLabel(TMP_FontAsset font, Material sharedMaterial, float height, float fontSize)
        {
            if (label == null) return;
            if (font != null) label.font = font;
            if (sharedMaterial != null) label.fontSharedMaterial = sharedMaterial;
            label.fontSize = fontSize;
            label.transform.localPosition = new Vector3(0f, height, 0f);
        }
    }
}
