using UnityEngine;
using Chaosverse.Core;
using Chaosverse.Player;

namespace Chaosverse.Gameplay
{
    public enum CollectibleType { Coin, Gem, PowerUp, Treasure }

    /// <summary>
    /// Pickup collectible with spinning animation and particle burst.
    /// </summary>
    [RequireComponent(typeof(Collider))]
    public class Collectible : MonoBehaviour
    {
        public CollectibleType Type = CollectibleType.Coin;
        public int Amount = 1;
        public float RotateSpeed = 90f;
        public float BobAmplitude = 0.2f;
        public float BobSpeed = 2f;
        public bool AutoCollect = true;

        private Vector3 _startPos;
        private Collider _collider;

        private void Awake()
        {
            _collider = GetComponent<Collider>();
            _collider.isTrigger = true;
            _startPos = transform.position;
        }

        private void Update()
        {
            transform.Rotate(Vector3.up, RotateSpeed * Time.deltaTime, Space.World);
            transform.position = _startPos + Vector3.up * Mathf.Sin(Time.time * BobSpeed) * BobAmplitude;
        }

        private void OnTriggerEnter(Collider other)
        {
            if (!AutoCollect) return;
            if (other.CompareTag("Player") || other.GetComponentInParent<PlayerController>() != null)
            {
                Collect();
            }
        }

        public void Collect()
        {
            switch (Type)
            {
                case CollectibleType.Coin:
                    PlayerData.AddCoins(Amount);
                    PlayerData.Session.CoinsCollected += Amount;
                    PlayerData.Session.Score += Amount * 10;
                    EventBus.Publish(new CoinCollectedEvent { Amount = Amount, Position = transform.position });
                    break;
                case CollectibleType.Gem:
                    PlayerData.AddGems(Amount);
                    PlayerData.Session.GemsCollected += Amount;
                    PlayerData.Session.Score += Amount * 50;
                    EventBus.Publish(new GemCollectedEvent { Amount = Amount, Position = transform.position });
                    break;
                case CollectibleType.PowerUp:
                    EventBus.Publish(new PowerUpActivatedEvent { PowerUpId = "random_power", Duration = 10f });
                    PlayerData.Session.Score += 100;
                    break;
                case CollectibleType.Treasure:
                    PlayerData.AddCoins(Amount * 10);
                    PlayerData.AddGems(Amount);
                    PlayerData.Session.Score += 500;
                    break;
            }

            // Spawn particle burst
            var burst = new GameObject("CollectBurst");
            burst.transform.position = transform.position;
            var ps = burst.AddComponent<ParticleSystem>();
            var main = ps.main;
            main.startColor = Type == CollectibleType.Gem ? new Color(0.3f, 0.6f, 1f) : new Color(1f, 0.85f, 0.2f);
            main.startSize = 0.3f;
            main.startLifetime = 0.6f;
            main.startSpeed = 3f;
            var emission = ps.emission;
            emission.SetBursts(new[] { new ParticleSystem.Burst(0f, 12) });
            ps.Play();
            Destroy(burst, 1f);

            Destroy(gameObject);
        }
    }
}
