using UnityEngine;
using System;
using System.Collections.Generic;

namespace Chaosverse.Services
{
    /// <summary>
    /// Google AdMob integration for CHAOSVERSE.
    /// Consent (UMP) handling is included for GDPR policy compliance.
    ///
    /// Ad types: Banner, Interstitial, Rewarded Interstitial, Native Advanced, Rewarded.
    /// Production: import the Google Mobile Ads Unity plugin and uncomment SDK calls.
    /// During development, enable UseTestAds or register TestDeviceIds to avoid invalid traffic.
    /// </summary>
    public class AdMobService : MonoBehaviour
    {
        public static AdMobService Instance { get; private set; }

        // CHAOSVERSE AdMob App ID (also configured in AndroidManifest.xml)
        public const string AppId = "ca-app-pub-3286584236618316~3398661166";

        // Production Ad Unit IDs (Android)
        public const string ProdBannerId = "ca-app-pub-3286584236618316/1709727863";               // fdf
        public const string ProdRewardedInterstitialId = "ca-app-pub-3286584236618316/4279838852"; // vict
        public const string ProdNativeAdvancedId = "ca-app-pub-3286584236618316/7891992835";       // vsf
        public const string ProdRewardedId = "ca-app-pub-3286584236618316/5209777143";             // gdgx

        // Google-provided demo/test Ad Unit IDs (Android)
        public const string TestBannerId = "ca-app-pub-3940256099942544/6300978111";
        public const string TestInterstitialId = "ca-app-pub-3940256099942544/1033173712";
        public const string TestRewardedInterstitialId = "ca-app-pub-3940256099942544/5354046379";
        public const string TestNativeAdvancedId = "ca-app-pub-3940256099942544/2247696110";
        public const string TestRewardedId = "ca-app-pub-3940256099942544/5224354917";

        [Header("Ad Unit IDs")]
        public string BannerAdUnitId = ProdBannerId;
        public string InterstitialAdUnitId = TestInterstitialId;
        public string RewardedInterstitialAdUnitId = ProdRewardedInterstitialId;
        public string NativeAdvancedAdUnitId = ProdNativeAdvancedId;
        public string RewardedAdUnitId = ProdRewardedId;

        [Header("Test Mode & Devices")]
        [Tooltip("When enabled, Google demo ad unit IDs are used instead of production IDs.")]
        public bool UseTestAds = false;
        [Tooltip("Register physical test device IDs from logcat before clicking live ads.")]
        public List<string> TestDeviceIds = new List<string>();

        [Header("Consent")]
        public bool ConsentRequired = true;

        private bool _consentGranted;
        private bool _interstitialReady;
        private bool _rewardedInterstitialReady;
        private bool _nativeAdvancedReady;
        private bool _rewardedReady;
        private Action _onRewarded;

