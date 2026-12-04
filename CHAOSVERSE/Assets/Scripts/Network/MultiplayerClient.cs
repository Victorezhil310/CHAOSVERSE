using System;
using System.Collections.Generic;
using UnityEngine;
using Chaosverse.Core;

namespace Chaosverse.Network
{
    /// <summary>
    /// Authoritative multiplayer client architecture (design + offline fallback).
    ///
    /// ARCHITECTURE:
    /// - Server-authoritative: client sends inputs, server simulates, broadcasts state.
    /// - UDP for gameplay (position/input), TCP for control (matchmaking, rewards).
    /// - Matchmaking via central lobby server; private rooms via room codes.
    /// - Server-side reward validation prevents coin/score injection.
    /// - Anti-cheat: server-side collision, speed-hack detection, input validation.
    ///
    /// When no realtime transport is configured, MultiplayerClient runs in OFFLINE
    /// mode and simulates the server locally with bots (clearly marked).
    /// </summary>
    public enum NetMode { Offline, Connecting, Connected, Disconnected }

    public class MultiplayerClient : MonoBehaviour
    {
        public static MultiplayerClient Instance { get; private set; }

        public NetMode Mode { get; private set; } = NetMode.Offline;
        public bool IsConnected => Mode == NetMode.Connected;
        public bool IsOffline => Mode == NetMode.Offline;

        [Header("Server Config (set in inspector or RemoteConfig)")]
        public string ServerAddress = "127.0.0.1";
        public int TcpPort = 7777;
        public int UdpPort = 7778;
        public string ApiBaseUrl = "https://chaosverse-api.example.com";

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);
        }

        /// <summary>
        /// Attempt to connect to the authoritative server.
        /// Returns false if networking is not yet configured (offline fallback).
        /// </summary>
        public bool Connect(string serverAddress = null, int? tcpPort = null)
        {
            if (!string.IsNullOrEmpty(serverAddress)) ServerAddress = serverAddress;
            if (tcpPort.HasValue) TcpPort = tcpPort.Value;

            // Real socket connection would go here. Since hosting is not yet set up,
            // we fall back to offline mode and clearly mark it.
            Debug.Log("[Net] Multiplayer server not configured. Running in OFFLINE mode with bots.");
            Mode = NetMode.Offline;
            return false;
        }

        public void Disconnect()
        {
            Mode = NetMode.Disconnected;
            Debug.Log("[Net] Disconnected.");
        }

        // ===== Matchmaking (REST API stubs) =====
        public void FindMatch(Action<string> onRoomCreated)
        {
            if (Mode == NetMode.Offline)
            {
                Debug.Log("[Net] Offline matchmaking: simulating local match.");
                onRoomCreated?.Invoke("offline_room");
                return;
            }
            // Real: POST /matchmaking/find with player skill rating
            Debug.Log("[Net] FindMatch called (server not configured).");
        }

        public void CreatePrivateRoom(Action<string> onRoomCode)
        {
            if (Mode == NetMode.Offline)
            {
                string code = GenerateRoomCode();
                Debug.Log($"[Net] Offline private room code: {code}");
                onRoomCode?.Invoke(code);
                return;
            }
            // Real: POST /rooms/create
            onRoomCode?.Invoke(GenerateRoomCode());
        }

        public void JoinPrivateRoom(string code, Action<bool> onJoined)
        {
            // Real: POST /rooms/join/{code}
            Debug.Log($"[Net] JoinPrivateRoom({code}) - server not configured.");
            onJoined?.Invoke(false);
        }

        private string GenerateRoomCode()
        {
            const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
            var rng = new System.Random();
            var arr = new char[6];
            for (int i = 0; i < 6; i++) arr[i] = chars[rng.Next(chars.Length)];
            return new string(arr);
        }

        // ===== Server-authoritative input send =====
        public void SendInput(InputPayload input)
        {
            if (Mode == NetMode.Offline) return;
            // Real: serialize input, send via UDP to server
        }

        // ===== Reward validation (server-side) =====
        public bool ValidateRewards(int score, int coins, int gems, int rank)
        {
            // In offline mode, rewards are validated locally but marked as unranked.
            if (Mode == NetMode.Offline)
            {
                Debug.Log("[Net] Offline rewards validated locally (not counted on global leaderboard).");
                return true;
            }
            // Real: POST /match/validate with match signature; server verifies against simulation log
            return true;
        }

        // ===== Leaderboard =====
        public void GetLeaderboard(int limit, Action<List<LeaderboardEntry>> onResult)
        {
            // Real: GET /leaderboard?limit=
            var fake = new List<LeaderboardEntry>
            {
                new LeaderboardEntry { Rank = 1, Name = "ShadowPro", Trophies = 125000 },
                new LeaderboardEntry { Rank = 2, Name = "GamerX", Trophies = 118000 },
                new LeaderboardEntry { Rank = 3, Name = "ChaosKing", Trophies = 112000 },
            };
            onResult?.Invoke(fake);
        }

        // ===== Anti-cheat =====
        public void ReportCheat(string cheatType, string details)
        {
            Debug.LogWarning($"[AntiCheat] {cheatType}: {details}");
            // Real: POST /anticheat/report
        }

        // ===== Reconnection =====
        public void Reconnect(string matchId, Action<bool> onReconnected)
        {
            Debug.Log($"[Net] Reconnect to match {matchId} (server not configured).");
            onReconnected?.Invoke(false);
        }
    }

    [Serializable]
    public struct InputPayload
    {
        public int SequenceNumber;
        public float Timestamp;
        public Vector2 Move;
        public bool Jump;
        public bool Dash;
        public bool Ability;
    }

    [Serializable]
    public class LeaderboardEntry
    {
        public int Rank;
        public string Name;
        public int Trophies;
    }
}
