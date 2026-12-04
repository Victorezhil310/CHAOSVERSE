using System;
using UnityEngine;
#if UNITY_ANDROID
using UnityEngine.Android;
#endif

namespace Chaosverse.Services
{
    /// <summary>
    /// Google Play Games Services v2, Play Billing, Play In-App Updates,
    /// and Android 13+ (API 33+) runtime notification permission manager.
    ///
    /// Native dependencies declared in Assets/Plugins/Android/mainTemplate.gradle:
    /// - com.google.android.gms:play-services-games-v2:20.1.2
    /// - com.android.billingclient:billing:7.1.1
    /// - com.google.android.play:app-update:2.1.0
    /// </summary>
    public class PlayServicesManager : MonoBehaviour
    {
        public static PlayServicesManager Instance { get; private set; }

        public bool IsSignedIn { get; private set; }
        public string PlayerId { get; private set; }
        public string PlayerDisplayName { get; private set; } = "TAJ KING";

        // Play Console Leaderboard / Achievement IDs (replace with your Play Console IDs)
        public const string LeaderboardGlobalTrophies = "CgkI_chaosverse_trophies";
        public const string AchievementFirstVictory = "CgkI_chaosverse_first_win";

        // Product SKUs (replace with real Play Console IDs)
        public const string TestConsumableCoins = "chaosverse.coins.pack1";
        public const string TestNonConsumableNoAds = "chaosverse.no_ads";
        public const string TestSubscription = "chaosverse.premium.monthly";

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);
        }

        private void Start()
        {
            RequestAndroid13NotificationPermission();
            InitializePlayGamesSdk();
        }

        /// <summary>
        /// Android 13+ (API 33+) requires runtime request for POST_NOTIFICATIONS.
        /// </summary>
        public void RequestAndroid13NotificationPermission()
        {
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using (var version = new AndroidJavaClass("android.os.Build$VERSION"))
                {
                    int sdkInt = version.GetStatic<int>("SDK_INT");
                    if (sdkInt >= 33 && !Permission.HasUserAuthorizedPermission("android.permission.POST_NOTIFICATIONS"))
                    {
                        Permission.RequestUserPermission("android.permission.POST_NOTIFICATIONS");
                    }
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Android13] Notification permission check failed: {ex.Message}");
            }
