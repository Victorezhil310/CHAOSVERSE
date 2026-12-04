using System;
using System.Collections.Generic;
using UnityEngine;

namespace Chaosverse.Core
{
    /// <summary>
    /// Central game state machine. Owns high-level mode transitions.
    /// </summary>
    public enum GameState
    {
        Boot,
        MainMenu,
        ModeSelect,
        Loading,
        Playing,
        Paused,
        GameOver
    }

    public class GameManager : MonoBehaviour
    {
        public static GameManager Instance { get; private set; }

        public GameState CurrentState { get; private set; } = GameState.Boot;
        public event Action<GameState, GameState> OnStateChanged;

        [Header("Match Config")]
        public int MaxParticipants = 20;
        public int BotCount = 12;
        public float MatchDurationSeconds = 300f;

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);
        }

        public void ChangeState(GameState newState)
        {
            if (newState == CurrentState) return;
            var prev = CurrentState;
            CurrentState = newState;
            OnStateChanged?.Invoke(prev, newState);
            Debug.Log($"[GameManager] State: {prev} -> {newState}");
        }

        public void StartMatch(string modeId)
        {
            PlayerData.Session.StartNewMatch(modeId, MaxParticipants, BotCount);
            ChangeState(GameState.Loading);
            // Scene load is handled by the mode loader listening to state changes.
        }

        public void EndMatch(int finalScore, int rank, int coinsEarned, int xpEarned)
        {
            PlayerData.Session.EndMatch(finalScore, rank, coinsEarned, xpEarned);
            PlayerData.Save();
            EventBus.Publish(new GameOverEvent
            {
                FinalScore = finalScore,
                Rank = rank,
                CoinsEarned = coinsEarned,
                XPEarned = xpEarned
            });
            ChangeState(GameState.GameOver);
        }

        private void OnApplicationQuit()
        {
            PlayerData.Save();
        }
    }
}
