using System;
using UnityEngine;

namespace TinySiege.Hand
{
    /// <summary>
    /// Finger configuration. Curls are 0 (straight) .. 1 (fully curled).
    /// Thumb yaw/pitch in degrees: yaw swings the thumb under the palm,
    /// pitch bends it down toward the table.
    /// </summary>
    [Serializable]
    public struct HandPose
    {
        public float index, middle, ring, pinky;
        public float thumbYaw, thumbPitch, thumbCurl;
        [Tooltip("0 = fingers together, 1 = spread")]
        public float splay;

        public HandPose(float index, float middle, float ring, float pinky,
            float thumbYaw, float thumbPitch, float thumbCurl, float splay)
        {
            this.index = index; this.middle = middle; this.ring = ring; this.pinky = pinky;
            this.thumbYaw = thumbYaw; this.thumbPitch = thumbPitch; this.thumbCurl = thumbCurl;
            this.splay = splay;
        }

        public static HandPose Lerp(HandPose a, HandPose b, float t) => new(
            Mathf.LerpUnclamped(a.index, b.index, t),
            Mathf.LerpUnclamped(a.middle, b.middle, t),
            Mathf.LerpUnclamped(a.ring, b.ring, t),
            Mathf.LerpUnclamped(a.pinky, b.pinky, t),
            Mathf.LerpUnclamped(a.thumbYaw, b.thumbYaw, t),
            Mathf.LerpUnclamped(a.thumbPitch, b.thumbPitch, t),
            Mathf.LerpUnclamped(a.thumbCurl, b.thumbCurl, t),
            Mathf.LerpUnclamped(a.splay, b.splay, t));

        //                                    index middle ring pinky  tYaw tPitch tCurl splay
        public static readonly HandPose Relaxed      = new(0.20f, 0.25f, 0.30f, 0.35f, -35f, 15f, 0.10f, 0.45f);
        public static readonly HandPose Flat         = new(0.00f, 0.00f, 0.00f, 0.02f, -28f, 5f, 0.00f, 0.25f);
        public static readonly HandPose Fist         = new(1.00f, 1.00f, 1.00f, 1.00f, 10f, 50f, 0.70f, 0.00f);
        public static readonly HandPose FlickReady   = new(0.88f, 0.40f, 0.50f, 0.60f, 0f, 45f, 0.50f, 0.10f);
        public static readonly HandPose FlickRelease = new(-0.05f, 0.35f, 0.50f, 0.60f, -5f, 40f, 0.40f, 0.10f);
        public static readonly HandPose PinchOpen    = new(0.25f, 0.55f, 0.70f, 0.80f, -32f, 28f, 0.10f, 0.20f);
        public static readonly HandPose PinchClosed  = new(0.50f, 0.60f, 0.75f, 0.85f, -6f, 45f, 0.35f, 0.15f);
        public static readonly HandPose Point        = new(0.00f, 0.90f, 0.95f, 0.95f, 5f, 40f, 0.60f, 0.10f);
        public static readonly HandPose Wave         = new(0.05f, 0.05f, 0.08f, 0.10f, -40f, 0f, 0.00f, 0.75f);
        public static readonly HandPose ThumbsUp     = new(1.00f, 1.00f, 1.00f, 1.00f, -50f, -20f, 0.00f, 0.00f);
    }
}
