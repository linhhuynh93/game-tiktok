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
        /// <summary>Pinched by the hand (still alive); position driven by HandController.</summary>
        Held,
        /// <summary>Dead body flying (killed by a slam or squeeze); lies still, then vanishes.</summary>
        Flung,
        /// <summary>Alive, sent flying by the hand (flick/toss/slam survivor).</summary>
        Knocked,
        /// <summary>Alive, landed on the table and dazed for a moment before fighting on.</summary>
        Stunned,
        /// <summary>Alive, fell off the table: hidden for a while, then climbs back up with the same HP.</summary>
        Away,
        /// <summary>Captured by the hand and put on a watchtower: now defends the castle (keeps the viewer's name).</summary>
        Prisoner,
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

        /// <summary>User ids of the game's own "free army" (not real viewers) start with this.</summary>
        public const string BotPrefix = "npc:";
        public static bool IsBotId(string userId) => userId != null && userId.StartsWith(BotPrefix, System.StringComparison.Ordinal);

        public string UserId { get; private set; }
        public string DisplayName { get; private set; }
        /// <summary>Belongs to the free army (game-run filler soldiers, never a viewer).</summary>
        public bool IsBot => IsBotId(UserId);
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
        public float StunTimer { get; set; }
        public float AwayTimer { get; set; }
        /// <summary>Where the unit left the table (to climb back near it).</summary>
        public Vector3 ExitPoint { get; set; }
        public bool Hidden { get; private set; }
        /// <summary>Name tag forced visible (e.g. while the hand plays with this unit).</summary>
        public bool NameTagShown { get; private set; }
        /// <summary>Watchtower slot while a prisoner, else -1.</summary>
        public int PrisonSlot { get; set; } = -1;
        public float FireTimer { get; set; }
        /// <summary>Spawn order: older units win name-tag space when labels overlap.</summary>
        public int SpawnSeq { get; set; }
        /// <summary>Label hidden by the overlap pass (not by game logic).</summary>
        public bool LabelCulled { get; private set; }

        public bool IsAlive =>
            State != UnitState.Dying && State != UnitState.Flung && gameObject.activeSelf;
        /// <summary>Standing on the table top (fighting or dazed).</summary>
        public bool IsOnTable => State == UnitState.Marching || State == UnitState.AtCastle || State == UnitState.Stunned;
        /// <summary>Fair game for towers and the hand.</summary>
        public bool IsTargetable => (State == UnitState.Marching || State == UnitState.AtCastle) && !Frozen && gameObject.activeSelf;
        /// <summary>Heavy (siege) units can't be lifted or thrown off the table.</summary>
        public bool IsHeavy => Type != null && !Type.handCanGrab;
        public bool IsPrisoner => State == UnitState.Prisoner;
        public Transform Body => body;
        public TextMeshPro Label => label;
        /// <summary>Viewer level (ViewerProgress); shown before the name from level 2.</summary>
        public int Level { get; private set; } = 1;

        /// <summary>Apply the owner's level: name prefix and a max-HP bonus.</summary>
        public void ApplyLevel(int level, float hpMultiplier)
        {
            Level = Mathf.Max(1, level);
            if (hpMultiplier > 1f)
            {
                MaxHp = Mathf.Max(1, Mathf.RoundToInt(MaxHp * hpMultiplier));
                Hp = MaxHp;
            }
            RefreshLabel();
        }

        public void Init(string userId, string displayName, UnitTypeDef type, Vector3 position, Vector3 target, float speed)
        {
            Generation++;
            Type = type;
            Level = 1;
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
            StunTimer = 0f;
            AwayTimer = 0f;
            PrisonSlot = -1;
            FireTimer = 0f;
            SetLabelColor(Color.white);
            SetLabelCulled(false);
            SetHidden(false);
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

        /// <summary>Hide the model, name and HP bar while the unit is off the table (it stays alive).</summary>
        public void SetHidden(bool hidden)
        {
            Hidden = hidden;
            if (body != null) body.gameObject.SetActive(!hidden);
            if (hidden && Bar != null) Bar.Hide();
            RefreshLabel();
        }

        /// <summary>A viewer takes over this (free-army) soldier: new owner and name, white tag, full HP.</summary>
        public void Reassign(string userId, string displayName)
        {
            UserId = userId;
            DisplayName = displayName;
            Level = 1;
            Hp = MaxHp; // a fresh start for the viewer
            if (Bar != null) Bar.Hide();
            if (!IsPrisoner) SetLabelColor(Color.white);
            RefreshLabel();
        }

        /// <summary>Show the viewer's name on this unit regardless of leadership.</summary>
        public void ShowNameTag(bool show)
        {
            NameTagShown = show;
            RefreshLabel();
        }

        public bool LabelVisible => IsLeader || NameTagShown || IsPrisoner || (Type != null && Type.isSiege);

        void RefreshLabel()
        {
            if (label == null) return;
            bool on = LabelVisible && !Hidden;
            label.gameObject.SetActive(on);
            if (on) label.text = Level > 1 ? $"<color=#FFC83A>Lv{Level}</color> {DisplayName}" : DisplayName;
        }

        /// <summary>Name colour: white for attackers, green for prisoners defending the castle.</summary>
        public void SetLabelColor(Color c)
        {
            if (label != null) label.color = c;
        }

        /// <summary>Overlap pass: hide this label without touching game-logic visibility.</summary>
        public void SetLabelCulled(bool culled)
        {
            if (LabelCulled == culled || label == null) return;
            LabelCulled = culled;
            label.enabled = !culled;
        }

        Vector3 labelBaseScale = Vector3.one;

        /// <summary>Scale the name tag (perspective compensation); 1 = as authored.</summary>
        public void SetLabelScale(float k)
        {
            if (label != null) label.transform.localScale = labelBaseScale * k;
        }

        public void ConfigureLabel(TMP_FontAsset font, Material sharedMaterial, float height, float fontSize)
        {
            if (label == null) return;
            labelBaseScale = label.transform.localScale;
            if (font != null) label.font = font;
            if (sharedMaterial != null) label.fontSharedMaterial = sharedMaterial;
            // Siege engines are taller than soldiers: never put the name inside the model.
            label.fontSize = Mathf.Max(fontSize, label.fontSize);
            label.transform.localPosition = new Vector3(0f, Mathf.Max(height, label.transform.localPosition.y), 0f);
        }
    }
}
