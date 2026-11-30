using TMPro;
using UnityEngine;

namespace TinySiege.Units
{
    public enum UnitState
    {
        Marching,
        AtCastle,
        Dying,
        /// <summary>Pinched by the hand; position driven by HandController.</summary>
        Held,
        /// <summary>Flicked/thrown/slammed: ballistic flight, then lies still.</summary>
        Flung,
    }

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

        /// <summary>Targeted by the hand: stops walking/attacking and towers ignore it.</summary>
        public bool Frozen { get; set; }
        public Vector3 Velocity { get; set; }
        public Vector3 AngularVelocity { get; set; }
        public float FlungTime { get; set; }
        /// <summary>Name tag forced visible (e.g. while the hand plays with this unit).</summary>
        public bool NameTagShown { get; private set; }

        public bool IsAlive => (State == UnitState.Marching || State == UnitState.AtCastle) && gameObject.activeSelf;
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
            Frozen = false;
            Velocity = Vector3.zero;
            AngularVelocity = Vector3.zero;
            FlungTime = 0f;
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
            NameTagShown = false;
            RefreshLabel();
        }

        /// <summary>Show the viewer's name on this unit regardless of leadership.</summary>
        public void ShowNameTag(bool show)
        {
            NameTagShown = show;
            RefreshLabel();
        }

        public bool LabelVisible => IsLeader || NameTagShown;

        void RefreshLabel()
        {
            if (label == null) return;
            bool on = LabelVisible;
            label.gameObject.SetActive(on);
            if (on) label.text = DisplayName;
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
