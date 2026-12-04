using System;
using UnityEngine;

namespace TinySiege.Castle
{
    /// <summary>
    /// The castle in the middle of the table: HP, hit shake, collapse animation.
    /// MatchDirector decides when it can be damaged and how hard towers fire.
    /// </summary>
    public class CastleController : MonoBehaviour
    {
        [SerializeField] float footprintRadius = 1.9f; // 3 x 3 kit cells of 1.0
        [Tooltip("Child holding all castle meshes; shaken and collapsed instead of the root.")]
        [SerializeField] Transform visual;
        [SerializeField] float shakeAmount = 0.025f;
        [Tooltip("Chiều cao còn lại khi sập (tỉ lệ).")]
        [SerializeField, Range(0.05f, 1f)] float collapsedHeight = 0.3f;
        [SerializeField] float collapseTiltDeg = 9f;
        [SerializeField] float collapseDurationSec = 1.6f;

        public float FootprintRadius => footprintRadius;
        public Vector3 Center => transform.position;

        public int MaxHp { get; private set; } = 1;
        public int Hp { get; private set; } = 1;
        public float HpFraction => MaxHp > 0 ? (float)Hp / MaxHp : 0f;
        public bool IsDestroyed => Hp <= 0;

        /// <summary>Units may damage the castle (only during a running match).</summary>
        public bool Vulnerable { get; set; }
        /// <summary>Towers shoot only while active.</summary>
        public bool DefenseActive { get; set; }
        /// <summary>Tower fire-rate multiplier (grows each wave).</summary>
        public float DefenseRate { get; set; } = 1f;

        /// <summary>(damage, userId, displayName)</summary>
        public event Action<int, string, string> Damaged;
        public event Action Destroyed;

        float shakeTimer;
        float collapseT; // 0 = standing, 1 = fully collapsed
        Vector3 visualBasePos;
        Quaternion visualBaseRot;
        Vector3 visualBaseScale;

        void Awake()
        {
            if (visual == null) visual = transform;
            visualBasePos = visual.localPosition;
            visualBaseRot = visual.localRotation;
            visualBaseScale = visual.localScale;
        }

        public void ResetCastle(int maxHp)
        {
            MaxHp = Mathf.Max(1, maxHp);
            Hp = MaxHp;
            collapseT = 0f;
            shakeTimer = 0f;
            ApplyVisual(Vector3.zero);
        }

        public void Heal(int amount)
        {
            if (IsDestroyed) return;
            Hp = Mathf.Min(MaxHp, Hp + Mathf.Max(0, amount));
        }

        /// <summary>Optional: adjusts incoming damage (amount, userId) → amount. Used to keep the free army from winning.</summary>
        public System.Func<int, string, int> DamageFilter;

        public void Damage(int amount, string userId, string displayName)
        {
            if (!Vulnerable || IsDestroyed || amount <= 0) return;
            if (DamageFilter != null && (amount = DamageFilter(amount, userId)) <= 0) return;
            Hp = Mathf.Max(0, Hp - amount);
            shakeTimer = 0.12f;
            Damaged?.Invoke(amount, userId, displayName);
            if (Hp == 0) Destroyed?.Invoke();
        }

        void Update()
        {
            if (IsDestroyed && collapseT < 1f)
                collapseT = Mathf.Min(1f, collapseT + Time.deltaTime / collapseDurationSec);

            Vector3 jitter = Vector3.zero;
            if (shakeTimer > 0f)
            {
                shakeTimer -= Time.deltaTime;
                jitter = new Vector3(UnityEngine.Random.Range(-1f, 1f), 0f, UnityEngine.Random.Range(-1f, 1f)) * shakeAmount;
            }
            if (IsDestroyed && collapseT < 1f)
                jitter += new Vector3(UnityEngine.Random.Range(-1f, 1f), 0f, UnityEngine.Random.Range(-1f, 1f)) * shakeAmount * 3f;
            ApplyVisual(jitter);
        }

        void ApplyVisual(Vector3 jitter)
        {
            if (visual == null || visual == transform) return;
            float e = collapseT * collapseT; // ease-in: crumbles faster at the end
            visual.localPosition = visualBasePos + jitter;
            visual.localScale = Vector3.Scale(visualBaseScale, new Vector3(1f, Mathf.Lerp(1f, collapsedHeight, e), 1f));
            visual.localRotation = visualBaseRot * Quaternion.Euler(collapseTiltDeg * e, 0f, collapseTiltDeg * 0.5f * e);
        }

        void OnDrawGizmosSelected()
        {
            Gizmos.color = Color.red;
            Gizmos.DrawWireSphere(transform.position, footprintRadius);
        }
    }
}
