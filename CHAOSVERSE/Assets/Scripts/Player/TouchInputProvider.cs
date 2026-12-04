using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
using Chaosverse.Player;

namespace Chaosverse.Input
{
    /// <summary>
    /// Mobile touch input provider. Serves a virtual joystick for movement,
    /// plus on-screen buttons for jump / dash / ability.
    /// Falls back to keyboard/mouse on desktop for testing.
    /// </summary>
    public class TouchInputProvider : MonoBehaviour
    {
        [Header("References")]
        public PlayerController Player;
        public RectTransform JoystickBackground;
        public RectTransform JoystickHandle;
        public float JoystickRadius = 80f;
        public Button JumpButton;
        public Button DashButton;
        public Button AbilityButton;
        public Toggle SprintToggle;

        private Vector2 _joystickCenter;
        private int _joystickTouchId = -1;
        private bool _usingJoystick;

        private void Start()
        {
            if (JoystickBackground != null)
                _joystickCenter = JoystickBackground.position;

            if (JumpButton != null) JumpButton.onClick.AddListener(() => { if (Player) Player.JumpPressed = true; });
            if (DashButton != null) DashButton.onClick.AddListener(() => { if (Player) Player.DashPressed = true; });
            if (AbilityButton != null) AbilityButton.onClick.AddListener(() => { if (Player) Player.AbilityPressed = true; });
        }

        private void Update()
        {
            if (Player == null) return;

            // Desktop fallback: WASD / arrows
            Vector2 move = Vector2.zero;
            if (UnityEngine.Input.GetKey(KeyCode.W) || UnityEngine.Input.GetKey(KeyCode.UpArrow)) move.y += 1f;
            if (UnityEngine.Input.GetKey(KeyCode.S) || UnityEngine.Input.GetKey(KeyCode.DownArrow)) move.y -= 1f;
            if (UnityEngine.Input.GetKey(KeyCode.D) || UnityEngine.Input.GetKey(KeyCode.RightArrow)) move.x += 1f;
            if (UnityEngine.Input.GetKey(KeyCode.A) || UnityEngine.Input.GetKey(KeyCode.LeftArrow)) move.x -= 1f;

            if (move.sqrMagnitude > 0.01f)
            {
                Player.MoveInput = move;
            }

            HandleTouchJoystick();

            if (SprintToggle != null) Player.SprintHeld = SprintToggle.isOn;
            else if (UnityEngine.Input.GetKey(KeyCode.LeftShift)) Player.SprintHeld = true;

            if (UnityEngine.Input.GetKeyDown(KeyCode.Space)) Player.JumpPressed = true;
            if (UnityEngine.Input.GetKeyDown(KeyCode.LeftShift)) { /* handled above */ }
            if (UnityEngine.Input.GetKeyDown(KeyCode.E)) Player.DashPressed = true;
            if (UnityEngine.Input.GetKeyDown(KeyCode.Q)) Player.AbilityPressed = true;
        }

        private void HandleTouchJoystick()
        {
            if (JoystickBackground == null || JoystickHandle == null) return;

            // Touch input
            for (int i = 0; i < UnityEngine.Input.touchCount; i++)
            {
                var touch = UnityEngine.Input.GetTouch(i);
                if (touch.position.x < Screen.width / 2f)
                {
                    if (touch.phase == TouchPhase.Began && !_usingJoystick)
                    {
                        _usingJoystick = true;
                        _joystickTouchId = touch.fingerId;
                        _joystickCenter = touch.position;
                        JoystickBackground.position = touch.position;
                    }
                    else if (touch.phase == TouchPhase.Moved && touch.fingerId == _joystickTouchId)
                    {
                        Vector2 delta = touch.position - _joystickCenter;
                        delta = Vector2.ClampMagnitude(delta, JoystickRadius);
                        JoystickHandle.position = _joystickCenter + delta;
                        var input = delta / JoystickRadius;
                        if (Player) Player.MoveInput = input;
                    }
                    else if (touch.phase == TouchPhase.Ended && touch.fingerId == _joystickTouchId)
                    {
                        _usingJoystick = false;
                        _joystickTouchId = -1;
                        JoystickHandle.position = _joystickCenter;
                        if (Player) Player.MoveInput = Vector2.zero;
                    }
                }
            }
        }
    }
}
