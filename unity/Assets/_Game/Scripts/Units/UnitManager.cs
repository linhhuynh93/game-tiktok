using System;
using System.Collections.Generic;
using TinySiege.Castle;
using TinySiege.UI;
using UnityEngine;
using Random = UnityEngine.Random;

namespace TinySiege.Units
{
    /// <summary>
    /// Owns every unit: pooling, per-viewer bookkeeping, and the single
    /// move/attack/animate loop (no Update per unit).
    /// </summary>
    public class UnitManager : MonoBehaviour
    {
        [SerializeField] UnitBalance balance;
        [SerializeField] Unit unitPrefab;
        [SerializeField] CastleController castle;
        [SerializeField] Transform unitRoot;
        [Tooltip("Table top area (x, z, width, depth) at y = 0. Flung units bounce inside it, fall off outside.")]
        [SerializeField] Rect tableArea = new(-5f, -7f, 10f, 16f);

        readonly List<Unit> active = new();          // includes dying units
        readonly Stack<Unit> pool = new();
        readonly Dictionary<string, List<Unit>> byUser = new(); // alive units only
        Quaternion labelRotation = Quaternion.identity;
        int aliveCount;

        public int ActiveCount => aliveCount;
        public UnitBalance Balance => balance;
        public bool HasRoom => aliveCount < balance.maxUnitsAlive;
        /// <summary>Units at the castle jump for joy instead of attacking (chat won).</summary>
        public bool Celebrating { get; set; }

        public event Action<Unit> UnitSpawned;
        /// <summary>Raised when a unit dies (before its death animation).</summary>
        public event Action<Unit> UnitKilled;

        void Awake()
        {
            if (unitRoot == null) unitRoot = transform;
        }

        public int CountFor(string userId) =>
            byUser.TryGetValue(userId, out var list) ? list.Count : 0;

        // ------------------------------------------------------------------ spawn / kill

        public Unit Spawn(string userId, string displayName, Vector3 position)
        {
            if (!HasRoom) return null;
            var unit = pool.Count > 0 ? pool.Pop() : CreateUnit();
            unit.gameObject.SetActive(true);

            float speed = balance.moveSpeed * (1f + Random.Range(-balance.moveSpeedJitter, balance.moveSpeedJitter));
            unit.Init(userId, displayName, position, PickCastleSlot(position), speed, balance.unitHp, balance.attackIntervalSec);

            if (!byUser.TryGetValue(userId, out var list))
                byUser[userId] = list = new List<Unit>();
            list.Add(unit);
            unit.SetLeader(!balance.labelLeaderOnly || list.Count == 1);
            if (unit.Label != null) unit.Label.transform.rotation = labelRotation;

            active.Add(unit);
            aliveCount++;
            UnitSpawned?.Invoke(unit);
            return unit;
        }

        /// <summary>Apply damage; kills the unit at 0 HP. Returns true if it died.</summary>
        public bool Damage(Unit unit, int amount)
        {
            if (unit == null || !unit.IsAlive) return false;
            unit.Hp -= amount;
            if (unit.Hp > 0) return false;
            Kill(unit);
            return true;
        }

        public void Kill(Unit unit, float extraDelay = 0f)
        {
            if (unit == null || !unit.IsAlive) return;
            MarkDead(unit);
            StartDeath(unit, extraDelay);
        }

        /// <summary>Hand pinches a unit: it stops being a soldier; HandController moves it.</summary>
        public bool Hold(Unit unit)
        {
            if (unit == null || !unit.IsAlive) return false;
            MarkDead(unit);
            unit.State = UnitState.Held;
            unit.ShowNameTag(true);
            return true;
        }

        /// <summary>Launch a unit (alive or held) into a ballistic flight.</summary>
        public void Fling(Unit unit, Vector3 velocity, Vector3 angularVelocityDeg, bool showName = false)
        {
            if (unit == null || !unit.gameObject.activeSelf) return;
            if (unit.IsAlive) MarkDead(unit);
            else if (unit.State != UnitState.Held) return;
            unit.State = UnitState.Flung;
            unit.Frozen = false;
            unit.Velocity = velocity;
            unit.AngularVelocity = angularVelocityDeg;
            unit.FlungTime = 0f;
            if (showName) unit.ShowNameTag(true);
        }

        void MarkDead(Unit unit)
        {
            aliveCount--;
            ReleaseFromUser(unit);
            UnitKilled?.Invoke(unit);
        }

        void StartDeath(Unit unit, float extraDelay)
        {
            unit.State = UnitState.Dying;
            unit.DeathDuration = balance.deathDurationSec + extraDelay;
            unit.DeathTimer = 0f;
            unit.DeathSpin = Random.Range(-1f, 1f);
        }