        public string ActiveBannerAdUnitId => UseTestAds ? TestBannerId : BannerAdUnitId;
        public string ActiveInterstitialAdUnitId => UseTestAds ? TestInterstitialId : InterstitialAdUnitId;
        public string ActiveRewardedInterstitialAdUnitId => UseTestAds ? TestRewardedInterstitialId : RewardedInterstitialAdUnitId;
        public string ActiveNativeAdvancedAdUnitId => UseTestAds ? TestNativeAdvancedId : NativeAdvancedAdUnitId;
        public string ActiveRewardedAdUnitId => UseTestAds ? TestRewardedId : RewardedAdUnitId;

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);
        }

        private void Start()
        {
            ConfigureTestDevices(TestDeviceIds);
            // Real: MobileAds.Initialize(initStatus => { ... });
            Debug.Log($"[AdMob] Initialized for App ID {AppId} (UseTestAds={UseTestAds}). GDPR consent flow will trigger.");
            RequestConsent();
        }

        /// <summary>
        /// Programmatically register test devices via RequestConfiguration.
        /// Remember to clear test device IDs or remove test-only overrides before release if needed.
        /// </summary>
        public void ConfigureTestDevices(List<string> testDeviceIds)
        {
            if (testDeviceIds == null || testDeviceIds.Count == 0) return;
            // Real:
            // RequestConfiguration requestConfiguration = new RequestConfiguration
            // {
            //     TestDeviceIds = testDeviceIds
            // };
            // MobileAds.SetRequestConfiguration(requestConfiguration);
            Debug.Log($"[AdMob] Registered {testDeviceIds.Count} test device ID(s).");
        }

        /// <summary>
        /// User Messaging Platform (UMP) consent flow for GDPR.
        /// </summary>
        public void RequestConsent()
        {
            // Real: ConsentInformation.Update(request, OnConsentInfoUpdated);
            // For dev, auto-grant consent.
            _consentGranted = true;
            Debug.Log("[AdMob.Consent] Consent granted (dev mode).");
            LoadAds();
        }

        public void ResetConsent()
        {
            // Real: ConsentInformation.Reset();
            _consentGranted = false;
        }

        private void LoadAds()
        {
            if (!_consentGranted) return;
            LoadBanner();
            LoadInterstitial();
            LoadRewardedInterstitial();
            LoadNativeAdvanced();
            LoadRewarded();
        }

        public void LoadBanner()
        {
            // Real: bannerView = new BannerView(ActiveBannerAdUnitId, AdSize.Banner, AdPosition.Bottom);
            //       bannerView.LoadAd(new AdRequest());
            Debug.Log($"[AdMob] Banner loaded ({ActiveBannerAdUnitId}).");
        }

        public void ShowBanner()
        {
            if (!_consentGranted) return;
            // Real: bannerView.Show();
            Debug.Log($"[AdMob] Banner shown ({ActiveBannerAdUnitId}).");
        }

        public void HideBanner()
        {
            // Real: bannerView.Hide();
        }

        public void LoadInterstitial()
        {
            // Real: InterstitialAd.Load(ActiveInterstitialAdUnitId, new AdRequest(), (ad, error) => _interstitialReady = ad != null);
            _interstitialReady = true;
            Debug.Log($"[AdMob] Interstitial loaded ({ActiveInterstitialAdUnitId}).");
        }

        public void ShowInterstitial(Action onClosed = null)
        {
            if (!_consentGranted || !_interstitialReady) { onClosed?.Invoke(); return; }
            // Real: interstitialAd.Show(); ad.OnAdFullScreenContentClosed += onClosed;
            Debug.Log($"[AdMob] Interstitial shown ({ActiveInterstitialAdUnitId}).");
            _interstitialReady = false;
            onClosed?.Invoke();
            LoadInterstitial();
        }

        public void LoadRewardedInterstitial()
        {
            // Real: RewardedInterstitialAd.Load(ActiveRewardedInterstitialAdUnitId, new AdRequest(), (ad, error) => _rewardedInterstitialReady = ad != null);
            _rewardedInterstitialReady = true;
            Debug.Log($"[AdMob] Rewarded Interstitial loaded ({ActiveRewardedInterstitialAdUnitId}).");
        }

        public void ShowRewardedInterstitial(Action onReward, Action onClosed = null)
        {
            if (!_consentGranted || !_rewardedInterstitialReady) { onClosed?.Invoke(); return; }
            // Real: rewardedInterstitialAd.Show((reward) => { onReward?.Invoke(); });
            Debug.Log($"[AdMob] Rewarded Interstitial shown ({ActiveRewardedInterstitialAdUnitId}) — granting reward.");
            _rewardedInterstitialReady = false;
            onReward?.Invoke();
            onClosed?.Invoke();
            LoadRewardedInterstitial();
        }

        public void LoadNativeAdvanced()
        {
            // Real: AdLoader adLoader = new AdLoader.Builder(ActiveNativeAdvancedAdUnitId).ForNativeAd().Build();
            //       adLoader.LoadAd(new AdRequest());
            _nativeAdvancedReady = true;
            Debug.Log($"[AdMob] Native Advanced loaded ({ActiveNativeAdvancedAdUnitId}).");
        }

        public void ShowNativeAdvanced()
        {
            if (!_consentGranted || !_nativeAdvancedReady) return;
            Debug.Log($"[AdMob] Native Advanced ready/displayed ({ActiveNativeAdvancedAdUnitId}).");
        }

        public void LoadRewarded()
        {
            // Real: RewardedAd.Load(ActiveRewardedAdUnitId, new AdRequest(), (ad, error) => _rewardedReady = ad != null);
            _rewardedReady = true;
            Debug.Log($"[AdMob] Rewarded ad loaded ({ActiveRewardedAdUnitId}).");
        }

        public void ShowRewarded(Action onReward)
        {
            if (!_consentGranted || !_rewardedReady) { onReward?.Invoke(); return; }
            _onRewarded = onReward;
            // Real: rewardedAd.Show((reward) => { onReward?.Invoke(); });
            Debug.Log($"[AdMob] Rewarded ad shown ({ActiveRewardedAdUnitId}) — granting reward.");
            _rewardedReady = false;
            _onRewarded?.Invoke();
            LoadRewarded();
        }

        public bool IsRewardedReady => _rewardedReady && _consentGranted;
        public bool IsRewardedInterstitialReady => _rewardedInterstitialReady && _consentGranted;
        public bool IsNativeAdvancedReady => _nativeAdvancedReady && _consentGranted;
    }
}
