using UnityEngine;

namespace TinySiege.Hand
{
    public enum HandPoint { IndexTip, ThumbTip, Pinch, PalmCenter }

    /// <summary>
    /// Drives finger joints from a HandPose (forward kinematics).
    /// Hand space: wrist at origin, fingers along +Z, palm facing -Y, thumb on -X (right hand).
    /// Joints are found by name: Index_0..2, Middle_0..2, Ring_0..2, Pinky_0..2,
    /// Thumb_0..2, plus Index_Tip, Thumb_Tip and PalmCenter markers. A real rigged
    /// model can be swapped in later by naming its bones the same way.
    /// </summary>
    public class HandRig : MonoBehaviour
    {
        static readonly string[] FingerNames = { "Index", "Middle", "Ring", "Pinky" };
        // Sideways spread per finger (deg) at splay = 1, index is nearest the thumb.
        static readonly float[] SplayDeg = { -9f, -3f, 4f, 11f };

        [SerializeField] float proximalCurlDeg = 72f;
        [SerializeField] float middleCurlDeg = 95f;
        [SerializeField] float distalCurlDeg = 65f;
        [SerializeField] float thumbCurlProxDeg = 45f;
        [SerializeField] float thumbCurlDistDeg = 70f;

        Transform[][] fingers;
        Transform[] thumb;
        Transform indexTip, thumbTip, palmCenter;
        bool ready;

        public HandPose Current { get; private set; } = HandPose.Relaxed;

        void Awake() => Init();

        void Init()
        {
            // Check the arrays, not a flag: a script reload during Play keeps bools but drops jagged arrays.
            if (ready && fingers != null && thumb != null) return;
            fingers = new Transform[4][];
            for (int f = 0; f < 4; f++)
            {
                fingers[f] = new Transform[3];
                for (int j = 0; j < 3; j++) fingers[f][j] = FindDeep(transform, $"{FingerNames[f]}_{j}");
            }
            thumb = new Transform[3];
            for (int j = 0; j < 3; j++) thumb[j] = FindDeep(transform, $"Thumb_{j}");
            indexTip = FindDeep(transform, "Index_Tip");
            thumbTip = FindDeep(transform, "Thumb_Tip");
            palmCenter = FindDeep(transform, "PalmCenter");
            ready = true;
            Apply(Current);
        }

        public void Apply(HandPose p)
        {
            Init();
            Current = p;
            float[] curls = { p.index, p.middle, p.ring, p.pinky };
            for (int f = 0; f < 4; f++)
            {
                var chain = fingers[f];
                if (chain[0] == null) continue;
                float c = curls[f];
                chain[0].localRotation = Quaternion.Euler(c * proximalCurlDeg + 3f, SplayDeg[f] * p.splay, 0f);
                if (chain[1] != null) chain[1].localRotation = Quaternion.Euler(c * middleCurlDeg, 0f, 0f);
                if (chain[2] != null) chain[2].localRotation = Quaternion.Euler(c * distalCurlDeg, 0f, 0f);
            }
            if (thumb[0] != null) thumb[0].localRotation = Quaternion.Euler(p.thumbPitch, p.thumbYaw, 0f);
            if (thumb[1] != null) thumb[1].localRotation = Quaternion.Euler(p.thumbCurl * thumbCurlProxDeg, 0f, 0f);
            if (thumb[2] != null) thumb[2].localRotation = Quaternion.Euler(p.thumbCurl * thumbCurlDistDeg, 0f, 0f);
        }

        /// <summary>Where a hand point would be (in hand-root space) for a pose, without changing the visible pose.</summary>
        public Vector3 LocalPoint(HandPose pose, HandPoint which)
        {
            Init();
            var keep = Current;
            Apply(pose);
            var world = WorldPoint(which);
            Apply(keep);
            return transform.InverseTransformPoint(world);
        }

        public Vector3 WorldPoint(HandPoint which)
        {
            Init();
            switch (which)
            {
                case HandPoint.IndexTip: return indexTip != null ? indexTip.position : transform.position;
                case HandPoint.ThumbTip: return thumbTip != null ? thumbTip.position : transform.position;
                case HandPoint.Pinch:
                    return indexTip != null && thumbTip != null
                        ? (indexTip.position + thumbTip.position) * 0.5f
                        : transform.position;
                default: return palmCenter != null ? palmCenter.position : transform.position;
            }
        }

        static Transform FindDeep(Transform t, string name)
        {
            if (t.name == name) return t;
            for (int i = 0; i < t.childCount; i++)
            {
                var r = FindDeep(t.GetChild(i), name);
                if (r != null) return r;
            }
            return null;
        }
    }
}
