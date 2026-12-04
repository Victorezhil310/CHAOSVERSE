using System;
using System.Collections.Generic;
using UnityEngine;

namespace Chaosverse.Core
{
    /// <summary>
    /// Lightweight event bus for decoupled game-wide communication.
    /// </summary>
    public static class EventBus
    {
        private static readonly Dictionary<Type, Delegate> _handlers = new Dictionary<Type, Delegate>();

        public static void Subscribe<T>(Action<T> handler) where T : struct
        {
            var type = typeof(T);
            if (_handlers.TryGetValue(type, out var existing))
                _handlers[type] = Delegate.Combine(existing, handler);
            else
                _handlers[type] = handler;
        }

        public static void Unsubscribe<T>(Action<T> handler) where T : struct
        {
            var type = typeof(T);
            if (_handlers.TryGetValue(type, out var existing))
            {
                var newDelegate = Delegate.Remove(existing, handler);
                if (newDelegate == null) _handlers.Remove(type);
                else _handlers[type] = newDelegate;
            }
        }

        public static void Publish<T>(T evt) where T : struct
        {
            if (_handlers.TryGetValue(typeof(T), out var handler))
                (handler as Action<T>)?.Invoke(evt);
        }

        public static void Clear() => _handlers.Clear();
    }

    // ===== Core game events =====
    public struct CoinCollectedEvent { public int Amount; public Vector3 Position; }
    public struct GemCollectedEvent { public int Amount; public Vector3 Position; }
    public struct MissionCompletedEvent { public string MissionId; public int RewardCoins; public int RewardXP; }
    public struct PlayerDiedEvent { public string KillerName; public float SurvivalTime; }
    public struct GameOverEvent { public int FinalScore; public int Rank; public int CoinsEarned; public int XPEarned; }
    public struct PowerUpActivatedEvent { public string PowerUpId; public float Duration; }
    public struct EnvironmentalEventTriggeredEvent { public string EventId; public string EventName; }
    public struct PlayerLevelUpEvent { public int NewLevel; }
    public struct MatchStartedEvent { public string Mode; public int ParticipantCount; }
}