        /// <summary>Kill every unit with a staggered fall (streamer won).</summary>
        public void KillAll(float stagger = 1.5f)
        {
            for (int i = active.Count - 1; i >= 0; i--)
                Kill(active[i], Random.Range(0f, stagger));
        }

        /// <summary>Instantly remove every unit (new match).</summary>
        public void DespawnAll()
        {
            for (int i = active.Count - 1; i >= 0; i--)
            {
                var u = active[i];
                if (u.IsAlive) { aliveCount--; ReleaseFromUser(u); }
                ReturnToPool(u);
            }
            active.Clear();
            byUser.Clear();
            aliveCount = 0;
        }

        void ReleaseFromUser(Unit unit)
        {
            bool wasLeader = unit.IsLeader;
            unit.SetLeader(false);
            if (!byUser.TryGetValue(unit.UserId, out var list)) return;
            list.Remove(unit);
            if (list.Count == 0) byUser.Remove(unit.UserId);
            else if (wasLeader && balance.labelLeaderOnly) list[0].SetLeader(true);
        }

        void ReturnToPool(Unit unit)
        {
            unit.gameObject.SetActive(false);
            pool.Push(unit);
        }

        Unit CreateUnit()
        {
            var unit = Instantiate(unitPrefab, unitRoot);
            var fp = FontProvider.Instance;
            unit.ConfigureLabel(fp != null ? fp.Font : null, fp != null ? fp.LabelMaterial : null,
                balance.labelHeight, balance.labelFontSize);
            return unit;
        }

        // ------------------------------------------------------------------ queries

        /// <summary>Nearest living unit within range of a point (towers). Units already hitting the castle count as closer.</summary>
        public Unit FindTarget(Vector3 from, float range)
        {
            Unit best = null;
            float bestScore = range * range;
            for (int i = 0; i < active.Count; i++)
            {
                var u = active[i];
                if (!u.IsAlive || u.Frozen) continue;
                var d = u.transform.position - from;
                d.y = 0f;
                float score = d.sqrMagnitude * (u.State == UnitState.AtCastle ? 0.5f : 1f);
                if (score < bestScore) { bestScore = score; best = u; }
            }
            return best;
        }

        /// <summary>Uniformly random living, untargeted unit matching the filter (null if none).</summary>
        public Unit PickRandom(Func<Unit, bool> filter = null)
        {
            Unit chosen = null;
            int seen = 0;
            for (int i = 0; i < active.Count; i++)
            {
                var u = active[i];
                if (!u.IsAlive || u.Frozen || (filter != null && !filter(u))) continue;
                if (Random.Range(0, ++seen) == 0) chosen = u; // reservoir sampling
            }
            return chosen;
        }

        /// <summary>Living units within a horizontal radius of a point.</summary>
        public void UnitsInRadius(Vector3 point, float radius, List<Unit> result)
        {
            result.Clear();
            float r2 = radius * radius;
            for (int i = 0; i < active.Count; i++)
            {
                var u = active[i];
                if (!u.IsAlive) continue;
                var d = u.transform.position - point;
                d.y = 0f;
                if (d.sqrMagnitude <= r2) result.Add(u);
            }
        }

        public bool IsOverTable(Vector3 p) => tableArea.Contains(new Vector2(p.x, p.z));

        /// <summary>Random point on a ring around the castle, on the side facing the unit.</summary>
        Vector3 PickCastleSlot(Vector3 from)
        {
            var c = castle.Center;
            var dir = from - c;
            dir.y = 0f;
            float baseAngle = Mathf.Atan2(dir.z, dir.x);
            float angle = baseAngle + Random.Range(-1.4f, 1.4f);
            float r = balance.stopRadius + Random.Range(0f, balance.stopRadiusJitter);
            return new Vector3(c.x + Mathf.Cos(angle) * r, from.y, c.z + Mathf.Sin(angle) * r);
        }

        // ------------------------------------------------------------------ main loop

        void LateUpdate()
        {
            // Labels face the camera like billboards; the camera is fixed, so one rotation fits all.
            var cam = Camera.main;
            if (cam != null) labelRotation = cam.transform.rotation;

            float dt = Time.deltaTime;
            float t = Time.time;
            float turn = balance.turnSpeedDeg * dt;

            for (int i = active.Count - 1; i >= 0; i--)
            {
                var u = active[i];
                switch (u.State)
                {
                    case UnitState.Marching:
                        if (!u.Frozen) Move(u, dt, turn);
                        break;
                    case UnitState.AtCastle:
                        if (!u.Frozen) Attack(u, dt);
                        break;
                    case UnitState.Held:
                        if (u.LabelVisible && u.Label != null) u.Label.transform.rotation = labelRotation;
                        continue;
                    case UnitState.Flung:
                        if (u.LabelVisible && u.Label != null) u.Label.transform.rotation = labelRotation;
                        if (UpdateFlight(u, dt))
                        {
                            active.RemoveAt(i);
                            ReturnToPool(u);
                        }
                        continue;
                    case UnitState.Dying:
                        if (AnimateDeath(u, dt))
                        {
                            active.RemoveAt(i);
                            ReturnToPool(u);
                        }
                        continue;
                }
                AnimateBody(u, t, dt);
                if (u.LabelVisible && u.Label != null) u.Label.transform.rotation = labelRotation;
            }
        }

