using System.Collections.Generic;
using TinySiege.Units;
using UnityEngine;

namespace TinySiege.Castle
{
    /// <summary>Pooled arcing arrows, all moved in one loop.</summary>
    public class ArrowSystem : MonoBehaviour
    {
        [SerializeField] UnitManager units;
        [SerializeField] Material arrowMaterial;
        [SerializeField] Vector3 arrowSize = new(0.035f, 0.035f, 0.38f);

        class Arrow
        {
            public Transform tr;
            public Vector3 from;
            public Vector3 to;
            public Unit target;
            public int generation;
            public int damage;
            public float arc;
            public float duration;
            public float time;
        }

        readonly List<Arrow> flying = new();
        readonly Stack<Arrow> pool = new();

        public void Fire(Vector3 from, Unit target, int damage, float speed, float arcHeight)
        {
            if (target == null || !target.IsAlive) return;
            var a = pool.Count > 0 ? pool.Pop() : CreateArrow();
            a.tr.gameObject.SetActive(true);
            a.from = from;
            a.target = target;
            a.generation = target.Generation;
            a.to = AimPoint(target);
            a.damage = damage;
            a.arc = arcHeight;
            a.duration = Mathf.Max(0.15f, Vector3.Distance(from, a.to) / Mathf.Max(0.1f, speed));
            a.time = 0f;
            a.tr.position = from;
            flying.Add(a);
        }

        static Vector3 AimPoint(Unit u) => u.transform.position + Vector3.up * 0.2f;

        Arrow CreateArrow()
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = "Arrow";
            Destroy(go.GetComponent<Collider>());
            go.transform.SetParent(transform, false);
            go.transform.localScale = arrowSize;
            var r = go.GetComponent<MeshRenderer>();
            if (arrowMaterial != null) r.sharedMaterial = arrowMaterial;
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            return new Arrow { tr = go.transform };
        }

        void Update()
        {
            float dt = Time.deltaTime;
            for (int i = flying.Count - 1; i >= 0; i--)
            {
                var a = flying[i];
                bool targetValid = a.target != null && a.target.IsAlive && a.target.Generation == a.generation;
                if (targetValid) a.to = AimPoint(a.target); // home in on a moving unit

                a.time += dt;
                float k = Mathf.Clamp01(a.time / a.duration);
                var pos = Vector3.Lerp(a.from, a.to, k) + Vector3.up * (a.arc * 4f * k * (1f - k));
                var vel = pos - a.tr.position;
                a.tr.position = pos;
                if (vel.sqrMagnitude > 1e-8f) a.tr.rotation = Quaternion.LookRotation(vel);

                if (k < 1f) continue;
                if (targetValid) units.Damage(a.target, a.damage);
                a.target = null;
                a.tr.gameObject.SetActive(false);
                pool.Push(a);
                flying.RemoveAt(i);
            }
        }

        public void ClearAll()
        {
            foreach (var a in flying)
            {
                a.target = null;
                a.tr.gameObject.SetActive(false);
                pool.Push(a);
            }
            flying.Clear();
        }
    }
}
