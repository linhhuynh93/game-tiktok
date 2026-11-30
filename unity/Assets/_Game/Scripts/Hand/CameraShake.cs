using UnityEngine;

namespace TinySiege.Hand
{
    /// <summary>Additive positional shake on the (fixed) camera.</summary>
    public class CameraShake : MonoBehaviour
    {
        Vector3 basePos;
        float amplitude;
        float timeLeft;
        float duration;

        void Awake() => basePos = transform.localPosition;

        public void Shake(float amount, float seconds)
        {
            amplitude = Mathf.Max(amplitude * (timeLeft / Mathf.Max(duration, 0.001f)), amount);
            duration = timeLeft = seconds;
        }

        void LateUpdate()
        {
            if (timeLeft <= 0f)
            {
                transform.localPosition = basePos;
                return;
            }
            timeLeft -= Time.deltaTime;
            float k = Mathf.Clamp01(timeLeft / duration);
            transform.localPosition = basePos + Random.insideUnitSphere * (amplitude * k * k);
        }
    }
}
