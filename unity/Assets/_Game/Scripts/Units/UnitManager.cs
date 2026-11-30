using System.Collections.Generic;
using TinySiege.Castle;
using TinySiege.UI;
using UnityEngine;

namespace TinySiege.Units
{
    /// <summary>
    /// Owns every unit: pooling, per-viewer bookkeeping, and the single movement
    /// loop (no Update per unit).
    /// </summary>
    public class UnitManager : MonoBehaviour
    {
        [SerializeField] UnitBalance balance;
        [SerializeField] Unit unitPrefab;
        [SerializeField] CastleController castle;
        [SerializeField] Transform unitRoot;

        readonly List<Unit> active = new();
        readonly Stack<Unit> pool = new();
        readonly Dictionary<string, List<Unit>> byUser = new();
        Quaternion labelRotation = Quaternion.identity;

        public int ActiveCount => active.Count;
        public UnitBalance Balance => balance;
        public bool HasRoom => active.Count < balance.maxUnitsAlive;

        void Awake()
        {
            if (unitRoot == null) unitRoot = transform;
        }

        public int CountFor(string userId) =>
            byUser.TryGetValue(userId, out var list) ? list.Count : 0;

        public Unit Spawn(string userId, string displayName, Vector3 position)
        {
            if (!HasRoom) return null;
            var unit = pool.Count > 0 ? pool.Pop() : CreateUnit();
            unit.gameObject.SetActive(true);

            float speed = balance.moveSpeed * (1f + Random.Range(-balance.moveSpeedJitter, balance.moveSpeedJitter));
            unit.Init(userId, displayName, position, PickCastleSlot(position), speed);

            if (!byUser.TryGetValue(userId, out var list))
                byUser[userId] = list = new List<Unit>();
            list.Add(unit);
            unit.SetLeader(!balance.labelLeaderOnly || list.Count == 1);
            if (unit.Label != null) unit.Label.transform.rotation = labelRotation;

            active.Add(unit);
            return unit;
        }

        public void Despawn(Unit unit)
        {
            if (!active.Remove(unit)) return;
            if (byUser.TryGetValue(unit.UserId, out var list))
            {
                list.Remove(unit);
                if (list.Count == 0) byUser.Remove(unit.UserId);
                else if (unit.IsLeader && balance.labelLeaderOnly) list[0].SetLeader(true);
            }
            unit.SetLeader(false);
            unit.gameObject.SetActive(false);
            pool.Push(unit);
        }

        public void DespawnAll()
        {
            for (int i = active.Count - 1; i >= 0; i--) Despawn(active[i]);
        }

        Unit CreateUnit()
        {
            var unit = Instantiate(unitPrefab, unitRoot);
            var fp = FontProvider.Instance;
            unit.ConfigureLabel(fp != null ? fp.Font : null, fp != null ? fp.LabelMaterial : null,
                balance.labelHeight, balance.labelFontSize);
            return unit;
        }

        /// <summary>Random point on a ring around the castle, on the side facing the unit.</summary>
        Vector3 PickCastleSlot(Vector3 from)
        {
            var c = castle.Center;
            var dir = from - c;
            dir.y = 0f;
            float baseAngle = Mathf.Atan2(dir.z, dir.x);
            float angle = baseAngle + Random.Range(-0.9f, 0.9f);
            float r = balance.stopRadius + Random.Range(0f, balance.stopRadiusJitter);
            return new Vector3(c.x + Mathf.Cos(angle) * r, from.y, c.z + Mathf.Sin(angle) * r);
        }

        void LateUpdate()
        {
            // Labels face the camera like billboards; the camera is fixed, so one rotation fits all.
            var cam = Camera.main;
            if (cam != null) labelRotation = cam.transform.rotation;

            float dt = Time.deltaTime;
            float t = Time.time;
            float turn = balance.turnSpeedDeg * dt;
            for (int i = 0; i < active.Count; i++)
            {
                var u = active[i];
                var tr = u.transform;
                if (u.State == UnitState.Marching)
                {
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
                    }
                    else
                    {
                        var dir = to / dist;
                        tr.position = pos + dir * step;
                        tr.rotation = Quaternion.RotateTowards(tr.rotation, Quaternion.LookRotation(dir), turn);
                    }
                }

                // Cheap walk/idle bob instead of animation for now.
                if (u.Body != null)
                {
                    float freq = u.State == UnitState.Marching ? 14f : 4f;
                    float amp = u.State == UnitState.Marching ? 0.05f : 0.015f;
                    var lp = u.Body.localPosition;
                    lp.y = Mathf.Abs(Mathf.Sin(t * freq + u.BobPhase)) * amp;
                    u.Body.localPosition = lp;
                }

                if (u.IsLeader && u.Label != null) u.Label.transform.rotation = labelRotation;
            }
        }
    }
}
