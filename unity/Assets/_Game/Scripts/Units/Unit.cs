using TMPro;
using UnityEngine;

namespace TinySiege.Units
{
    public enum UnitState
    {
        /// <summary>Climbing up the table edge from underneath, then hopping onto the top.</summary>
        Climbing,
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
        // Animator state names (built by MainSceneBuilder).
        public static readonly int AnimWalk = Animator.StringToHash("Walk");
        public static readonly int AnimAttack = Animator.StringToHash("Attack");
        public static readonly int AnimIdle = Animator.StringToHash("Idle");
        public static readonly int AnimCheer = Animator.StringToHash("Cheer");
        public static readonly int AnimFall = Animator.StringToHash("Fall");
        public static readonly int AnimDie = Animator.StringToHash("Die");

        [SerializeField] TextMeshPro label;
        [SerializeField] Transform body;
        [Tooltip("Optional: animated model. Without it the unit is animated procedurally (bob/lunge).")]
        [SerializeField] Animator animator;

        int currentAnim;

        /// <summary>The prefab this instance was made from (pool key).</summary>
        public Unit SourcePrefab { get; set; }
        public UnitTypeDef Type { get; private set; }
        public bool HasAnimator => animator != null;

        public string UserId { get; private set; }
        public string DisplayName { get; private set; }
        public UnitState State { get; set; }
        public Vector3 Target { get; set; }
        public float Speed { get; set; }
        public float BobPhase { get; private set; }
        public bool IsLeader { get; private set; }
        public int Hp { get; set; }
        public int MaxHp { get; private set; } = 1;
        /// <summary>Created lazily by UnitManager on first damage.</summary>
        public HealthBar Bar { get; set; }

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
        public float ClimbTime { get; set; }
        /// <summary>Point on the table edge (y = 0) where the unit climbs over.</summary>
        public Vector3 ClimbTop { get; set; }
        public Vector3 ClimbOutward { get; set; }
        /// <summary>Name tag forced visible (e.g. while the hand plays with this unit).</summary>
        public bool NameTagShown { get; private set; }

        public bool IsAlive =>
            (State == UnitState.Marching || State == UnitState.AtCastle || State == UnitState.Climbing) && gameObject.activeSelf;
        /// <summary>On the table top and fair game for towers and the hand.</summary>
        public bool IsTargetable => IsAlive && State != UnitState.Climbing && !Frozen;
        public Transform Body => body;
        public TextMeshPro Label => label;

        public void Init(string userId, string displayName, UnitTypeDef type, Vector3 position, Vector3 target, float speed)
        {
            Generation++;
            Type = type;
            int hp = type != null ? type.hp : 1;
            float attackInterval = type != null ? type.attackIntervalSec : 1.5f;
            UserId = userId;
            DisplayName = displayName;
            transform.position = position;
            Target = target;
            Speed = speed;
            Hp = hp;
            MaxHp = Mathf.Max(1, hp);
            if (Bar != null) Bar.Hide();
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
            if (animator != null)
            {
                currentAnim = AnimWalk;
                animator.Play(AnimWalk, 0, Random.value); // desync the crowd
                animator.speed = Random.Range(0.9f, 1.1f);
            }
            var dir = target - position;
            dir.y = 0f;
            if (dir.sqrMagnitude > 0.0001f) transform.rotation = Quaternion.LookRotation(dir);
            SetLeader(false);
        }

        /// <summary>Cross-fade to an animator state (no-op if already playing it or no animator).</summary>
        public void PlayAnim(int state, float fade = 0.12f)
        {
            if (animator == null || currentAnim == state) return;
            currentAnim = state;
            animator.CrossFadeInFixedTime(state, fade);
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

        public bool LabelVisible => IsLeader || NameTagShown || (Type != null && Type.isSiege);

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
            // Siege engines are taller than soldiers: never put the name inside the model.
            label.fontSize = Mathf.Max(fontSize, label.fontSize);
            label.transform.localPosition = new Vector3(0f, Mathf.Max(height, label.transform.localPosition.y), 0f);
        }
    }
}
