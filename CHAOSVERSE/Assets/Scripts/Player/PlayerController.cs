using UnityEngine;
using Chaosverse.Core;

namespace Chaosverse.Player
{
    /// <summary>
    /// Third-person character controller with mobile touch support.
    /// Handles movement, jumping, dashing, and ability activation.
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    public class PlayerController : MonoBehaviour
    {
        [Header("Movement")]
        public float MoveSpeed = 6f;
        public float SprintMultiplier = 1.6f;
        public float RotationSpeed = 12f;
        public float Gravity = -20f;
        public float JumpForce = 7f;

        [Header("Dash")]
        public float DashSpeed = 18f;
        public float DashDuration = 0.25f;
        public float DashCooldown = 1.5f;

        [Header("Ground")]
        public LayerMask GroundMask;
        public float GroundCheckDistance = 0.3f;

        private CharacterController _controller;
        private Camera _mainCamera;
        private Vector3 _velocity;
        private bool _isGrounded;
        private bool _isDashing;
        private float _dashTimer;
        private float _dashCooldownTimer;
        private Vector3 _dashDir;

        // Input (set by TouchInputProvider)
        public Vector2 MoveInput { get; set; }
        public bool JumpPressed { get; set; }
        public bool SprintHeld { get; set; }
        public bool DashPressed { get; set; }
        public bool AbilityPressed { get; set; }

        public bool IsAlive { get; private set; } = true;
        public float Health { get; private set; } = 100f;
        public float MaxHealth = 100f;

        public System.Action OnAbilityActivated;
        public System.Action OnDash;
        public System.Action OnJump;
        public System.Action OnDeath;

        private void Awake()
        {
            _controller = GetComponent<CharacterController>();
            _mainCamera = Camera.main;
        }

        private void Update()
        {
            if (!IsAlive) return;
            HandleTimers();
            HandleGroundCheck();
            HandleMovement();
            HandleAbilities();
        }

        private void HandleTimers()
        {
            if (_dashCooldownTimer > 0) _dashCooldownTimer -= Time.deltaTime;
            if (_isDashing)
            {
                _dashTimer -= Time.deltaTime;
                if (_dashTimer <= 0f) _isDashing = false;
            }
        }

        private void HandleGroundCheck()
        {
            _isGrounded = Physics.CheckSphere(transform.position + Vector3.up * 0.1f, 0.3f, GroundMask, QueryTriggerInteraction.Ignore);
            if (_isGrounded && _velocity.y < 0) _velocity.y = -2f;
        }

        private void HandleMovement()
        {
            if (_isDashing)
            {
                _controller.Move(_dashDir * DashSpeed * Time.deltaTime);
                return;
            }

            var camForward = _mainCamera != null ? Vector3.Scale(_mainCamera.transform.forward, new Vector3(1, 0, 1)).normalized : Vector3.forward;
            var camRight = _mainCamera != null ? Vector3.Scale(_mainCamera.transform.right, new Vector3(1, 0, 1)).normalized : Vector3.right;

            var moveDir = (camForward * MoveInput.y + camRight * MoveInput.x);
            if (moveDir.magnitude > 1f) moveDir.Normalize();

            float speed = MoveSpeed * (SprintHeld ? SprintMultiplier : 1f);
            _controller.Move(moveDir * speed * Time.deltaTime);

            if (moveDir.sqrMagnitude > 0.01f)
            {
                var targetRot = Quaternion.LookRotation(moveDir);
                transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, RotationSpeed * Time.deltaTime);
            }

            if (JumpPressed && _isGrounded)
            {
                _velocity.y = JumpForce;
                OnJump?.Invoke();
            }

            _velocity.y += Gravity * Time.deltaTime;
            _controller.Move(_velocity * Time.deltaTime);
        }

        private void HandleAbilities()
        {
            if (DashPressed && _dashCooldownTimer <= 0f && !_isDashing)
            {
                var camForward = _mainCamera != null ? Vector3.Scale(_mainCamera.transform.forward, new Vector3(1, 0, 1)).normalized : Vector3.forward;
                var camRight = _mainCamera != null ? Vector3.Scale(_mainCamera.transform.right, new Vector3(1, 0, 1)).normalized : Vector3.right;
                _dashDir = (camForward * MoveInput.y + camRight * MoveInput.x);
                if (_dashDir.magnitude < 0.1f) _dashDir = transform.forward;
                _dashDir.Normalize();
                _isDashing = true;
                _dashTimer = DashDuration;
                _dashCooldownTimer = DashCooldown;
                OnDash?.Invoke();
            }

            if (AbilityPressed)
            {
                OnAbilityActivated?.Invoke();
                AbilityPressed = false;
            }
        }

        public void TakeDamage(float amount, string source)
        {
            if (!IsAlive) return;
            Health -= amount;
            if (Health <= 0f)
            {
                Health = 0f;
                Die(source);
            }
        }

        public void Heal(float amount)
        {
            Health = Mathf.Min(MaxHealth, Health + amount);
        }

        private void Die(string source)
        {
            IsAlive = false;
            OnDeath?.Invoke();
            EventBus.Publish(new PlayerDiedEvent { KillerName = source, SurvivalTime = Time.time });
        }

        public float DashCooldownRatio => _dashCooldownTimer > 0 ? _dashCooldownTimer / DashCooldown : 0f;
        public bool IsDashing => _isDashing;
    }
}
