using UnityEngine;

namespace TinySiege.Hand
{
    public enum HandPoint { IndexTip, ThumbTip, Pinch, PalmCenter }

    /// <summary>
    /// Drives finger joints from a HandPose (forward kinematics).
    /// Hand space: wrist at origin, fingers along +Z, palm facing -Y, thumb on -X (right hand).
    /// Joints are found by name: Index_0..2, Middle_0..2, Ring_0..2, Pinky_0..2,
    /// Thumb_0..2, plus Index_Tip, Thumb_Tip and PalmCenter markers.
    /// Works with any bone orientation (e.g. the Blender FBX): rotations are applied about
    /// hand-space axes on top of each joint's rest rotation. The fingers' bind pose must be
    /// straight along +Z; the thumb's bind pose is given by bindThumbYaw/Pitch.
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
        [Tooltip("Hướng ngón cái ở tư thế bind của model (độ). Tay procedural: 0, 0.")]
        [SerializeField] float bindThumbYaw;
        [SerializeField] float bindThumbPitch;

        [Tooltip("Góc xoay gốc (bind) của 15 khớp, lưu lúc dựng scene: Index..Pinky 0..2 rồi Thumb 0..2.")]
        [SerializeField, HideInInspector] Quaternion[] bindRotations;

        // Per joint: rest local rotation and hand-space X/Y axes expressed in the parent's frame.
        struct Joint { public Transform t; public Quaternion rest; public Vector3 x, y; }
        Joint[][] fingerJ;
        Joint[] thumbJ;

        Transform[][] fingers;
        Transform[] thumb;
        Transform indexTip, thumbTip, palmCenter;
        bool ready;

        public HandPose Current { get; private set; } = HandPose.Relaxed;

        void Awake() => Init();

        void Init()
        {
            // Check the arrays, not a flag: a script reload during Play keeps bools but drops jagged arrays.
            if (ready && fingerJ != null && thumbJ != null) return;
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
            // Start from the stored bind pose, never from whatever pose the bones were left in.
            if (bindRotations != null && bindRotations.Length == 15)
            {
                int k = 0;
                for (int f = 0; f < 4; f++)
                    for (int j = 0; j < 3; j++, k++) if (fingers[f][j] != null) fingers[f][j].localRotation = bindRotations[k];
                for (int j = 0; j < 3; j++, k++) if (thumb[j] != null) thumb[j].localRotation = bindRotations[k];
            }
            fingerJ = new Joint[4][];
            for (int f = 0; f < 4; f++)
            {
                fingerJ[f] = new Joint[3];
                for (int j = 0; j < 3; j++) fingerJ[f][j] = Capture(fingers[f][j], Quaternion.identity);
            }
            var bind = BindThumb;
            thumbJ = new Joint[3];
            for (int j = 0; j < 3; j++) thumbJ[j] = Capture(thumb[j], j == 0 ? Quaternion.identity : bind);
            ready = true;
            Apply(Current);
        }

        /// <summary>Editor: store the joints' current local rotations as the bind pose (call on a freshly built hand).</summary>
        public void BakeBindPose()
        {
            var list = new System.Collections.Generic.List<Quaternion>();
            foreach (var f in FingerNames)
                for (int j = 0; j < 3; j++) list.Add(FindDeep(transform, $"{f}_{j}") is { } t ? t.localRotation : Quaternion.identity);
            for (int j = 0; j < 3; j++) list.Add(FindDeep(transform, $"Thumb_{j}") is { } t ? t.localRotation : Quaternion.identity);
            bindRotations = list.ToArray();
            ready = false;
        }

        Quaternion BindThumb => Quaternion.Euler(bindThumbPitch, bindThumbYaw, 0f);

        /// <summary>Record a joint at rest. axisFrame: extra hand-space rotation for the curl axes
        /// (the thumb's children curl about the thumb's own axes, not the palm's).</summary>
        Joint Capture(Transform t, Quaternion axisFrame)
        {
            var j = new Joint { t = t };
            if (t == null) return j;
            j.rest = t.localRotation;
            var toParent = Quaternion.Inverse(t.parent.rotation) * transform.rotation * axisFrame;
            j.x = toParent * Vector3.right;
            j.y = toParent * Vector3.up;
            return j;
        }

        /// <summary>Rotate about hand-space Y (yaw) then X (pitch), like Quaternion.Euler(pitch, yaw, 0).</summary>
        static void Set(in Joint j, float pitch, float yaw)
        {
            if (j.t == null) return;
            j.t.localRotation = Quaternion.AngleAxis(yaw, j.y) * Quaternion.AngleAxis(pitch, j.x) * j.rest;
        }

        public void Apply(HandPose p)
        {
            Init();
            Current = p;
            float[] curls = { p.index, p.middle, p.ring, p.pinky };
            for (int f = 0; f < 4; f++)
            {
                var chain = fingerJ[f];
                float c = curls[f];
                Set(chain[0], c * proximalCurlDeg + 3f, SplayDeg[f] * p.splay);
                Set(chain[1], c * middleCurlDeg, 0f);
                Set(chain[2], c * distalCurlDeg, 0f);
            }
            var t0 = thumbJ[0];
            if (t0.t != null)
            {
                // Thumb root: target orientation relative to its bind direction.
                var target = Quaternion.AngleAxis(p.thumbYaw, t0.y) * Quaternion.AngleAxis(p.thumbPitch, t0.x);
                var bind = Quaternion.AngleAxis(bindThumbYaw, t0.y) * Quaternion.AngleAxis(bindThumbPitch, t0.x);
                t0.t.localRotation = target * Quaternion.Inverse(bind) * t0.rest;
            }
            Set(thumbJ[1], p.thumbCurl * thumbCurlProxDeg, 0f);
            Set(thumbJ[2], p.thumbCurl * thumbCurlDistDeg, 0f);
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

        public static Transform FindDeep(Transform t, string name)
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
