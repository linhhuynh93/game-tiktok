using TMPro;
using UnityEngine;

namespace TinySiege.Units
{
    public enum UnitState { Marching, AtCastle }

    /// <summary>
    /// One tiny soldier. No per-unit Update: UnitManager moves all units in one
    /// loop for performance (300+ units).
    /// </summary>
    public class Unit : MonoBehaviour
    {
        [SerializeField] TextMeshPro label;
        [SerializeField] Transform body;

        public string UserId { get; private set; }
        public string DisplayName { get; private set; }
        public UnitState State { get; set; }
        public Vector3 Target { get; set; }
        public float Speed { get; set; }
        public float BobPhase { get; set; }
        public bool IsLeader { get; private set; }

        public Transform Body => body;

        public void Init(string userId, string displayName, Vector3 position, Vector3 target, float speed)
        {
            UserId = userId;
            DisplayName = displayName;
            transform.position = position;
            Target = target;
            Speed = speed;
            State = UnitState.Marching;
            BobPhase = Random.value * Mathf.PI * 2f;
            var dir = target - position;
            dir.y = 0f;
            if (dir.sqrMagnitude > 0.0001f) transform.rotation = Quaternion.LookRotation(dir);
            SetLeader(false);
        }

        public void SetLeader(bool leader)
        {
            IsLeader = leader;
            if (label == null) return;
            label.gameObject.SetActive(leader);
            if (leader) label.text = DisplayName;
        }

        public void ConfigureLabel(TMP_FontAsset font, Material sharedMaterial, float height, float fontSize)
        {
            if (label == null) return;
            if (font != null) label.font = font;
            if (sharedMaterial != null) label.fontSharedMaterial = sharedMaterial;
            label.fontSize = fontSize;
            label.transform.localPosition = new Vector3(0f, height, 0f);
        }

        public TextMeshPro Label => label;
    }
}
