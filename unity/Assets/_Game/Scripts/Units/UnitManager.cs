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
    /// move/attack/animate loop (no Update per unit). Per-type stats come from UnitTypeDef.
    /// </summary>
    public class UnitManager : MonoBehaviour
    {
        [SerializeField] UnitBalance balance;
        [SerializeField] CastleController castle;
        [Tooltip("Projectiles for ranged attackers (archers, catapults).")]
        [SerializeField] ArrowSystem projectiles;
        [SerializeField] Transform unitRoot;
        [Header("Thanh máu (chỉ hiện khi bị thương)")]
        [SerializeField] Material barBack;
        [SerializeField] Material barGreen;
        [SerializeField] Material barYellow;
        [SerializeField] Material barRed;
        [Tooltip("Table top area (x, z, width, depth) at y = 0. Flung units bounce inside it, fall off outside.")]
        [SerializeField] Rect tableArea = new(-5f, -7f, 10f, 16f);

        readonly List<Unit> active = new();          // includes dying units
        readonly Dictionary<Unit, Stack<Unit>> pools = new(); // keyed by prefab
        readonly Dictionary<string, List<Unit>> byUser = new(); // alive units only
        Quaternion labelRotation = Quaternion.identity;
        Vector3 camPos;
        float labelRefDist = 10f;
        int aliveCount;
        int spawnSeq;
        float nextDeclutter;
        readonly List<Unit> labelOrder = new();
        readonly List<Rect> placedLabels = new();
        static readonly Color PrisonerColor = new(0.45f, 1f, 0.45f);

        public int ActiveCount => aliveCount;
        public UnitBalance Balance => balance;
        public bool HasRoom => aliveCount < balance.maxUnitsAlive;
        /// <summary>Units at the castle jump for joy instead of attacking (chat won).</summary>
        public bool Celebrating { get; set; }

        // Wave modifiers chosen by chat vote (1 = normal).
        /// <summary>Attackers' march speed multiplier.</summary>
        public float SpeedMultiplier { get; set; } = 1f;
        /// <summary>Attackers' damage to the castle multiplier.</summary>
        public float CastleDamageMultiplier { get; set; } = 1f;
        /// <summary>Damage attackers take from arrows (towers, prisoners) multiplier.</summary>
        public float ArrowDamageTakenMultiplier { get; set; } = 1f;

        public void ResetModifiers() => SpeedMultiplier = CastleDamageMultiplier = ArrowDamageTakenMultiplier = 1f;

        public event Action<Unit> UnitSpawned;
        /// <summary>Raised when a unit dies (before its death animation).</summary>
        public event Action<Unit> UnitKilled;
        /// <summary>Raised when a unit reaches its attack position at the castle.</summary>
        public event Action<Unit> UnitArrived;
        /// <summary>Raised when the hand puts a captured unit on a watchtower (it changes sides).</summary>
        public event Action<Unit> UnitCaptured;

        void Awake()
        {
            if (unitRoot == null) unitRoot = transform;
        }

        public int CountFor(string userId) =>
            byUser.TryGetValue(userId, out var list) ? list.Count : 0;

        /// <summary>Distinct owners with soldiers alive: real viewers and free-army squads.</summary>
        public void CountOwners(out int viewers, out int botSquads)
        {
            viewers = botSquads = 0;
            foreach (var kv in byUser)
                if (Unit.IsBotId(kv.Key)) botSquads++;
                else viewers++;
        }

        /// <summary>The free-army squad with the most soldiers standing on the table (not flying, held or
        /// targeted by the hand), so a viewer never takes over a soldier that is about to die. Null if none.</summary>
        public string FindAdoptableBotSquad()
        {
            string best = null;
            int bestCount = 0;
            foreach (var kv in byUser)
            {
                if (!Unit.IsBotId(kv.Key)) continue;
                int n = 0;
                foreach (var u in kv.Value)
                    if (!u.Frozen && (u.State == UnitState.Marching || u.State == UnitState.AtCastle || u.State == UnitState.Climbing)) n++;
                if (n > bestCount) { bestCount = n; best = kv.Key; }
            }
            return best;
        }

        readonly List<Unit> moving = new();

        /// <summary>Move every non-prisoner soldier of one owner to another (free army → viewer).
        /// Raises UnitSpawned for each so stats and levels count them as the viewer's. Returns how many.</summary>
        public int Reassign(string fromUserId, string toUserId, string toName)
        {
            if (!byUser.TryGetValue(fromUserId, out var from) || string.IsNullOrEmpty(toUserId)) return 0;
            moving.Clear();
            foreach (var u in from)
                if (!u.Frozen && (u.State == UnitState.Marching || u.State == UnitState.AtCastle || u.State == UnitState.Climbing))
                    moving.Add(u);
            foreach (var u in moving) ReleaseFromUser(u);
            if (!byUser.TryGetValue(toUserId, out var to)) byUser[toUserId] = to = new List<Unit>();
            foreach (var u in moving)
            {
                u.Reassign(toUserId, toName);
                to.Add(u);
                u.SetLeader(!balance.labelLeaderOnly || to.Count == 1);
                if (u.IsLeader) u.ShowNameTag(true); // the swap should be seen
                UnitSpawned?.Invoke(u);
            }
            int n = moving.Count;
            moving.Clear();
            return n;
        }

        // ------------------------------------------------------------------ spawn / kill

        /// <summary>Spawn a unit at a table-top position. With climbOutward set, it first climbs
        /// up the table edge from underneath (outward = horizontal direction off the table).</summary>
        public Unit Spawn(string userId, string displayName, UnitTypeDef type, Vector3 position, Vector3? climbOutward = null)
        {
            if (!HasRoom || type == null || type.prefabs == null || type.prefabs.Length == 0) return null;
            var prefab = type.prefabs[StableHash(userId) % type.prefabs.Length];
            var unit = pools.TryGetValue(prefab, out var pool) && pool.Count > 0 ? pool.Pop() : CreateUnit(prefab);
            unit.gameObject.SetActive(true);

            float speed = type.moveSpeed * (1f + Random.Range(-balance.moveSpeedJitter, balance.moveSpeedJitter));
            unit.Init(userId, displayName, type, position, PickCastleSlot(position, type), speed);
            unit.SpawnSeq = ++spawnSeq;

            if (!byUser.TryGetValue(userId, out var list))
                byUser[userId] = list = new List<Unit>();
            list.Add(unit);
            unit.SetLeader(!balance.labelLeaderOnly || list.Count == 1);
            if (unit.Label != null) unit.Label.transform.rotation = labelRotation;

            if (climbOutward.HasValue) BeginClimb(unit, position, climbOutward.Value);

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
            if (unit.Hp > 0)
            {
                ShowHealth(unit);
                return false;
            }
            Kill(unit);
            return true;
        }

        public void Kill(Unit unit, float extraDelay = 0f)
        {
            if (unit == null || !unit.IsAlive) return;
            if (unit.State == UnitState.Knocked)
            {
                // Killed mid-air: keep flying as a body instead of freezing in the air.
                MarkDead(unit);
                unit.State = UnitState.Flung;
                return;
            }
            if (unit.State == UnitState.Away)
            {
                MarkDead(unit);
                unit.State = UnitState.Dying;
                unit.DeathDuration = 0f; // already hidden off the table: just recycle
                return;
            }
            MarkDead(unit);
            StartDeath(unit, extraDelay);
        }

        /// <summary>Hand pinches a unit (it stays alive; HandController moves it).</summary>
        public bool Hold(Unit unit)
        {
            // Frozen is fine here: the hand froze it while reaching for it.
            if (unit == null || !unit.IsOnTable || unit.IsHeavy) return false;
            unit.State = UnitState.Held;
            unit.Frozen = false;
            if (unit.Bar != null) unit.Bar.Hide();
            unit.PlayAnim(Unit.AnimFall, 0.08f);
            unit.ShowNameTag(true);
            return true;
        }

        /// <summary>
        /// A held unit is set down on a watchtower: it changes sides, heals up and defends
        /// the castle (towers shoot through PrisonerTowers). Keeps the viewer's name, in green.
        /// </summary>
        public bool MakePrisoner(Unit unit, int slot, Vector3 position, Quaternion rotation)
        {
            if (unit == null || unit.State != UnitState.Held) return false;
            unit.State = UnitState.Prisoner;
            unit.PrisonSlot = slot;
            unit.Frozen = false;
            unit.Hp = unit.MaxHp;
            unit.FireTimer = Random.Range(0.3f, 0.8f);
            unit.LungeTimer = 0f;
            unit.transform.SetPositionAndRotation(position, rotation);
            if (unit.Body != null) { unit.Body.localPosition = Vector3.zero; unit.Body.localRotation = Quaternion.identity; }
            if (unit.Bar != null) unit.Bar.Hide();
            unit.SetLabelColor(PrisonerColor);
            unit.ShowNameTag(true);
            unit.PlayAnim(Unit.AnimCheer, 0.1f);
            unit.StunTimer = 1.2f; // cheer a moment before taking up the bow
            UnitCaptured?.Invoke(unit);
            return true;
        }

        /// <summary>A prisoner jumps off its tower (castle fell): back to the attackers' side.</summary>
        public void FreePrisoner(Unit unit, Vector3 velocity)
        {
            if (unit == null || unit.State != UnitState.Prisoner) return;
            unit.PrisonSlot = -1;
            unit.SetLabelColor(Color.white);
            unit.State = UnitState.Held; // so Impact treats it as a normal live unit
            Impact(unit, 0, velocity, Random.insideUnitSphere * 300f, showName: true);
        }

        /// <summary>
        /// A hit from the giant hand: apply damage, then either the body flies off (killed)
        /// or the unit is knocked away alive and comes back with its remaining HP.
        /// Heavy siege engines only get shoved a little and never leave the table.
        /// </summary>
        public void Impact(Unit unit, int damage, Vector3 velocity, Vector3 spinDeg, bool showName = false)
        {
            if (unit == null || !unit.IsAlive) return;
            if (damage > 0 && unit.Hp - damage <= 0)
            {
                unit.Hp = 0;
                Fling(unit, velocity, spinDeg, showName);
                return;
            }
            unit.Hp -= Mathf.Max(0, damage);
            if (unit.IsHeavy)
            {
                velocity *= balance.heavyKnockScale;
                spinDeg = Vector3.zero;
            }
            unit.State = UnitState.Knocked;
            unit.Frozen = false;
            unit.Velocity = velocity;
            unit.AngularVelocity = spinDeg;
            unit.FlungTime = 0f;
            if (unit.Bar != null) unit.Bar.Hide();
            unit.PlayAnim(Unit.AnimFall, 0.05f);
            if (showName) unit.ShowNameTag(true);
        }

        /// <summary>Launch a unit (alive or held) into a ballistic flight.</summary>
        public void Fling(Unit unit, Vector3 velocity, Vector3 angularVelocityDeg, bool showName = false)
        {
            if (unit == null || !unit.IsAlive) return;
            MarkDead(unit);
            unit.State = UnitState.Flung;
            unit.PlayAnim(Unit.AnimFall, 0.05f);
            unit.Frozen = false;
            unit.Velocity = velocity;
            unit.AngularVelocity = angularVelocityDeg;
            unit.FlungTime = 0f;
            if (showName) unit.ShowNameTag(true);
        }

        void ShowHealth(Unit u)
        {
            if (barGreen == null) return;
            if (u.Bar == null)
            {
                bool siege = u.Type != null && u.Type.isSiege;
                // Just under the name label; siege engines get a longer, thicker bar.
                float y = u.Label != null ? u.Label.transform.localPosition.y - (siege ? 0.38f : 0.28f) : 0.9f;
                u.Bar = HealthBar.Create(u.transform, y, siege ? 1.2f : 0.56f, siege ? 0.09f : 0.06f,
                    barBack, barGreen, barYellow, barRed);
            }
            u.Bar.Set((float)u.Hp / u.MaxHp);
            u.Bar.transform.rotation = labelRotation;
        }

        void MarkDead(Unit unit)
        {
            if (unit.Bar != null) unit.Bar.Hide();
            aliveCount--;
            ReleaseFromUser(unit);
            UnitKilled?.Invoke(unit);
        }

        void StartDeath(Unit unit, float extraDelay)
        {
            unit.PlayAnim(Unit.AnimDie, 0.08f);
            unit.State = UnitState.Dying;
            unit.DeathDuration = balance.deathDurationSec + extraDelay;
            unit.DeathTimer = 0f;
            unit.DeathSpin = Random.Range(-1f, 1f);
        }

        /// <summary>Kill every unit with a staggered fall (streamer won).</summary>
        public void KillAll(float stagger = 1.5f)
        {
            for (int i = active.Count - 1; i >= 0; i--)
            {
                var u = active[i];
                if (u.IsPrisoner) { u.PlayAnim(Unit.AnimCheer, 0.1f); u.StunTimer = 999f; continue; } // on the winning side
                Kill(u, Random.Range(0f, stagger));
            }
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
            if (!pools.TryGetValue(unit.SourcePrefab, out var pool)) pools[unit.SourcePrefab] = pool = new Stack<Unit>();
            pool.Push(unit);
        }

        static int StableHash(string s)
        {
            unchecked
            {
                int h = 23;
                foreach (char c in s) h = h * 31 + c; // stable across runs (string.GetHashCode isn't)
                return h & 0x7fffffff;
            }
        }

        /// <summary>
        /// Fill the pools ahead of time, a few per frame, so the first big gift reuses hidden
        /// units instead of instantiating dozens in one frame (a visible hitch on stream).
        /// </summary>
        public System.Collections.IEnumerator Prewarm(IEnumerable<UnitTypeDef> types)
        {
            var infantry = new List<Unit>();
            var siege = new List<Unit>();
            foreach (var t in types)
            {
                if (t == null || t.prefabs == null) continue;
                foreach (var p in t.prefabs)
                {
                    if (p == null) continue;
                    var list = t.isSiege ? siege : infantry;
                    if (!infantry.Contains(p) && !siege.Contains(p)) list.Add(p);
                }
            }
            var plan = new List<(Unit prefab, int count)>();
            if (infantry.Count > 0 && balance.prewarmInfantry > 0)
                foreach (var p in infantry) plan.Add((p, Mathf.CeilToInt((float)balance.prewarmInfantry / infantry.Count)));
            foreach (var p in siege) plan.Add((p, balance.prewarmSiegePerPrefab));

            int perFrame = Mathf.Max(1, balance.prewarmPerFrame), made = 0;
            foreach (var (prefab, count) in plan)
            {
                if (!pools.TryGetValue(prefab, out var pool)) pools[prefab] = pool = new Stack<Unit>();
                while (pool.Count < count)
                {
                    var u = CreateUnit(prefab);
                    u.gameObject.SetActive(false);
                    pool.Push(u);
                    if (++made % perFrame == 0) yield return null;
                }
            }
            Debug.Log($"[TinySiege] Tạo sẵn {made} lính trong pool");
        }

        Unit CreateUnit(Unit prefab)
        {
            var unit = Instantiate(prefab, unitRoot);
            unit.SourcePrefab = prefab;
            var fp = FontProvider.Instance;
            unit.ConfigureLabel(fp != null ? fp.Font : null, fp != null ? fp.LabelMaterial : null,
                balance.labelHeight, balance.labelFontSize);
            return unit;
        }

        // ------------------------------------------------------------------ queries

        /// <summary>Best tower target in range: siege engines first, then units hitting the castle, then nearest.</summary>
        public Unit FindTarget(Vector3 from, float range)
        {
            Unit best = null;
            float bestScore = range * range;
            for (int i = 0; i < active.Count; i++)
            {
                var u = active[i];
                if (!u.IsTargetable) continue;
                var d = u.transform.position - from;
                d.y = 0f;
                float score = d.sqrMagnitude;
                if (score > range * range) continue;
                if (u.Type != null && u.Type.isSiege) score *= 0.3f;
                else if (u.State == UnitState.AtCastle) score *= 0.5f;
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
                if (!u.IsTargetable || (filter != null && !filter(u))) continue;
                if (Random.Range(0, ++seen) == 0) chosen = u; // reservoir sampling
            }
            return chosen;
        }

        /// <summary>A targetable unit belonging to a viewer (siege engines first if asked), or null.</summary>
        public Unit FindUserUnit(string userId, bool preferSiege = false, bool infantryOnly = false)
        {
            if (string.IsNullOrEmpty(userId) || !byUser.TryGetValue(userId, out var list)) return null;
            Unit any = null;
            foreach (var u in list)
            {
                if (!u.IsTargetable) continue;
                bool siege = u.Type != null && u.Type.isSiege;
                if (infantryOnly && u.IsHeavy) continue;
                if (preferSiege && siege) return u;
                any ??= u;
            }
            return any;
        }

        /// <summary>The toughest siege engine on the table (by max HP), or null.</summary>
        public Unit BiggestSiege()
        {
            Unit best = null;
            foreach (var u in active)
                if (u.IsTargetable && u.Type != null && u.Type.isSiege && (best == null || u.MaxHp > best.MaxHp))
                    best = u;
            return best;
        }

        /// <summary>Units attacking the castle and the densest spot among them (for crowd slams).</summary>
        public int CrowdAtCastle(out Vector3 center)
        {
            center = Vector3.zero;
            int n = 0;
            Unit densest = null;
            int bestNeighbours = -1;
            foreach (var u in active)
            {
                if (u.State != UnitState.AtCastle || !u.IsTargetable) continue;
                n++;
                if (n > 60) continue; // enough samples
                int neighbours = 0;
                var p = u.transform.position;
                foreach (var v in active)
                    if (v.State == UnitState.AtCastle && (v.transform.position - p).sqrMagnitude < 2.5f) neighbours++;
                if (neighbours > bestNeighbours) { bestNeighbours = neighbours; densest = u; }
            }
            if (densest != null) center = densest.transform.position;
            return n;
        }

        /// <summary>Living units within a horizontal radius of a point.</summary>
        public void UnitsInRadius(Vector3 point, float radius, List<Unit> result)
        {
            result.Clear();
            float r2 = radius * radius;
            for (int i = 0; i < active.Count; i++)
            {
                var u = active[i];
                if (!u.IsOnTable) continue;
                var d = u.transform.position - point;
                d.y = 0f;
                if (d.sqrMagnitude <= r2) result.Add(u);
            }
        }

        public bool IsOverTable(Vector3 p) => tableArea.Contains(new Vector2(p.x, p.z));

        /// <summary>
        /// Where a unit stops to attack. Melee: a ring hugging the castle, spread wide so attackers
        /// wrap around the flanks. Ranged: a ring at castle edge + range, on the side they came from.
        /// </summary>
        Vector3 PickCastleSlot(Vector3 from, UnitTypeDef type)
        {
            var c = castle.Center;
            var dir = from - c;
            dir.y = 0f;
            float baseAngle = Mathf.Atan2(dir.z, dir.x);
            bool ranged = type != null && type.IsRanged;
            float spread = ranged ? 0.9f : 2.1f;
            float angle = baseAngle + Random.Range(-spread, spread);
            float r = ranged
                ? balance.castleEdgeRadius + type.attackRange + Random.Range(-0.3f, 0.3f)
                : balance.stopRadius + Random.Range(0f, balance.stopRadiusJitter);
            var p = new Vector3(c.x + Mathf.Cos(angle) * r, from.y, c.z + Mathf.Sin(angle) * r);
            // Keep slots on the table.
            p.x = Mathf.Clamp(p.x, tableArea.xMin + 0.4f, tableArea.xMax - 0.4f);
            p.z = Mathf.Clamp(p.z, tableArea.yMin + 0.4f, tableArea.yMax - 0.4f);
            return p;
        }

        // ------------------------------------------------------------------ main loop

        void LateUpdate()
        {
            // Labels face the camera like billboards; the camera is fixed, so one rotation fits all.
            var cam = Camera.main;
            if (cam != null)
            {
                labelRotation = cam.transform.rotation;
                camPos = cam.transform.position;
                labelRefDist = Mathf.Max(0.1f, Vector3.Distance(camPos, castle.Center));
            }

            float dt = Time.deltaTime;
            float t = Time.time;
            float turn = balance.turnSpeedDeg * dt;

            for (int i = active.Count - 1; i >= 0; i--)
            {
                var u = active[i];
                switch (u.State)
                {
                    case UnitState.Climbing:
                        Climb(u, dt);
                        break;
                    case UnitState.Marching:
                        if (!u.Frozen) Move(u, dt, turn);
                        break;
                    case UnitState.AtCastle:
                        if (!u.Frozen) Attack(u, dt);
                        break;
                    case UnitState.Held:
                        if (u.LabelVisible && u.Label != null) OrientLabel(u);
                        continue;
                    case UnitState.Knocked:
                        if (u.LabelVisible && u.Label != null) OrientLabel(u);
                        UpdateKnocked(u, dt);
                        continue;
                    case UnitState.Stunned:
                        u.StunTimer -= dt;
                        if (u.StunTimer <= 0f) Recover(u);
                        break;
                    case UnitState.Prisoner:
                        UpdatePrisoner(u, dt);
                        if (u.Label != null) OrientLabel(u);
                        continue;
                    case UnitState.Away:
                        u.AwayTimer -= dt;
                        if (u.AwayTimer <= 0f) ReturnToTable(u);
                        continue;
                    case UnitState.Flung:
                        if (u.LabelVisible && u.Label != null) OrientLabel(u);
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
                UpdateAnimState(u);
                AnimateBody(u, t, dt);
                if (u.LabelVisible && u.Label != null) OrientLabel(u);
                if (u.Bar != null && u.Bar.Visible) u.Bar.transform.rotation = labelRotation;
            }

            if (cam != null && t >= nextDeclutter)
            {
                nextDeclutter = t + balance.labelDeclutterSec;
                DeclutterLabels(cam);
            }
        }

        /// <summary>
        /// Face the camera and partly undo perspective: names near the camera don't balloon,
        /// names at the far end stay readable (same size as at the castle when compensation is 1).
        /// </summary>
        void OrientLabel(Unit u)
        {
            var lt = u.Label.transform;
            lt.rotation = labelRotation;
            float d = Vector3.Distance(camPos, lt.position) / labelRefDist;
            var range = balance.labelScaleRange;
            u.SetLabelScale(Mathf.Clamp(Mathf.Pow(Mathf.Max(0.01f, d), balance.labelDistanceCompensation), range.x, range.y));
        }

        void UpdatePrisoner(Unit u, float dt)
        {
            if (u.StunTimer > 0f) { u.StunTimer -= dt; return; } // cheering
            if (u.LungeTimer > 0f)
            {
                u.LungeTimer -= dt;
                u.PlayAnim(Unit.AnimAttack, 0.05f);
            }
            else
            {
                u.PlayAnim(Unit.AnimIdle);
            }
        }

        // ------------------------------------------------------------------ name tags

        /// <summary>Label importance: hand's current victim > prisoners > siege engines > leaders.</summary>
        static int LabelRank(Unit u)
        {
            if (u.State == UnitState.Held || u.State == UnitState.Knocked || u.State == UnitState.Flung) return 0;
            if (u.IsPrisoner) return 1;
            if (u.Type != null && u.Type.isSiege) return 2;
            return 3;
        }

        /// <summary>
        /// Name tags must not pile up on each other in a crowd: project every visible tag to
        /// the screen and, from most to least important (older units first, so tags don't
        /// flicker), hide the ones that would overlap a tag already placed.
        /// </summary>
        void DeclutterLabels(Camera cam)
        {
            labelOrder.Clear();
            foreach (var u in active)
                if (u.Label != null && u.LabelVisible && !u.Hidden && u.Label.gameObject.activeSelf) labelOrder.Add(u);
            labelOrder.Sort((a, b) =>
            {
                int r = LabelRank(a).CompareTo(LabelRank(b));
                return r != 0 ? r : a.SpawnSeq.CompareTo(b.SpawnSeq);
            });

            placedLabels.Clear();
            float pad = balance.labelPaddingPx * Screen.height / 1920f;
            foreach (var u in labelOrder)
            {
                var b = u.Label.bounds; // text bounds in the label's local space (the label faces the camera)
                if (b.size.sqrMagnitude < 1e-6f) { u.SetLabelCulled(false); continue; }
                var lt = u.Label.transform;
                var p0 = cam.WorldToScreenPoint(lt.TransformPoint(b.min));
                var p1 = cam.WorldToScreenPoint(lt.TransformPoint(b.max));
                if (p0.z < 0f || p1.z < 0f) { u.SetLabelCulled(false); continue; }
                var rect = Rect.MinMaxRect(Mathf.Min(p0.x, p1.x) - pad, Mathf.Min(p0.y, p1.y) - pad,
                    Mathf.Max(p0.x, p1.x) + pad, Mathf.Max(p0.y, p1.y) + pad);
                bool overlaps = false;
                if (LabelRank(u) > 0) // the hand's victim always shows
                    foreach (var r in placedLabels)
                        if (r.Overlaps(rect)) { overlaps = true; break; }
                u.SetLabelCulled(overlaps);
                if (!overlaps) placedLabels.Add(rect);
            }
        }

        void Move(Unit u, float dt, float turn)
        {
            var tr = u.transform;
            var pos = tr.position;
            var to = u.Target - pos;
            to.y = 0f;
            float dist = to.magnitude;
            float step = u.Speed * SpeedMultiplier * dt;
            if (dist <= step)
            {
                tr.position = u.Target;
                u.State = UnitState.AtCastle;
                UnitArrived?.Invoke(u);
                var face = castle.Center - u.Target;
                face.y = 0f;
                if (face.sqrMagnitude > 0.0001f) tr.rotation = Quaternion.LookRotation(face);
                return;
            }
            var dir = to / dist;
            tr.position = pos + dir * step;
            tr.rotation = Quaternion.RotateTowards(tr.rotation, Quaternion.LookRotation(dir), turn);
        }

        void Climb(Unit u, float dt)
        {
            u.ClimbTime += dt;
            var tr = u.transform;
            var wall = u.ClimbTop + u.ClimbOutward * 0.12f;
            if (u.ClimbTime < balance.climbSec)
            {
                // Hand over hand up the edge.
                float k = u.ClimbTime / balance.climbSec;
                tr.position = wall + Vector3.down * (balance.climbDepth * (1f - k));
                return;
            }
            float h = (u.ClimbTime - balance.climbSec) / balance.climbHopSec;
            if (h < 1f)
            {
                // Hop over the lip onto the table.
                var landing = u.ClimbTop - u.ClimbOutward * 0.35f;
                tr.position = Vector3.Lerp(wall, landing, h) + Vector3.up * (Mathf.Sin(h * Mathf.PI) * 0.25f);
                return;
            }
            tr.position = u.ClimbTop - u.ClimbOutward * 0.35f;
            u.Target = PickCastleSlot(tr.position, u.Type);
            u.State = UnitState.Marching;
        }

        void BeginClimb(Unit u, Vector3 edgeTop, Vector3 outward)
        {
            outward.y = 0f;
            outward.Normalize();
            u.State = UnitState.Climbing;
            u.ClimbTop = edgeTop;
            u.ClimbOutward = outward;
            u.ClimbTime = 0f;
            u.transform.SetPositionAndRotation(
                edgeTop + outward * 0.12f + Vector3.down * balance.climbDepth,
                Quaternion.LookRotation(-outward));
        }

        /// <summary>Alive unit flying after a flick/toss/slam.</summary>
        void UpdateKnocked(Unit u, float dt)
        {
            var tr = u.transform;
            u.FlungTime += dt;
            var v = u.Velocity;
            v.y -= balance.flingGravity * dt;
            var prev = tr.position;
            var p = prev + v * dt;
            if (u.IsHeavy)
            {
                // Siege engines are shoved, not thrown off: stay on the table.
                p.x = Mathf.Clamp(p.x, tableArea.xMin + 0.6f, tableArea.xMax - 0.6f);
                p.z = Mathf.Clamp(p.z, tableArea.yMin + 0.6f, tableArea.yMax - 0.6f);
            }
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

            if (!overTable && p.y < -1.5f)
            {
                // Fell off the table: vanish for a while, then climb back near where it fell.
                u.ExitPoint = p;
                u.AwayTimer = balance.returnDelaySec;
                u.State = UnitState.Away;
                u.SetHidden(true);
                return;
            }
            if (overTable && p.y <= 0.001f && v.sqrMagnitude < 0.3f)
            {
                // Landed: stand upright (keep heading) and lie dazed for a moment.
                var fwd = tr.forward;
                fwd.y = 0f;
                tr.rotation = Quaternion.LookRotation(fwd.sqrMagnitude > 0.001f ? fwd : Vector3.forward);
                u.State = UnitState.Stunned;
                u.StunTimer = balance.stunSec;
                u.PlayAnim(Unit.AnimDie, 0.1f);
            }
            else if (u.FlungTime > balance.flingMaxSec)
            {
                Recover(u);
            }
        }

        /// <summary>Back on its feet: head for the castle again.</summary>
        void Recover(Unit u)
        {
            if (!u.IsLeader) u.ShowNameTag(false);
            var p = u.transform.position;
            p.y = 0f;
            u.transform.position = p;
            u.Target = PickCastleSlot(p, u.Type);
            u.State = UnitState.Marching;
            if (u.Hp < u.MaxHp) ShowHealth(u);
        }

        /// <summary>Climb back up the table edge nearest to where the unit fell off.</summary>
        void ReturnToTable(Unit u)
        {
            var e = u.ExitPoint;
            float x = Mathf.Clamp(e.x, tableArea.xMin + 0.3f, tableArea.xMax - 0.3f);
            float z = Mathf.Clamp(e.z, tableArea.yMin + 0.3f, tableArea.yMax - 0.3f);
            // Snap to the closest edge.
            float dl = x - tableArea.xMin, dr = tableArea.xMax - x, db = z - tableArea.yMin, df = tableArea.yMax - z;
            float m = Mathf.Min(Mathf.Min(dl, dr), Mathf.Min(db, df));
            Vector3 top, outward;
            if (m == dl) { top = new Vector3(tableArea.xMin, 0f, z); outward = Vector3.left; }
            else if (m == dr) { top = new Vector3(tableArea.xMax, 0f, z); outward = Vector3.right; }
            else if (m == db) { top = new Vector3(x, 0f, tableArea.yMin); outward = Vector3.back; }
            else { top = new Vector3(x, 0f, tableArea.yMax); outward = Vector3.forward; }

            u.SetHidden(false);
            if (!u.IsLeader) u.ShowNameTag(false);
            if (u.Body != null) { u.Body.localPosition = Vector3.zero; u.Body.localRotation = Quaternion.identity; }
            BeginClimb(u, top, outward);
            u.PlayAnim(Unit.AnimWalk, 0.05f);
        }

        void Attack(Unit u, float dt)
        {
            if (Celebrating) return;
            u.AttackTimer -= dt;
            if (u.AttackTimer > 0f) return;
            var type = u.Type;
            u.AttackTimer += type != null ? type.attackIntervalSec : 1.5f;
            if (!castle.Vulnerable) return;
            u.LungeTimer = 0.3f;
            int damage = type != null ? type.damage : 1;
            if (!Mathf.Approximately(CastleDamageMultiplier, 1f)) damage = Mathf.Max(1, Mathf.RoundToInt(damage * CastleDamageMultiplier));

            if (type != null && type.IsRanged && projectiles != null)
            {
                var from = u.transform.position + Vector3.up * (type.isSiege ? 0.9f : 0.45f);
                var aim = castle.Center + Vector3.up * Random.Range(0.4f, 1.4f)
                          + new Vector3(Random.Range(-0.6f, 0.6f), 0f, Random.Range(-0.6f, 0.6f));
                projectiles.FireAtCastle(from, aim, damage, u.UserId, u.DisplayName, type.projectile,
                    type.projectileSpeed, type.projectileArc);
            }
            else
            {
                castle.Damage(damage, u.UserId, u.DisplayName);
            }
        }

        void UpdateAnimState(Unit u)
        {
            if (!u.HasAnimator) return;
            int state;
            if (u.State == UnitState.Stunned) return;                // keeps the knocked-down pose
            if (u.State == UnitState.Climbing) state = Unit.AnimWalk; // legs pedal while climbing
            else if (u.Frozen) state = Unit.AnimIdle;
            else if (u.State == UnitState.Marching) state = Unit.AnimWalk;
            else if (Celebrating) state = Unit.AnimCheer;
            else state = castle.Vulnerable ? Unit.AnimAttack : Unit.AnimIdle;
            u.PlayAnim(state);
        }

        /// <summary>Procedural motion for models without an animator (siege engines).</summary>
        void AnimateBody(Unit u, float t, float dt)
        {
            var body = u.Body;
            if (body == null || u.HasAnimator) return; // animated characters move themselves
            bool wheeled = u.Type != null && u.Type.wheeled;
            var lp = Vector3.zero;
            var rot = Quaternion.identity;

            if (u.State == UnitState.Marching || u.State == UnitState.Climbing)
            {
                lp.y = wheeled
                    ? Mathf.Abs(Mathf.Sin(t * 22f + u.BobPhase)) * 0.012f // rumble over the wood grain
                    : Mathf.Abs(Mathf.Sin(t * 14f + u.BobPhase)) * 0.05f;
            }
            else if (u.State == UnitState.Stunned)
            {
                // Dazed: rattle in place.
                lp.x = Mathf.Sin(t * 40f + u.BobPhase) * 0.02f;
                rot = Quaternion.Euler(0f, 0f, Mathf.Sin(t * 25f) * 4f);
            }
            else if (Celebrating)
            {
                lp.y = Mathf.Abs(Mathf.Sin(t * 9f + u.BobPhase)) * (wheeled ? 0.08f : 0.25f);
            }
            if (u.LungeTimer > 0f)
            {
                u.LungeTimer -= dt;
                float k = Mathf.Sin(Mathf.Clamp01(u.LungeTimer / 0.3f) * Mathf.PI);
                if (u.Type != null && u.Type.attackMotion == AttackMotion.Recoil)
                {
                    rot = Quaternion.Euler(-12f * k, 0f, 0f); // kick back as the arm throws
                    lp.z -= 0.08f * k;
                }
                else
                {
                    lp.z += (wheeled ? 0.3f : 0.14f) * k; // jab / ram forward
                }
            }
            body.localPosition = lp;
            body.localRotation = rot;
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
            if (u.Body != null && u.HasAnimator)
            {
                // The die clip does the fall; just sink into the table at the end.
                u.Body.localPosition = new Vector3(0f, -0.3f * Mathf.Max(0f, k - 0.6f) * 2.5f, 0f);
            }
            else if (u.Body != null)
            {
                bool wheeled = u.Type != null && u.Type.wheeled;
                float fall = Mathf.Min(1f, k * 2.5f);
                // Engines collapse sideways and sink; characters topple over.
                u.Body.localRotation = wheeled
                    ? Quaternion.Euler(8f * fall, 0f, 25f * u.DeathSpin * fall)
                    : Quaternion.Euler(-85f * fall, u.DeathSpin * 40f * fall, u.DeathSpin * 20f * fall);
                u.Body.localPosition = new Vector3(0f, -0.4f * Mathf.Max(0f, k - 0.5f) * 2f, 0f);
            }
            return u.DeathTimer >= u.DeathDuration;
        }
    }
}
