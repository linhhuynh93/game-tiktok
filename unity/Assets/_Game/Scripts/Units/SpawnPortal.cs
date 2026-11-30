using UnityEngine;

namespace TinySiege.Units
{
    /// <summary>Blue spawn gate on the table. Units appear inside its ellipse.</summary>
    public class SpawnPortal : MonoBehaviour
    {
        [SerializeField] Vector2 radius = new(0.8f, 0.5f);
        [SerializeField] bool open = true;
        [SerializeField] float pulseSpeed = 2f;
        [SerializeField] float pulseAmount = 0.06f;

        Vector3 baseScale;

        public bool IsOpen => open;

        void Awake() => baseScale = transform.localScale;

        void Update()
        {
            float s = 1f + Mathf.Sin(Time.time * pulseSpeed) * pulseAmount;
            transform.localScale = new Vector3(baseScale.x * s, baseScale.y, baseScale.z * s);
        }

        public void SetOpen(bool value)
        {
            open = value;
            gameObject.SetActive(value);
        }

        public Vector3 RandomPoint()
        {
            var p = Random.insideUnitCircle;
            var pos = transform.position;
            return new Vector3(pos.x + p.x * radius.x, pos.y, pos.z + p.y * radius.y);
        }

        void OnDrawGizmos()
        {
            Gizmos.color = Color.cyan;
            Gizmos.matrix = Matrix4x4.TRS(transform.position, Quaternion.identity, new Vector3(radius.x, 0.01f, radius.y));
            Gizmos.DrawWireSphere(Vector3.zero, 1f);
        }
    }
}
