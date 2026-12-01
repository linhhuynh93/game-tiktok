using System.Collections.Generic;
using TinySiege.Units;
using UnityEngine;

namespace TinySiege.Castle
{
    /// <summary>
    /// Pooled arcing projectiles, all moved in one loop:
    /// tower arrows at units, and attacker arrows/boulders at the castle.
    /// </summary>
    public class ArrowSystem : MonoBehaviour
    {
        [SerializeField] UnitManager units;
        [SerializeField] CastleController castle;
        [SerializeField] Material arrowMaterial;
        [Tooltip("Optional arrow model (long axis along +Z). Falls back to a thin cube.")]
        [SerializeField] GameObject arrowPrefab;
        [SerializeField] Vector3 arrowSize = new(0.035f, 0.035f, 0.38f);
        [Tooltip("Optional boulder model. Falls back to a sphere with boulderMaterial.")]
        [SerializeField] GameObject boulderPrefab;
        [SerializeField] Material boulderMaterial;
        [SerializeField] float boulderSize = 0.22f;

        class Projectile
        {
            public ProjectileKind kind;
            public Transform tr;
            public Vector3 from;
            public Vector3 to;
            // Tower shot at a unit:
            public Unit target;
            public int generation;
            // Attacker shot at the castle:
            public bool hitsCastle;
            public string userId;
            public string userName;
            public int damage;
            public float arc;
            public float duration;
            public float time;
            public Vector3 spin;
        }

        /// <summary>A unit was killed by an arrow from a named shooter (a prisoner): (shooterId, shooterName, victim).</summary>
        public event System.Action<string, string, Unit> ShooterKill;

        readonly List<Projectile> flying = new();
        readonly Dictionary<ProjectileKind, Stack<Projectile>> pools = new();

        /// <summary>Tower arrow homing on a unit. shooterId/Name credit a prisoner archer for the kill.</summary>
        public void Fire(Vector3 from, Unit target, int damage, float speed, float arcHeight,
            string shooterId = null, string shooterName = null)
        {
            if (target == null || !target.IsAlive) return;
            var p = Take(ProjectileKind.Arrow);
            p.target = target;
            p.generation = target.Generation;
            p.hitsCastle = false;
            p.userId = shooterId;
            p.userName = shooterName;
            Launch(p, from, AimPoint(target), damage, speed, arcHeight);
        }

        /// <summary>Attacker shot (arrow or boulder) at a point on the castle.</summary>
        public void FireAtCastle(Vector3 from, Vector3 to, int damage, string userId, string userName,
            ProjectileKind kind, float speed, float arcHeight)
        {
            if (kind == ProjectileKind.None) return;
            var p = Take(kind);
            p.target = null;
            p.hitsCastle = true;
            p.userId = userId;
            p.userName = userName;
            Launch(p, from, to, damage, speed, arcHeight);
        }

        void Launch(Projectile p, Vector3 from, Vector3 to, int damage, float speed, float arc)
        {
            p.tr.gameObject.SetActive(true);
            p.from = from;
            p.to = to;
            p.damage = damage;
            p.arc = arc;
            p.duration = Mathf.Max(0.15f, Vector3.Distance(from, to) / Mathf.Max(0.1f, speed));
            p.time = 0f;
            p.spin = p.kind == ProjectileKind.Boulder ? Random.onUnitSphere * 360f : Vector3.zero;
            p.tr.position = from;
            flying.Add(p);
        }

        static Vector3 AimPoint(Unit u) => u.transform.position + Vector3.up * 0.2f;

        Projectile Take(ProjectileKind kind)
        {
            if (pools.TryGetValue(kind, out var pool) && pool.Count > 0) return pool.Pop();
            return new Projectile { kind = kind, tr = kind == ProjectileKind.Boulder ? CreateBoulder() : CreateArrow() };
        }

        void Release(Projectile p)
        {
            p.target = null;
            p.tr.gameObject.SetActive(false);
            if (!pools.TryGetValue(p.kind, out var pool)) pools[p.kind] = pool = new Stack<Projectile>();
            pool.Push(p);
        }

        Transform CreateArrow()
        {
            if (arrowPrefab != null)
            {
                var inst = Instantiate(arrowPrefab, transform);
                inst.name = "Arrow";
                foreach (var rend in inst.GetComponentsInChildren<Renderer>())
                    rend.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                return inst.transform;
            }
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = "Arrow";
            Destroy(go.GetComponent<Collider>());
            go.transform.SetParent(transform, false);
            go.transform.localScale = arrowSize;
            var r = go.GetComponent<MeshRenderer>();
            if (arrowMaterial != null) r.sharedMaterial = arrowMaterial;
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            return go.transform;
        }

        Transform CreateBoulder()
        {
            GameObject go;
            if (boulderPrefab != null)
            {
                go = Instantiate(boulderPrefab, transform);
            }
            else
            {
                go = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                Destroy(go.GetComponent<Collider>());
                go.transform.SetParent(transform, false);
                go.transform.localScale = Vector3.one * boulderSize;
                if (boulderMaterial != null) go.GetComponent<MeshRenderer>().sharedMaterial = boulderMaterial;
            }
            go.name = "Boulder";
            return go.transform;
        }

        void Update()
        {
            float dt = Time.deltaTime;
            for (int i = flying.Count - 1; i >= 0; i--)
            {
                var a = flying[i];
                bool targetValid = !a.hitsCastle && a.target != null && a.target.IsAlive && a.target.Generation == a.generation;
                if (targetValid) a.to = AimPoint(a.target); // home in on a moving unit

                a.time += dt;
                float k = Mathf.Clamp01(a.time / a.duration);
                var pos = Vector3.Lerp(a.from, a.to, k) + Vector3.up * (a.arc * 4f * k * (1f - k));
                var vel = pos - a.tr.position;
                a.tr.position = pos;
                if (a.kind == ProjectileKind.Boulder) a.tr.Rotate(a.spin * dt, Space.World);
                else if (vel.sqrMagnitude > 1e-8f) a.tr.rotation = Quaternion.LookRotation(vel);

                if (k < 1f) continue;
                if (a.hitsCastle)
                {
                    if (castle != null) castle.Damage(a.damage, a.userId, a.userName);
                }
                else if (targetValid)
                {
                    var victim = a.target;
                    int dmg = Mathf.Max(1, Mathf.RoundToInt(a.damage * units.ArrowDamageTakenMultiplier));
                    if (units.Damage(victim, dmg) && a.userId != null)
                        ShooterKill?.Invoke(a.userId, a.userName, victim);
                }
                Release(a);
                flying.RemoveAt(i);
            }
        }

        public void ClearAll()
        {
            foreach (var a in flying) Release(a);
            flying.Clear();
        }
    }
}