        void Move(Unit u, float dt, float turn)
        {
            var tr = u.transform;
            var pos = tr.position;
            var to = u.Target - pos;
            to.y = 0f;
            float dist = to.magnitude;
            float step = u.Speed * dt;
            if (dist <= step)
            {
                tr.position = u.Target;
                u.State = UnitState.AtCastle;
                var face = castle.Center - u.Target;
                face.y = 0f;
                if (face.sqrMagnitude > 0.0001f) tr.rotation = Quaternion.LookRotation(face);
                return;
            }
            var dir = to / dist;
            tr.position = pos + dir * step;
            tr.rotation = Quaternion.RotateTowards(tr.rotation, Quaternion.LookRotation(dir), turn);
        }

        void Attack(Unit u, float dt)
        {
            if (Celebrating) return;
            u.AttackTimer -= dt;
            if (u.AttackTimer > 0f) return;
            u.AttackTimer += balance.attackIntervalSec;
            if (!castle.Vulnerable) return;
            u.LungeTimer = 0.22f;
            castle.Damage(balance.attackDamage, u.UserId, u.DisplayName);
        }

        void AnimateBody(Unit u, float t, float dt)
        {
            var body = u.Body;
            if (body == null) return;
            Vector3 lp;
            if (u.State == UnitState.Marching)
            {
                lp = new Vector3(0f, Mathf.Abs(Mathf.Sin(t * 14f + u.BobPhase)) * 0.05f, 0f);
            }
            else if (Celebrating)
            {
                lp = new Vector3(0f, Mathf.Abs(Mathf.Sin(t * 9f + u.BobPhase)) * 0.25f, 0f);
            }
            else
            {
                lp = new Vector3(0f, Mathf.Abs(Mathf.Sin(t * 4f + u.BobPhase)) * 0.015f, 0f);
                if (u.LungeTimer > 0f)
                {
                    u.LungeTimer -= dt;
                    float k = Mathf.Clamp01(u.LungeTimer / 0.22f);
                    lp.z = Mathf.Sin(k * Mathf.PI) * 0.14f; // jab forward and back
                }
            }
            body.localPosition = lp;
        }

        /// <summary>Ballistic flight with bounces on the table. Returns true when the unit should be removed.</summary>
        bool UpdateFlight(Unit u, float dt)
        {
            var tr = u.transform;
            u.FlungTime += dt;
            var v = u.Velocity;
            v.y -= balance.flingGravity * dt;
            var prev = tr.position;
            var p = prev + v * dt;
            bool overTable = IsOverTable(p);
            if (overTable && p.y <= 0f && prev.y >= -0.05f)
            {
                p.y = 0f;
                if (v.y < 0f)
                {
                    v.y = -v.y * balance.flingBounce;
                    v.x *= balance.flingFriction;
                    v.z *= balance.flingFriction;
                    u.AngularVelocity *= balance.flingFriction;
                }
            }
            tr.position = p;
            u.Velocity = v;
            tr.rotation = Quaternion.Euler(u.AngularVelocity * dt) * tr.rotation;

            if (p.y < -6f || u.FlungTime > balance.flingMaxSec) return true;
            if (overTable && p.y <= 0.001f && v.sqrMagnitude < 0.3f)
            {
                // Came to rest on the table: lie there briefly, then vanish.
                u.ShowNameTag(false);
                StartDeath(u, 0.8f);
            }
            return false;
        }

        /// <summary>Topple over and sink. Returns true when finished.</summary>
        bool AnimateDeath(Unit u, float dt)
        {
            u.DeathTimer += dt;
            float fallStart = Mathf.Max(0f, u.DeathDuration - balance.deathDurationSec);
            float k = Mathf.Clamp01((u.DeathTimer - fallStart) / Mathf.Max(0.01f, balance.deathDurationSec));
            if (u.Body != null)
            {
                float fall = Mathf.Min(1f, k * 2.5f);
                u.Body.localRotation = Quaternion.Euler(-85f * fall, u.DeathSpin * 40f * fall, u.DeathSpin * 20f * fall);
                u.Body.localPosition = new Vector3(0f, -0.25f * Mathf.Max(0f, k - 0.5f) * 2f, 0f);
            }
            return u.DeathTimer >= u.DeathDuration;
        }
    }
}