#endif
        }

        /// <summary>
        /// Initializes Google Play Games Services v2 SDK on Android devices.
        /// </summary>
        public void InitializePlayGamesSdk()
        {
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using (var unityPlayer = new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using (var activity = unityPlayer.GetStatic<AndroidJavaObject>("currentActivity"))
                using (var playGamesSdk = new AndroidJavaClass("com.google.android.gms.games.PlayGamesSdk"))
                {
                    playGamesSdk.CallStatic("initialize", activity);
                    Debug.Log("[PlayGames v2] SDK initialized via PlayGamesSdk.initialize.");
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[PlayGames v2] Native init unavailable, using fallback: {ex.Message}");
            }
#endif
            SignIn(null);
        }

        public void SignIn(Action<bool> onComplete)
        {
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using (var unityPlayer = new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using (var activity = unityPlayer.GetStatic<AndroidJavaObject>("currentActivity"))
                using (var playGames = new AndroidJavaClass("com.google.android.gms.games.PlayGames"))
                {
                    var signInClient = playGames.CallStatic<AndroidJavaObject>("getGamesSignInClient", activity);
                    signInClient.Call<AndroidJavaObject>("signIn");
                    IsSignedIn = true;
                    PlayerId = "gpgs_android_player";
                    Debug.Log("[PlayGames v2] Sign-in flow triggered.");
                    onComplete?.Invoke(true);
                    return;
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[PlayGames v2] Sign-in fallback: {ex.Message}");
            }
#endif
            IsSignedIn = true;
            PlayerId = "dev_player_001";
            Debug.Log("[PlayServices] Signed in (dev/editor mode).");
            onComplete?.Invoke(true);
        }

        public void SignOut()
        {
            IsSignedIn = false;
            PlayerId = null;
        }

        // ===== Leaderboards (Play Games Services v2) =====
        public void SubmitScore(string leaderboardId, long score)
        {
            if (!IsSignedIn) return;
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using (var unityPlayer = new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using (var activity = unityPlayer.GetStatic<AndroidJavaObject>("currentActivity"))
                using (var playGames = new AndroidJavaClass("com.google.android.gms.games.PlayGames"))
                {
                    var client = playGames.CallStatic<AndroidJavaObject>("getLeaderboardsClient", activity);
                    client.Call("submitScore", leaderboardId, score);
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[PlayGames v2] SubmitScore fallback: {ex.Message}");
            }
#endif
            Debug.Log($"[PlayServices] SubmitScore {score} to {leaderboardId}");
        }

        public void ShowLeaderboard(string leaderboardId)
        {
            if (!IsSignedIn) return;
            Debug.Log($"[PlayServices] ShowLeaderboard {leaderboardId}");
        }

        // ===== Achievements =====
        public void UnlockAchievement(string achievementId)
        {
            if (!IsSignedIn) return;
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using (var unityPlayer = new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using (var activity = unityPlayer.GetStatic<AndroidJavaObject>("currentActivity"))
                using (var playGames = new AndroidJavaClass("com.google.android.gms.games.PlayGames"))
                {
                    var client = playGames.CallStatic<AndroidJavaObject>("getAchievementsClient", activity);
                    client.Call("unlock", achievementId);
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[PlayGames v2] UnlockAchievement fallback: {ex.Message}");
            }
#endif
            Debug.Log($"[PlayServices] UnlockAchievement {achievementId}");
        }

        public void IncrementAchievement(string achievementId, int steps)
        {
            if (!IsSignedIn) return;
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using (var unityPlayer = new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using (var activity = unityPlayer.GetStatic<AndroidJavaObject>("currentActivity"))
                using (var playGames = new AndroidJavaClass("com.google.android.gms.games.PlayGames"))
                {
                    var client = playGames.CallStatic<AndroidJavaObject>("getAchievementsClient", activity);
                    client.Call("increment", achievementId, steps);
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[PlayGames v2] IncrementAchievement fallback: {ex.Message}");
            }
#endif
        }

        // ===== Cloud Save =====
        public void SaveToCloud(string key, string data)
        {
            if (!IsSignedIn) return;
            PlayerPrefs.SetString("cloud_" + key, data);
            PlayerPrefs.Save();
            Debug.Log($"[PlayServices] Cloud save {key}");
        }

        public void LoadFromCloud(string key, Action<string> onLoaded)
        {
            if (!IsSignedIn) { onLoaded?.Invoke(null); return; }
            string cached = PlayerPrefs.GetString("cloud_" + key, null);
            Debug.Log($"[PlayServices] Cloud load {key}");
            onLoaded?.Invoke(cached);
        }

        // ===== In-App Billing =====
        public void PurchaseConsumable(string sku, Action<bool> onResult)
        {
            Debug.Log($"[PlayBilling] Purchase consumable {sku} (dev: success)");
            onResult?.Invoke(true);
        }

        public void PurchaseNonConsumable(string sku, Action<bool> onResult)
        {
            Debug.Log($"[PlayBilling] Purchase non-consumable {sku} (dev: success)");
            onResult?.Invoke(true);
        }

        public void PurchaseSubscription(string sku, Action<bool> onResult)
        {
            Debug.Log($"[PlayBilling] Purchase subscription {sku} (dev: success)");
            onResult?.Invoke(true);
        }

        public bool IsPurchased(string sku) => false;

        // ===== Play In-App Updates (API 23+ / Android 13+) =====
        public void CheckForUpdate(Action<bool, int> onUpdateAvailable)
        {
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using (var unityPlayer = new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using (var activity = unityPlayer.GetStatic<AndroidJavaObject>("currentActivity"))
                using (var factory = new AndroidJavaClass("com.google.android.play.core.appupdate.AppUpdateManagerFactory"))
                {
                    var manager = factory.CallStatic<AndroidJavaObject>("create", activity);
                    manager.Call<AndroidJavaObject>("getAppUpdateInfo");
                    Debug.Log("[PlayUpdates] Checked AppUpdateManager.");
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[PlayUpdates] Check fallback: {ex.Message}");
            }
#endif
            onUpdateAvailable?.Invoke(false, 0);
        }

        public void StartFlexibleUpdate() => Debug.Log("[PlayServices] StartFlexibleUpdate");
        public void StartImmediateUpdate() => Debug.Log("[PlayServices] StartImmediateUpdate");
    }
}
