using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using Chaosverse.Core;
using Chaosverse.Player;
using Chaosverse.World;
using Chaosverse.AI;
using Chaosverse.Gameplay;

namespace Chaosverse.Modes
{
    /// <summary>
    /// Orchestrates a complete CHAOS ISLAND match: spawns island, player, bots,
    /// resources, runs the match timer, tracks eliminations, ends the match.
    /// </summary>
    public class ChaosIslandMatch : MonoBehaviour
    {
        [Header("Match Settings")]
        public int TotalParticipants = 20;
        public int BotCount = 12;
        public float MatchDuration = 300f;

        private IslandGenerator _island;
        private PlayerController _player;
        private readonly List<BotAI> _bots = new List<BotAI>();
        private float _matchTimer;
        private int _aliveCount;
        private bool _matchEnded;

        public int AliveCount => _aliveCount;
        public float TimeRemaining => _matchTimer;
        public PlayerController LocalPlayer => _player;

        private void Start()
        {
            StartCoroutine(BootMatch());
        }

        private IEnumerator BootMatch()
        {
            // 1. Generate island
            _island = new GameObject("IslandGenerator").AddComponent<IslandGenerator>();
            _island.Generate();
            yield return null;

            // 2. Spawn player (runtime-built prefab)
            var spawn = _island.SpawnPoints[0];
            var playerGo = PrefabFactory.CreatePlayerPrefab();
            playerGo.transform.position = spawn;
            _player = playerGo.GetComponent<PlayerController>();

            // Attach camera follow
            var cam = Camera.main;
            if (cam != null)
            {
                var follow = cam.GetComponent<CameraFollow>() ?? cam.gameObject.AddComponent<CameraFollow>();
                follow.Target = _player.transform;
            }

            // 3. Spawn bots
            for (int i = 0; i < BotCount && i + 1 < _island.SpawnPoints.Count; i++)
            {
                var botSpawn = _island.SpawnPoints[i + 1];
                var botGo = PrefabFactory.CreateBotPrefab();
                botGo.transform.position = botSpawn;
                var bot = botGo.GetComponent<BotAI>();
                bot.BotName = $"Bot_{i + 1}";
                bot.BotColor = Random.ColorHSV(0f, 1f, 0.5f, 1f, 0.6f, 1f);
                _bots.Add(bot);
            }

            // 4. Spawn collectibles
            SpawnCollectibles();

            // 5. Start match
            _matchTimer = MatchDuration;
            _aliveCount = TotalParticipants;
            _matchEnded = false;
            EventBus.Publish(new MatchStartedEvent { Mode = "chaos_island", ParticipantCount = TotalParticipants });
            PlayerData.Session.IsActive = true;

            // Player death -> end match
            _player.OnDeath += () => EndMatch(false);
        }

        private void SpawnCollectibles()
        {
            for (int i = 0; i < _island.SpawnPoints.Count; i++)
            {
                var sp = _island.SpawnPoints[i];
                // coins scattered
                for (int j = 0; j < 3; j++)
                {
                    var coin = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                    coin.name = "Coin";
                    coin.transform.position = sp + Random.insideUnitSphere * 8f + Vector3.up;
                    coin.transform.localScale = Vector3.one * 0.5f;
                    coin.GetComponent<MeshRenderer>().material.color = new Color(1f, 0.85f, 0.2f);
                    var col = coin.AddComponent<Collectible>();
                    col.Type = CollectibleType.Coin;
                    col.Amount = 5;
                }
            }

            // Gems
            for (int i = 0; i < 15; i++)
            {
                var gem = GameObject.CreatePrimitive(PrimitiveType.Octahedron);
                gem.name = "Gem";
                gem.transform.position = new Vector3(Random.Range(20, 180), Random.Range(5, 25), Random.Range(20, 180)) + Vector3.up;
                gem.transform.localScale = Vector3.one * 0.6f;
                gem.GetComponent<MeshRenderer>().material.color = new Color(0.3f, 0.6f, 1f);
                var col = gem.AddComponent<Collectible>();
                col.Type = CollectibleType.Gem;
                col.Amount = 1;
            }

            // Power-ups
            for (int i = 0; i < 6; i++)
            {
                var pu = GameObject.CreatePrimitive(PrimitiveType.Cube);
                pu.name = "PowerUp";
                pu.transform.position = new Vector3(Random.Range(20, 180), 3f, Random.Range(20, 180)) + Vector3.up;
                pu.transform.localScale = Vector3.one * 0.8f;
                pu.GetComponent<MeshRenderer>().material.color = new Color(0.9f, 0.3f, 0.9f);
                var col = pu.AddComponent<Collectible>();
                col.Type = CollectibleType.PowerUp;
                col.Amount = 1;
            }
        }

        private void Update()
        {
            if (_matchEnded || _player == null) return;
            _matchTimer -= Time.deltaTime;
            PlayerData.Session.TimeRemaining = _matchTimer;

            // Update alive count (player + bots still alive)
            int aliveBots = 0;
            foreach (var b in _bots) if (b != null && b.Health > 0) aliveBots++;
            _aliveCount = (_player.IsAlive ? 1 : 0) + aliveBots;

            if (_matchTimer <= 0f || !_player.IsAlive)
            {
                EndMatch(_player.IsAlive);
            }
        }

        private void EndMatch(bool survived)
        {
            if (_matchEnded) return;
            _matchEnded = true;
            PlayerData.Session.IsActive = false;

            int rank = Mathf.Max(1, TotalParticipants - _bots.FindAll(b => b != null && b.Health > 0).Count);
            if (!survived) rank = Mathf.Min(TotalParticipants, rank + 1);

            int score = PlayerData.Session.Score;
            int coinsEarned = PlayerData.Session.CoinsCollected + (survived ? 200 : 50);
            int xpEarned = score / 10 + (survived ? 100 : 20);
            int trophyChange = survived ? 30 : -10;

            PlayerData.AddXP(xpEarned);
            PlayerData.AddTrophies(trophyChange);
            PlayerData.Profile.TotalMatches++;
            if (survived) PlayerData.Profile.Wins++;

            GameManager.Instance.EndMatch(score, rank, coinsEarned, xpEarned);
        }
    }
}
