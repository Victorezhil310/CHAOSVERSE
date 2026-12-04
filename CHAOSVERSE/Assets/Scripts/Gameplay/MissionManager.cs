using System;
using System.Collections.Generic;
using UnityEngine;
using Chaosverse.Core;

namespace Chaosverse.Gameplay
{
    public enum MissionType { CollectCoins, CollectGems, SurviveTime, EliminateBots, FindSecrets }

    [Serializable]
    public class Mission
    {
        public string Id;
        public string Title;
        public string Description;
        public MissionType Type;
        public int Target;
        public int Progress;
        public int RewardCoins;
        public int RewardXP;
        public bool IsClaimed;
        public bool IsDaily;
    }

    /// <summary>
    /// Generates and tracks daily/weekly/event missions.
    /// </summary>
    public class MissionManager : MonoBehaviour
    {
        public static MissionManager Instance { get; private set; }

        public List<Mission> ActiveMissions { get; } = new List<Mission>();

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
        }

        private void Start()
        {
            GenerateMissions();
        }

        public void GenerateMissions()
        {
            ActiveMissions.Clear();
            // Daily missions
            ActiveMissions.Add(new Mission
            {
                Id = "daily_play",
                Title = "Play 3 Matches",
                Description = "Complete 3 matches in any mode",
                Type = MissionType.SurviveTime,
                Target = 3,
                Progress = PlayerData.Profile.TotalMatches,
                RewardCoins = 500,
                RewardXP = 100,
                IsDaily = true
            });
            ActiveMissions.Add(new Mission
            {
                Id = "daily_coins",
                Title = "Collect 200 Coins",
                Description = "Collect 200 coins during matches",
                Type = MissionType.CollectCoins,
                Target = 200,
                Progress = 0,
                RewardCoins = 300,
                RewardXP = 80,
                IsDaily = true
            });

            // Weekly missions
            ActiveMissions.Add(new Mission
            {
                Id = "weekly_wins",
                Title = "Win 5 Matches",
                Description = "Achieve victory in 5 matches",
                Type = MissionType.EliminateBots,
                Target = 5,
                Progress = PlayerData.Profile.Wins,
                RewardCoins = 2000,
                RewardXP = 400,
                IsDaily = false
            });
        }

        public void ReportProgress(MissionType type, int amount = 1)
        {
            foreach (var m in ActiveMissions)
            {
                if (m.Type == type && !m.IsClaimed)
                {
                    m.Progress = Mathf.Min(m.Target, m.Progress + amount);
                }
            }
        }

        public bool ClaimMission(string id)
        {
            var m = ActiveMissions.Find(x => x.Id == id);
            if (m == null || m.IsClaimed || m.Progress < m.Target) return false;
            m.IsClaimed = true;
            PlayerData.AddCoins(m.RewardCoins);
            PlayerData.AddXP(m.RewardXP);
            PlayerData.Profile.ClaimedDailyMissions.Add(id);
            PlayerData.Save();
            EventBus.Publish(new MissionCompletedEvent
            {
                MissionId = id,
                RewardCoins = m.RewardCoins,
                RewardXP = m.RewardXP
            });
            return true;
        }

        public bool CanClaimAll()
        {
            foreach (var m in ActiveMissions)
                if (!m.IsClaimed && m.Progress >= m.Target) return true;
            return false;
        }

        public void ClaimAllAvailable()
        {
            foreach (var m in ActiveMissions)
                if (!m.IsClaimed && m.Progress >= m.Target) ClaimMission(m.Id);
        }
    }
}
