using UnityEngine;

namespace TinySiege.Castle
{
    /// <summary>The castle in the middle of the table. HP/damage arrive in step 4.</summary>
    public class CastleController : MonoBehaviour
    {
        [SerializeField] float footprintRadius = 1.4f;

        public float FootprintRadius => footprintRadius;
        public Vector3 Center => transform.position;

        void OnDrawGizmosSelected()
        {
            Gizmos.color = Color.red;
            Gizmos.DrawWireSphere(transform.position, footprintRadius);
        }
    }
}
