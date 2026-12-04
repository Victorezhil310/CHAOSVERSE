using System.Collections.Generic;
using UnityEngine;
using Chaosverse.Core;
using Chaosverse.Player;

namespace Chaosverse.Gameplay
{
    /// <summary>
    /// Manages active power-ups on the player: speed boost, shield, magnet, double coins, invisibility.
    /// </summary>
    public class PowerUpManager : MonoBehaviour
    {
        public static PowerUpManager Instance { get; private set; }

        public PlayerController Player;
        public float MagnetRadius = 8f;

        private readonly Dictionary<string, float> _activeEffects = new Dictionary<string, float>();

        public bool HasShield => _activeEffects.ContainsKey("shield");
        public bool HasSpeedBoost => _activeEffects.ContainsKey("speed");
        public bool HasMagnet => _activeEffects.ContainsKey("magnet");
        public bool HasDoubleCoins => _activeEffects.ContainsKey("double_coins");
        public bool HasInvisibility => _activeEffects.ContainsKey("invisible");

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            EventBus.Subscribe<PowerUpActivatedEvent>(OnPowerUpActivated);
        }

        private void OnDestroy()
        {
            EventBus.Unsubscribe<PowerUpActivatedEvent>(OnPowerUpActivated);
        }

        private void OnPowerUpActivated(PowerUpActivatedEvent evt)
        {
            ActivateRandomPowerUp(evt.Duration);
        }

        public void ActivateRandomPowerUp(float duration)
        {
            string[] types = { "speed", "shield", "magnet", "double_coins", "invisible" };
            string type = types[Random.Range(0, types.Length)];
            _activeEffects[type] = Time.time + duration;
            Debug.Log($"[PowerUp] Activated: {type} for {duration}s");
        }

        private void Update()
        {
            var toRemove = new List<string>();
            foreach (var kv in _activeEffects)
            {
                if (Time.time > kv.Value) toRemove.Add(kv.Key);
            }
            foreach (var k in toRemove) _activeEffects.Remove(k);

            // Magnet: pull nearby coins
            if (HasMagnet && Player != null)
            {
                Collider[] cols = Physics.OverlapSphere(Player.transform.position, MagnetRadius);
                foreach (var c in cols)
                {
                    var col = c.GetComponent<Collectible>();
                    if (col != null && col.Type == CollectibleType.Coin)
                    {
                        c.transform.position = Vector3.MoveTowards(
                            c.transform.position, Player.transform.position + Vector3.up, 10f * Time.deltaTime);
                    }
                }
            }
        }

        public float GetSpeedMultiplier() => HasSpeedBoost ? 1.5f : 1f;
        public float GetCoinMultiplier() => HasDoubleCoins ? 2f : 1f;
    }
}
