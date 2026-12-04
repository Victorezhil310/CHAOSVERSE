using UnityEngine;
using Chaosverse.Player;
using Chaosverse.Gameplay;

namespace Chaosverse.AI
{
    /// <summary>
    /// Simple finite-state bot AI for offline CHAOS ISLAND matches.
    /// Bots wander, collect resources, avoid danger, and can attack the player.
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    public class BotAI : MonoBehaviour
    {
        public enum BotState { Wander, Collect, Flee, Attack }

        [Header("Behavior")]
        public float MoveSpeed = 4f;
        public float DetectionRadius = 15f;
        public float AttackRange = 3f;
        public float AttackDamage = 10f;
        public float AttackCooldown = 1.5f;
        public string BotName = "Bot";
        public Color BotColor = Color.red;

        private CharacterController _controller;
        private BotState _state = BotState.Wander;
        private Vector3 _wanderTarget;
        private float _wanderTimer;
        private float _attackTimer;
        private Transform _player;
        private bool _isAlive = true;
        public float Health = 100f;

        public int Score { get; private set; }
        public int Eliminations { get; private set; }

        private void Awake()
        {
            _controller = GetComponent<CharacterController>();
            // Color the bot
            var mr = GetComponentInChildren<MeshRenderer>();
            if (mr != null) mr.material.color = BotColor;
        }

        private void Start()
        {
            _player = GameObject.FindGameObjectWithTag("Player")?.transform;
            PickNewWanderTarget();
        }

        private void Update()
        {
            if (!_isAlive) return;
            _attackTimer -= Time.deltaTime;

            float distToPlayer = _player != null ? Vector3.Distance(transform.position, _player.position) : 999f;

            // State decision
            if (distToPlayer < DetectionRadius && Health > 30f)
                _state = BotState.Attack;
            else if (Health < 30f && distToPlayer < DetectionRadius)
                _state = BotState.Flee;
            else
                _state = BotState.Wander;

            switch (_state)
            {
                case BotState.Wander: DoWander(); break;
                case BotState.Attack: DoAttack(); break;
                case BotState.Flee: DoFlee(); break;
            }

            // Gravity
            _controller.Move(new Vector3(0, -20f * Time.deltaTime, 0));
        }

        private void DoWander()
        {
            _wanderTimer -= Time.deltaTime;
            if (_wanderTimer <= 0f || Vector3.Distance(transform.position, _wanderTarget) < 2f)
            {
                PickNewWanderTarget();
            }
            MoveTowards(_wanderTarget, MoveSpeed);
        }

        private void DoAttack()
        {
            if (_player == null) return;
            float dist = Vector3.Distance(transform.position, _player.position);
            if (dist > AttackRange)
            {
                MoveTowards(_player.position, MoveSpeed * 1.2f);
            }
            else if (_attackTimer <= 0f)
            {
                var pc = _player.GetComponent<PlayerController>();
                if (pc != null && pc.IsAlive)
                {
                    pc.TakeDamage(AttackDamage, BotName);
                    Score += 50;
                }
                _attackTimer = AttackCooldown;
            }
        }

        private void DoFlee()
        {
            if (_player == null) return;
            Vector3 away = (transform.position - _player.position).normalized;
            MoveTowards(transform.position + away * 10f, MoveSpeed * 1.3f);
        }

        private void PickNewWanderTarget()
        {
            _wanderTarget = transform.position + new Vector3(
                Random.Range(-20f, 20f), 0, Random.Range(-20f, 20f));
            _wanderTimer = Random.Range(3f, 6f);
        }

        private void MoveTowards(Vector3 target, float speed)
        {
            Vector3 dir = (target - transform.position);
            dir.y = 0;
            if (dir.magnitude < 0.1f) return;
            dir.Normalize();
            _controller.Move(dir * speed * Time.deltaTime);
            transform.rotation = Quaternion.Slerp(transform.rotation,
                Quaternion.LookRotation(dir), 8f * Time.deltaTime);
        }

        public void TakeDamage(float amount, string source)
        {
            Health -= amount;
            if (Health <= 0f)
            {
                _isAlive = false;
                Eliminations++;
                // Drop coins
                for (int i = 0; i < 3; i++)
                {
                    var coin = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                    coin.name = "Coin";
                    coin.transform.position = transform.position + Random.insideUnitSphere * 2f + Vector3.up;
                    coin.transform.localScale = Vector3.one * 0.5f;
                    coin.GetComponent<MeshRenderer>().material.color = new Color(1f, 0.85f, 0.2f);
                    var col = coin.AddComponent<Collectible>();
                    col.Type = CollectibleType.Coin;
                    col.Amount = 5;
                }
                Destroy(gameObject, 1f);
            }
        }
    }
}
