using UnityEngine;

namespace TinySiege.Hand
{
    /// <summary>
    /// Small procedural particle bursts for hand impacts (ids used by scenarios' "vfx" field):
    /// dust_poof (wood dust ring), sparkle (gold stars), shake (camera shake only), none.
    /// </summary>
    public class HandVfx : MonoBehaviour
    {
        [SerializeField] Material particleMaterial;
        [SerializeField] CameraShake cameraShake;

        ParticleSystem dust;
        ParticleSystem sparkle;

        void Awake()
        {
            dust = Create("Dust", new Color(0.55f, 0.42f, 0.32f, 0.8f), 0.5f, 0.9f, 2.5f, 0.35f, 0.7f, -0.4f);
            sparkle = Create("Sparkle", new Color(1f, 0.85f, 0.3f, 1f), 0.6f, 1.0f, 4f, 0.08f, 0.16f, 0.6f);
        }

        ParticleSystem Create(string name, Color color, float lifeMin, float lifeMax, float speed,
            float sizeMin, float sizeMax, float gravity)
        {
            var go = new GameObject(name);
            go.transform.SetParent(transform, false);
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.loop = false;
            main.startLifetime = new ParticleSystem.MinMaxCurve(lifeMin, lifeMax);
            main.startSpeed = new ParticleSystem.MinMaxCurve(speed * 0.4f, speed);
            main.startSize = new ParticleSystem.MinMaxCurve(sizeMin, sizeMax);
            main.startColor = color;
            main.gravityModifier = gravity;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.maxParticles = 200;
            var emission = ps.emission;
            emission.enabled = false; // bursts via Emit()
            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Hemisphere;
            shape.radius = 0.4f;
            shape.rotation = new Vector3(-90f, 0f, 0f);
            var col = ps.colorOverLifetime;
            col.enabled = true;
            var grad = new Gradient();
            grad.SetKeys(new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                new[] { new GradientAlphaKey(1f, 0f), new GradientAlphaKey(0f, 1f) });
            col.color = grad;
            var size = ps.sizeOverLifetime;
            size.enabled = true;
            size.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.EaseInOut(0f, 0.6f, 1f, 1.6f));
            var r = go.GetComponent<ParticleSystemRenderer>();
            if (particleMaterial != null) r.sharedMaterial = particleMaterial;
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            return ps;
        }

        public void Play(string id, Vector3 position)
        {
            switch (id)
            {
                case "dust_poof":
                    Burst(dust, position, 28);
                    cameraShake?.Shake(0.05f, 0.15f);
                    break;
                case "sparkle":
                    Burst(sparkle, position + Vector3.up * 0.5f, 24);
                    break;
                case "shake":
                    cameraShake?.Shake(0.2f, 0.35f);
                    break;
            }
        }

        static void Burst(ParticleSystem ps, Vector3 at, int count)
        {
            if (ps == null) return;
            ps.transform.position = new Vector3(at.x, Mathf.Max(0.05f, at.y), at.z);
            ps.Emit(count);
        }
    }
}
