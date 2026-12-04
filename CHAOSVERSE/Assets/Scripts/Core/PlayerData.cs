using System;
using System.Collections.Generic;
using UnityEngine;

namespace Chaosverse.Core
{
    /// <summary>
    /// Persistent player progression data (coins, gems, level, unlocks, settings).
    /// </summary>
    [Serializable]
    public class PlayerProfile
    {
        public string PlayerId = "local_player";
        public string DisplayName = "TAJ KING";
        public int Level = 1;
        public int XP = 0;
        public int Coins = 12450;
        public int Gems = 250;
        public int Trophies = 45000;
        public int TotalMatches = 0;
        public int Wins = 0;
        public string CurrentCharacterId = "king";
        public string CurrentSkinId = "default";
        public List<string> UnlockedCharacters = new List<string> { "king" };
        public List<string> UnlockedSkins = new List<string> { "default" };
        public List<string> ClaimedDailyMissions = new List<string>();
        public DateTime LastDailyReset = DateTime.UtcNow;
        public SettingsData Settings = new SettingsData();
    }

    [Serializable]
    public class SettingsData
    {
        public float MusicVolume = 0.8f;
        public float SfxVolume = 0.9f;
        public bool MusicEnabled = true;
        public bool SfxEnabled = true;
        public string GraphicsQuality = "High"; // Low, Medium, High
        public string Language = "English";
    }

    [Serializable]
    public class MatchSession
    {
        public string ModeId = "chaos_island";
        public int ParticipantCount = 20;
        public int BotCount = 12;
        public float TimeRemaining = 300f;
        public int Score = 0;
        public int CoinsCollected = 0;
        public int GemsCollected = 0;
        public bool IsActive = false;

        public void StartNewMatch(string modeId, int participants, int bots)
        {
            ModeId = modeId;
            ParticipantCount = participants;
            BotCount = bots;
            TimeRemaining = 300f;
            Score = 0;
            CoinsCollected = 0;
            GemsCollected = 0;
            IsActive = true;
        }

        public void EndMatch(int finalScore, int rank, int coins, int xp)
        {
            IsActive = false;
            Score = finalScore;
        }
    }

    /// <summary>
    /// Static accessor for player data persistence (PlayerPrefs-backed JSON).
    /// </summary>
    public static class PlayerData
    {
        private const string SaveKey = "chaosverse_profile_v1";
        public static PlayerProfile Profile { get; private set; } = new PlayerProfile();
        public static MatchSession Session { get; } = new MatchSession();

        public static void Load()
        {
            if (PlayerPrefs.HasKey(SaveKey))
            {
                try
                {
                    var json = PlayerPrefs.GetString(SaveKey);
                    Profile = JsonUtility.FromJson<PlayerProfile>(json) ?? new PlayerProfile();
                }
                catch (Exception e)
                {
                    Debug.LogWarning($"[PlayerData] Load failed: {e.Message}. Using defaults.");
                    Profile = new PlayerProfile();
                }
            }
            else
            {
                Profile = new PlayerProfile();
            }
            ValidateDailyReset();
        }

        public static void Save()
        {
            try
            {
                var json = JsonUtility.ToJson(Profile);
                PlayerPrefs.SetString(SaveKey, json);
                PlayerPrefs.Save();
            }
            catch (Exception e)
            {
                Debug.LogError($"[PlayerData] Save failed: {e.Message}");
            }
        }

        private static void ValidateDailyReset()
        {
            if ((DateTime.UtcNow - Profile.LastDailyReset).TotalHours >= 24)
            {
                Profile.ClaimedDailyMissions.Clear();
                Profile.LastDailyReset = DateTime.UtcNow;
                Save();
            }
        }

        public static void AddCoins(int amount) { Profile.Coins = Mathf.Max(0, Profile.Coins + amount); }
        public static void AddGems(int amount) { Profile.Gems = Mathf.Max(0, Profile.Gems + amount); }
        public static void AddXP(int amount)
        {
            Profile.XP += amount;
            while (Profile.XP >= XPForLevel(Profile.Level))
            {
                Profile.XP -= XPForLevel(Profile.Level);
                Profile.Level++;
                EventBus.Publish(new PlayerLevelUpEvent { NewLevel = Profile.Level });
            }
        }

        public static int XPForLevel(int level) => 100 + level * 50;

        public static void AddTrophies(int amount) { Profile.Trophies = Mathf.Max(0, Profile.Trophies + amount); }

        public static void SetCharacter(string id)
        {
            if (Profile.UnlockedCharacters.Contains(id))
                Profile.CurrentCharacterId = id;
        }

        public static bool UnlockCharacter(string id, int coinCost)
        {
            if (Profile.UnlockedCharacters.Contains(id)) return false;
            if (Profile.Coins < coinCost) return false;
            Profile.Coins -= coinCost;
            Profile.UnlockedCharacters.Add(id);
            Save();
            return true;
        }

        public static bool UnlockSkin(string id, int gemCost)
        {
            if (Profile.UnlockedSkins.Contains(id)) return false;
            if (Profile.Gems < gemCost) return false;
            Profile.Gems -= gemCost;
            Profile.UnlockedSkins.Add(id);
            Save();
            return true;
        }
    }
}
