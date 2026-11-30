using UnityEngine;

namespace TinySiege.Units
{
    public enum SpawnKind
    {
        /// <summary>Glowing gate on the table: units appear inside its ellipse.</summary>
        Portal,
        /// <summary>Stretch of table edge: units climb up from under the table.
        /// The transform sits on the edge midpoint with +Z pointing outward (off the table).</summary>
        TableEdge,
    }

    /// <summary>Where viewer units enter the table.</summary>
    public class SpawnPortal : MonoBehaviour
    {
        [SerializeField] SpawnKind kind = SpawnKind.Portal;
        [Header("Portal")]
        [SerializeField] Vector2 radius = new(0.8f, 0.5f);
        [SerializeField] float pulseSpeed = 2f;
        [SerializeField] float pulseAmount = 0.06f;
        [Header("Table edge")]
        [Tooltip("Half the length of the edge stretch (along local X).")]
        [SerializeField] float halfLength = 3f;
        [SerializeField] bool open = true;

        Vector3 baseScale;

        public bool IsOpen => open;
        public SpawnKind Kind => kind;
        /// <summary>Horizontal direction off the table (TableEdge only).</summary>
        public Vector3 Outward => transform.forward;

        void Awake() => baseScale = transform.localScale;

        void Update()
        {
            if (kind != SpawnKind.Portal) return;
            float s = 1f + Mathf.Sin(Time.time * pulseSpeed) * pulseAmount;
            transform.localScale = new Vector3(baseScale.x * s, baseScale.y, baseScale.z * s);
        }

        public void SetOpen(bool value)
        {
            open = value;
            gameObject.SetActive(value);
        }

        /// <summary>Portal: point inside the ellipse. TableEdge: point on the edge (table top height).</summary>
        public Vector3 RandomPoint()
        {
            var pos = transform.position;
            if (kind == SpawnKind.TableEdge)
                return pos + transform.right * Random.Range(-halfLength, halfLength);
            var p = Random.insideUnitCircle;
            return new Vector3(pos.x + p.x * radius.x, pos.y, pos.z + p.y * radius.y);
        }

        void OnDrawGizmos()
        {
            Gizmos.color = Color.cyan;
            if (kind == SpawnKind.TableEdge)
            {
                var a = transform.position - transform.right * halfLength;
                var b = transform.position + transform.right * halfLength;
                Gizmos.DrawLine(a, b);
                Gizmos.DrawRay(transform.position, transform.forward * 0.5f);
                return;
            }
            Gizmos.matrix = Matrix4x4.TRS(transform.position, Quaternion.identity, new Vector3(radius.x, 0.01f, radius.y));
            Gizmos.DrawWireSphere(Vector3.zero, 1f);
        }
    }
}
