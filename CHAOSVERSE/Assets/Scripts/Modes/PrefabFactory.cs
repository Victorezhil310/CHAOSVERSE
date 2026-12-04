using UnityEngine;
using Chaosverse.Player;
using Chaosverse.Visuals;
using Chaosverse.AI;

namespace Chaosverse.Modes
{
    /// <summary>
    /// Builds player and bot prefabs at runtime so the game works without
    /// pre-authored prefab assets. Configures colliders, visuals, AI, and tags.
    /// </summary>
    public static class PrefabFactory
    {
        public static GameObject CreatePlayerPrefab()
        {
            var go = new GameObject("Player");
            go.tag = "Player";
            go.layer = LayerMask.NameToLayer("Player");

            var controller = go.AddComponent<CharacterController>();
            controller.height = 2f;
            controller.radius = 0.4f;
            controller.center = new Vector3(0, 1f, 0);
            controller.slopeLimit = 45f;

            var pc = go.AddComponent<PlayerController>();
            pc.GroundMask = ~0;

            go.AddComponent<CharacterVisual>();
            go.AddComponent<Gameplay.PowerUpManager>();

            // Player audio source
            go.AddComponent<AudioSource>();

            return go;
        }

        public static GameObject CreateBotPrefab()
        {
            var go = new GameObject("Bot");
            go.tag = "Bot";
            go.layer = LayerMask.NameToLayer("Default");

            var controller = go.AddComponent<CharacterController>();
            controller.height = 2f;
            controller.radius = 0.4f;
            controller.center = new Vector3(0, 1f, 0);

            go.AddComponent<BotAI>();

            // Simple bot visual
            var body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            body.name = "BotBody";
            body.transform.SetParent(go.transform, false);
            body.transform.localPosition = new Vector3(0, 0.5f, 0);
            body.transform.localScale = new Vector3(0.7f, 1f, 0.7f);
            Object.Destroy(body.GetComponent<CapsuleCollider>());

            return go;
        }
    }
}
