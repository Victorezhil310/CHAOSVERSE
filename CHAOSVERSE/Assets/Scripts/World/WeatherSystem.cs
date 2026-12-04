using UnityEngine;

namespace Chaosverse.World
{
    /// <summary>
    /// Dynamic weather system: cycles between sunny, cloudy, rain, storm.
    /// Updates lighting, fog, particles, and skybox tint.
    /// </summary>
    public class WeatherSystem : MonoBehaviour
    {
        public enum Weather { Sunny, Cloudy, Rain, Storm }

        [Header("Timing")]
        public float MinWeatherDuration = 60f;
        public float MaxWeatherDuration = 120f;

        [Header("Sun")]
        public Light SunLight;
        public Color SunnyLight = new Color(1f, 0.95f, 0.85f);
        public Color CloudyLight = new Color(0.7f, 0.72f, 0.78f);
        public Color RainLight = new Color(0.5f, 0.55f, 0.65f);

        [Header("Rain")]
        public GameObject RainPrefab;
        private ParticleSystem _rainParticles;

        private Weather _current = Weather.Sunny;
        private float _nextChange;

        private void Start()
        {
            if (SunLight == null)
            {
                var sunGo = new GameObject("Sun");
                SunLight = sunGo.AddComponent<Light>();
                SunLight.type = LightType.Directional;
                SunLight.intensity = 1.2f;
                sunGo.transform.rotation = Quaternion.Euler(50, 30, 0);
            }
            CreateRainParticles();
            ScheduleNext();
        }

        private void CreateRainParticles()
        {
            var rainGo = new GameObject("Rain");
            rainGo.transform.SetParent(transform);
            _rainParticles = rainGo.AddComponent<ParticleSystem>();
            var main = _rainParticles.main;
            main.startSpeed = 15f;
            main.startLifetime = 1.5f;
            main.startSize = 0.1f;
            main.startColor = new Color(0.6f, 0.7f, 1f, 0.6f);
            main.maxParticles = 2000;
            var emission = _rainParticles.emission;
            emission.rateOverTime = 0;
            var shape = _rainParticles.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = new Vector3(60, 1, 60);
            _rainParticles.Stop();
        }

        private void Update()
        {
            if (Time.time >= _nextChange)
            {
                ChangeWeather((Weather)Random.Range(0, 4));
                ScheduleNext();
            }
        }

        private void ScheduleNext()
        {
            _nextChange = Time.time + Random.Range(MinWeatherDuration, MaxWeatherDuration);
        }

        private void ChangeWeather(Weather w)
        {
            _current = w;
            Debug.Log($"[Weather] -> {w}");
            switch (w)
            {
                case Weather.Sunny:
                    SunLight.color = SunnyLight;
                    SunLight.intensity = 1.2f;
                    RenderSettings.fog = false;
                    _rainParticles.Stop();
                    break;
                case Weather.Cloudy:
                    SunLight.color = CloudyLight;
                    SunLight.intensity = 0.7f;
                    RenderSettings.fog = true;
                    RenderSettings.fogColor = CloudyLight;
                    RenderSettings.fogDensity = 0.01f;
                    _rainParticles.Stop();
                    break;
                case Weather.Rain:
                    SunLight.color = RainLight;
                    SunLight.intensity = 0.5f;
                    RenderSettings.fog = true;
                    RenderSettings.fogColor = RainLight;
                    RenderSettings.fogDensity = 0.02f;
                    var em = _rainParticles.emission;
                    em.rateOverTime = 600;
                    _rainParticles.Play();
                    break;
                case Weather.Storm:
                    SunLight.color = RainLight * 0.6f;
                    SunLight.intensity = 0.3f;
                    RenderSettings.fog = true;
                    RenderSettings.fogColor = new Color(0.3f, 0.32f, 0.4f);
                    RenderSettings.fogDensity = 0.04f;
                    var em2 = _rainParticles.emission;
                    em2.rateOverTime = 1500;
                    _rainParticles.Play();
                    InvokeRepeating(nameof(LightningFlash), 0, Random.Range(5f, 15f));
                    break;
            }
        }

        private void LightningFlash()
        {
            if (_current != Weather.Storm) return;
            float orig = SunLight.intensity;
            SunLight.intensity = 3f;
            Invoke(nameof(EndFlash), 0.15f);
        }

        private void EndFlash()
        {
            SunLight.intensity = 0.3f;
        }
    }
}
