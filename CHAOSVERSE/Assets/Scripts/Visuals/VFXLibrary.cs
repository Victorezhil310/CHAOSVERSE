using UnityEngine;

namespace Chaosverse.Visuals
{
    /// <summary>
    /// Particle effect library. Spawns stylized VFX for collection, power-up,
    /// elimination, and environmental events. Uses procedural particle systems
    /// so no external VFX assets are required.
    /// </summary>
    public static class VFXLibrary
    {
        public static GameObject SpawnCoinBurst(Vector3 position)
        {
            return SpawnBurst(position, new Color(1f, 0.85f, 0.2f), 12, 3f);
        }

        public static GameObject SpawnGemBurst(Vector3 position)
        {
            return SpawnBurst(position, new Color(0.3f, 0.6f, 1f), 16, 4f);
        }

        public static GameObject SpawnPowerUpBurst(Vector3 position)
        {
            return SpawnBurst(position, new Color(0.9f, 0.3f, 0.9f), 24, 5f);
        }

        public static GameObject SpawnEliminationBurst(Vector3 position)
        {
            return SpawnBurst(position, new Color(1f, 0.3f, 0.2f), 30, 6f);
        }

        public static GameObject SpawnFootstep(Vector3 position)
        {
            var go = new GameObject("Footstep");
            go.transform.position = position;
            var ps = go.AddComponent<ParticleSystem>();
            var main = ps.main;
            main.startColor = new Color(0.8f, 0.75f, 0.6f, 0.5f);
            main.startSize = 0.3f;
            main.startLifetime = 0.4f;
            main.startSpeed = 1f;
            main.maxParticles = 6;
            var emission = ps.emission;
            emission.rateOverTime = 0;
            emission.SetBursts(new[] { new ParticleSystem.Burst(0f, 4) });
            ps.Play();
            Object.Destroy(go, 0.6f);
            return go;
        }

        public static GameObject SpawnTrail(Vector3 position, Color color)
        {
            var go = new GameObject("Trail");
            go.transform.position = position;
            var ps = go.AddComponent<ParticleSystem>();
            var main = ps.main;
            main.startColor = color;
            main.startSize = 0.3f;
            main.startLifetime = 0.5f;
            main.startSpeed = 0.5f;
            main.maxParticles = 20;
            var emission = ps.emission;
            emission.rateOverTime = 15;
            ps.Play();
            Object.Destroy(go, 0.6f);
            return go;
        }

        private static GameObject SpawnBurst(Vector3 position, Color color, int count, float speed)
        {
            var go = new GameObject("Burst");
            go.transform.position = position;
            var ps = go.AddComponent<ParticleSystem>();
            var main = ps.main;
            main.startColor = color;
            main.startSize = 0.25f;
            main.startLifetime = 0.7f;
            main.startSpeed = speed;
            main.maxParticles = count;
            main.gravityModifier = 0.3f;
            var emission = ps.emission;
            emission.rateOverTime = 0;
            emission.SetBursts(new[] { new ParticleSystem.Burst(0f, (short)count) });
            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Sphere;
            shape.radius = 0.3f;
            ps.Play();
            Object.Destroy(go, 1f);
            return go;
        }
    }
}
