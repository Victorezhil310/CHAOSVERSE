using UnityEngine;
using Chaosverse.Player;

namespace Chaosverse.Visuals
{
    /// <summary>
    /// Builds a stylized character from primitives (head, body, crown, eyes)
    /// so the game has visible characters without external art assets.
    /// Handles simple walk/idle/jump animation states.
    /// </summary>
    [RequireComponent(typeof(PlayerController))]
    public class CharacterVisual : MonoBehaviour
    {
        public Color BodyColor = new Color(0.2f, 0.3f, 0.8f);
        public Color AccentColor = new Color(1f, 0.8f, 0.2f);
        public bool WearCrown = true;

        private PlayerController _controller;
        private GameObject _body;
        private GameObject _head;
        private GameObject _crown;
        private Animator _anim;
        private float _walkPhase;

        private void Awake()
        {
            _controller = GetComponent<PlayerController>();
            BuildCharacter();
            _controller.OnJump += OnJumpAnim;
            _controller.OnDash += OnDashAnim;
        }

        private void BuildCharacter()
        {
            // Body
            _body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            _body.name = "Body";
            _body.transform.SetParent(transform, false);
            _body.transform.localPosition = new Vector3(0, 0.5f, 0);
            _body.transform.localScale = new Vector3(0.7f, 1f, 0.7f);
            _body.GetComponent<MeshRenderer>().material.color = BodyColor;
            _body.GetComponent<CapsuleCollider>().enabled = false;

            // Head
            _head = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            _head.name = "Head";
            _head.transform.SetParent(transform, false);
            _head.transform.localPosition = new Vector3(0, 1.4f, 0);
            _head.transform.localScale = new Vector3(0.7f, 0.7f, 0.7f);
            _head.GetComponent<MeshRenderer>().material.color = new Color(0.15f, 0.15f, 0.2f);
            _head.GetComponent<SphereCollider>().enabled = false;

            // Eyes (glowing)
            CreateEye(new Vector3(-0.15f, 0.05f, 0.3f));
            CreateEye(new Vector3(0.15f, 0.05f, 0.3f));

            // Crown
            if (WearCrown)
            {
                _crown = GameObject.CreatePrimitive(PrimitiveType.Cube);
                _crown.name = "Crown";
                _crown.transform.SetParent(_head.transform, false);
                _crown.transform.localPosition = new Vector3(0, 0.45f, 0);
                _crown.transform.localScale = new Vector3(0.8f, 0.2f, 0.8f);
                _crown.GetComponent<MeshRenderer>().material.color = AccentColor;
                _crown.GetComponent<BoxCollider>().enabled = false;
            }
        }

        private void CreateEye(Vector3 localPos)
        {
            var eye = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            eye.transform.SetParent(_head.transform, false);
            eye.transform.localPosition = localPos;
            eye.transform.localScale = new Vector3(0.15f, 0.15f, 0.1f);
            eye.GetComponent<MeshRenderer>().material.color = new Color(0.3f, 0.8f, 1f);
            eye.GetComponent<SphereCollider>().enabled = false;
            var light = eye.AddComponent<Light>();
            light.color = new Color(0.3f, 0.8f, 1f);
            light.intensity = 0.5f;
            light.range = 2f;
        }

        private void Update()
        {
            if (_controller == null) return;

            // Simple walk animation
            float speed = _controller.MoveInput.magnitude;
            if (speed > 0.1f && _controller.IsAlive)
            {
                _walkPhase += Time.deltaTime * speed * 8f;
                float bob = Mathf.Sin(_walkPhase) * 0.1f;
                if (_body != null) _body.transform.localPosition = new Vector3(0, 0.5f + bob, 0);
            }
        }

        private void OnJumpAnim()
        {
            if (_body != null) _body.transform.localScale = new Vector3(0.8f, 1.1f, 0.8f);
            Invoke(nameof(ResetScale), 0.2f);
        }

        private void OnDashAnim()
        {
            // Spawn dash trail
            var trail = new GameObject("DashTrail");
            trail.transform.position = transform.position;
            var ps = trail.AddComponent<ParticleSystem>();
            var main = ps.main;
            main.startColor = AccentColor;
            main.startSize = 0.4f;
            main.startLifetime = 0.4f;
            main.startSpeed = 1f;
            var emission = ps.emission;
            emission.rateOverTime = 30;
            ps.Play();
            Destroy(trail, 0.5f);
        }

        private void ResetScale()
        {
            if (_body != null) _body.transform.localScale = new Vector3(0.7f, 1f, 0.7f);
        }

        public void SetColors(Color body, Color accent)
        {
            BodyColor = body;
            AccentColor = accent;
            if (_body != null) _body.GetComponent<MeshRenderer>().material.color = body;
            if (_crown != null) _crown.GetComponent<MeshRenderer>().material.color = accent;
        }
    }
}
