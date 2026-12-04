using System.Collections.Generic;
using UnityEngine;
using Chaosverse.Core;

namespace Chaosverse.Gameplay
{
    /// <summary>
    /// Triggers random environmental events during the match:
    /// meteor shower, fog, supply drop, sandstorm, gravity flip.
    /// </summary>
    public class EnvironmentalEventSystem : MonoBehaviour
    {
        public static EnvironmentalEventSystem Instance { get; private set; }

        [Header("Timing")]
        public float MinEventInterval = 25f;
        public float MaxEventInterval = 50f;

        private float _nextEventTime;
        private readonly string[] _eventIds = { "meteor_shower", "fog", "supply_drop", "sandstorm", "gravity_flip" };
        private readonly Dictionary<string, string> _eventNames = new Dictionary<string, string>
        {
            { "meteor_shower", "METEOR SHOWER" },
            { "fog", "DENSE FOG" },
            { "supply_drop", "SUPPLY DROP" },
            { "sandstorm", "SANDSTORM" },
            { "gravity_flip", "GRAVITY FLIP" }
        };

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
        }

        private void Start()
        {
            ScheduleNext();
        }

        private void Update()
        {
            if (Time.time >= _nextEventTime)
            {
                TriggerRandomEvent();
                ScheduleNext();
            }
        }

        private void ScheduleNext()
        {
            _nextEventTime = Time.time + Random.Range(MinEventInterval, MaxEventInterval);
        }

        private void TriggerRandomEvent()
        {
            string id = _eventIds[Random.Range(0, _eventIds.Length)];
            string name = _eventNames[id];
            Debug.Log($"[EnvEvent] {name} triggered!");
            EventBus.Publish(new EnvironmentalEventTriggeredEvent { EventId = id, EventName = name });

            switch (id)
            {
                case "meteor_shower": SpawnMeteorShower(); break;
                case "supply_drop": SpawnSupplyDrop(); break;
                case "fog": ApplyFog(); break;
                case "sandstorm": ApplySandstorm(); break;
                case "gravity_flip": ApplyGravityFlip(); break;
            }
        }

        private void SpawnMeteorShower()
        {
            for (int i = 0; i < 8; i++)
            {
                var meteor = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                meteor.name = "Meteor";
                meteor.transform.position = new Vector3(
                    Random.Range(20, 180), Random.Range(40, 60), Random.Range(20, 180));
                meteor.transform.localScale = Vector3.one * 1.5f;
                meteor.GetComponent<MeshRenderer>().material.color = new Color(1f, 0.4f, 0.1f);
                var rb = meteor.AddComponent<Rigidbody>();
                rb.useGravity = true;
                rb.velocity = new Vector3(Random.Range(-5, 5), -20f, Random.Range(-5, 5));
                var trail = meteor.AddComponent<TrailRenderer>();
                trail.startColor = new Color(1f, 0.5f, 0.2f);
                trail.endColor = new Color(1f, 0.2f, 0f, 0f);
                trail.time = 0.5f;
                Destroy(meteor, 5f);
            }
        }

        private void SpawnSupplyDrop()
        {
            var drop = new GameObject("SupplyDrop");
            drop.transform.position = new Vector3(Random.Range(30, 170), 30f, Random.Range(30, 170));
            var rb = drop.AddComponent<Rigidbody>();
            rb.useGravity = true;
            var crate = GameObject.CreatePrimitive(PrimitiveType.Cube);
            crate.transform.SetParent(drop.transform, false);
            crate.GetComponent<MeshRenderer>().material.color = new Color(0.9f, 0.7f, 0.2f);
            var col = crate.AddComponent<Collectible>();
            col.Type = CollectibleType.Treasure;
            col.Amount = 5;
            var light = drop.AddComponent<Light>();
            light.color = new Color(1f, 0.9f, 0.4f);
            light.range = 8f;
            Destroy(drop, 30f);
        }

        private void ApplyFog()
        {
            RenderSettings.fog = true;
            RenderSettings.fogColor = new Color(0.6f, 0.65f, 0.7f);
            RenderSettings.fogDensity = 0.04f;
            Invoke(nameof(ResetFog), 20f);
        }

        private void ResetFog()
        {
            RenderSettings.fogDensity = 0.01f;
        }

        private void ApplySandstorm()
        {
            RenderSettings.fog = true;
            RenderSettings.fogColor = new Color(0.85f, 0.7f, 0.4f);
            RenderSettings.fogDensity = 0.06f;
            Invoke(nameof(ResetFog), 15f);
        }

        private void ApplyGravityFlip()
        {
            Physics.gravity = new Vector3(0, 10f, 0);
            Invoke(nameof(ResetGravity), 6f);
        }

        private void ResetGravity()
        {
            Physics.gravity = new Vector3(0, -20f, 0);
        }
    }
}
