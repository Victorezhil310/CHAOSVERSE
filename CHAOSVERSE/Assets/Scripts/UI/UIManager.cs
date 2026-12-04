using System;
using System.Collections;
using UnityEngine;
using UnityEngine.UI;
using TMPro;
using Chaosverse.Core;
using Chaosverse.Services;

namespace Chaosverse.UI
{
    /// <summary>
    /// Main UI controller matching all 11 screens of the CHAOSVERSE mockup:
    /// Splash, Main Menu, Game Modes, In-Game HUD, Impostor Mode, Character,
    /// Shop (+ Watch Ad), Missions, Leaderboard, Settings, and Victory.
    /// </summary>
    public class UIManager : MonoBehaviour
    {
        public static UIManager Instance { get; private set; }

        private Canvas _canvas;
        private GameObject _currentScreen;
        private GameObject _hud;
        private string _shopTab = "Characters";
        private string _charTab = "Skins";
        private string _leaderboardTab = "Global";

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);
            BuildCanvas();
        }

        private void Start()
        {
            PlayerData.Load();
            EventBus.Subscribe<GameOverEvent>(OnGameOver);
            StartCoroutine(ShowSplashThenMenu());
        }

        private void OnDestroy()
        {
            EventBus.Unsubscribe<GameOverEvent>(OnGameOver);
        }

        private void OnGameOver(GameOverEvent evt)
        {
            FirebaseService.Instance?.LogMatchComplete(PlayerData.Session.ModeId, evt.Rank, evt.FinalScore);
            FirebaseService.Instance?.SyncLeaderboardScore(PlayerData.Profile.PlayerId, PlayerData.Profile.DisplayName, PlayerData.Profile.Trophies);
            PlayServicesManager.Instance?.SubmitScore(PlayServicesManager.LeaderboardGlobalTrophies, PlayerData.Profile.Trophies);
            ShowVictory(evt.Rank, evt.CoinsEarned, evt.XPEarned);
        }

        private void BuildCanvas()
        {
            var canvasGo = new GameObject("Canvas");
            canvasGo.transform.SetParent(transform, false);
            _canvas = canvasGo.AddComponent<Canvas>();
            _canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            _canvas.sortingOrder = 10;
            var scaler = canvasGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1080, 1920);
            scaler.matchWidthOrHeight = 0.5f;
            canvasGo.AddComponent<GraphicRaycaster>();

            if (FindObjectOfType<UnityEngine.EventSystems.EventSystem>() == null)
            {
                var es = new GameObject("EventSystem");
                es.AddComponent<UnityEngine.EventSystems.EventSystem>();
                es.AddComponent<UnityEngine.EventSystems.StandaloneInputModule>();
            }
        }

        private void ClearScreen()
        {
            if (_currentScreen != null) Destroy(_currentScreen);
        }

        private static void SetAnchors(Component c, float xMin, float yMin, float xMax, float yMax)
        {
            var rt = c.GetComponent<RectTransform>();
            rt.anchorMin = new Vector2(xMin, yMin);
            rt.anchorMax = new Vector2(xMax, yMax);
            rt.offsetMin = Vector2.zero;
            rt.offsetMax = Vector2.zero;
        }

        private IEnumerator ShowSplashThenMenu()
        {
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "Splash", Vector2.zero, Vector2.one, UIFactory.DarkPurple);
            UIFactory.CreateText(_currentScreen.transform, "CHAOSVERSE", 96, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.68f), new Vector2(1, 0.88f));
            UIFactory.CreateText(_currentScreen.transform, "PLAY • EXPLORE • SURVIVE", 28, TextAnchor.MiddleCenter, new Color(0.75f, 0.85f, 1f), new Vector2(0, 0.61f), new Vector2(1, 0.67f));

            var barBg = UIFactory.CreatePanel(_currentScreen.transform, "LoadBg", new Vector2(0.15f, 0.14f), new Vector2(0.85f, 0.19f), new Color(0, 0, 0, 0.55f));
            var barFill = UIFactory.CreatePanel(barBg.transform, "LoadFill", Vector2.zero, new Vector2(0.1f, 1f), UIFactory.AccentGold);
            var loadTxt = UIFactory.CreateText(_currentScreen.transform, "Loading... 10%", 24, TextAnchor.MiddleCenter, Color.white, new Vector2(0.15f, 0.19f), new Vector2(0.85f, 0.24f));

            float t = 0f;
            while (t < 1.2f)
            {
                t += Time.deltaTime;
                float pct = Mathf.Clamp01(t / 1.2f);
                barFill.GetComponent<RectTransform>().anchorMax = new Vector2(pct, 1f);
                loadTxt.text = $"Loading... {Mathf.RoundToInt(pct * 100f)}%";
                yield return null;
            }
            ShowMainMenu();
        }

        public void ShowMainMenu()
        {
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "MainMenu", Vector2.zero, Vector2.one, UIFactory.DarkPurple);

            var title = UIFactory.CreateText(_currentScreen.transform, "CHAOSVERSE", 96, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.7f), new Vector2(1, 0.9f));
            title.fontStyle = FontStyles.Bold;
            UIFactory.CreateText(_currentScreen.transform, "PLAY • EXPLORE • SURVIVE", 28, TextAnchor.MiddleCenter, new Color(0.7f, 0.8f, 1f), new Vector2(0, 0.63f), new Vector2(1, 0.68f));

            var statsBar = UIFactory.CreatePanel(_currentScreen.transform, "StatsBar", new Vector2(0, 0.92f), new Vector2(1, 1f), new Color(0, 0, 0, 0.4f));
            UIFactory.CreateText(statsBar.transform, $"{PlayerData.Profile.DisplayName}\nLv.{PlayerData.Profile.Level}", 20, TextAnchor.MiddleLeft, Color.white, new Vector2(0.03f, 0), new Vector2(0.35f, 1));
            UIFactory.CreateText(statsBar.transform, $"🪙 {PlayerData.Profile.Coins:N0}", 24, TextAnchor.MiddleRight, UIFactory.AccentGold, new Vector2(0.5f, 0), new Vector2(0.78f, 1));
            UIFactory.CreateText(statsBar.transform, $"💎 {PlayerData.Profile.Gems:N0}", 24, TextAnchor.MiddleRight, new Color(0.3f, 0.7f, 1f), new Vector2(0.78f, 0), new Vector2(0.97f, 1));

            float btnY = 0.55f;
            CreateMenuButton("PLAY", UIFactory.AccentGold, btnY, ShowModeSelect);
            CreateMenuButton("MULTIPLAYER", new Color(0.2f, 0.4f, 0.9f), btnY - 0.08f, ShowMultiplayer);
            CreateMenuButton("OFFLINE MODE", new Color(0.2f, 0.7f, 0.3f), btnY - 0.16f, () => StartChaosIsland(true));

            var navBar = UIFactory.CreatePanel(_currentScreen.transform, "NavBar", new Vector2(0, 0), new Vector2(1, 0.12f), new Color(0, 0, 0, 0.6f));
            CreateNavButton(navBar.transform, "Shop", 0f, ShowShop);
            CreateNavButton(navBar.transform, "Heroes", 0.2f, ShowCharacter);
            CreateNavButton(navBar.transform, "Missions", 0.4f, ShowMissions);
            CreateNavButton(navBar.transform, "Ranking", 0.6f, ShowLeaderboard);
            CreateNavButton(navBar.transform, "More", 0.8f, ShowSettings);

            AdMobService.Instance?.ShowBanner();
        }

        private void CreateMenuButton(string label, Color bg, float y, Action onClick)
        {
            var btn = UIFactory.CreateButton(_currentScreen.transform, label, onClick, bg, 36);
            SetAnchors(btn, 0.15f, y, 0.85f, y + 0.06f);
        }

        private void CreateNavButton(Transform parent, string label, float x, Action onClick)
        {
            var btn = UIFactory.CreateButton(parent, label, onClick, new Color(0.2f, 0.25f, 0.4f), 18);
            SetAnchors(btn, x, 0.1f, x + 0.2f, 0.9f);
        }

        public void ShowModeSelect()
        {
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "ModeSelect", Vector2.zero, Vector2.one, UIFactory.DarkPurple);
            UIFactory.CreateText(_currentScreen.transform, "GAME MODES", 48, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.88f), new Vector2(1, 0.96f));

            CreateModeButton("CHAOS ISLAND", "Survive & Explore", new Color(0.1f, 0.6f, 0.9f), 0.78f, () => StartChaosIsland(false));
            CreateModeButton("MASKED", "Find the Impostor", new Color(0.7f, 0.1f, 0.4f), 0.66f, ShowImpostorMode);
            CreateModeButton("WORMVERSE", "Grow & Compete", new Color(0.9f, 0.6f, 0.2f), 0.54f, () => ShowComingSoon("WORMVERSE"));
            CreateModeButton("GLITCH RACE", "Beat the Obstacles", new Color(0.2f, 0.5f, 0.8f), 0.42f, () => ShowComingSoon("GLITCH RACE"));
            CreateModeButton("MONSTER ARENA", "Battle & Evolve", new Color(0.8f, 0.2f, 0.2f), 0.30f, () => ShowComingSoon("MONSTER ARENA"));
            CreateModeButton("TREASURE HUNT", "Find Hidden Treasures", new Color(0.8f, 0.6f, 0.1f), 0.18f, () => ShowComingSoon("TREASURE HUNT"));

            CreateBackButton(ShowMainMenu);
        }

        private void CreateModeButton(string title, string desc, Color bg, float y, Action onClick)
        {
            var btn = UIFactory.CreateButton(_currentScreen.transform, title, onClick, bg, 28);
            SetAnchors(btn, 0.08f, y, 0.92f, y + 0.1f);
            UIFactory.CreateText(btn.transform, desc, 16, TextAnchor.MiddleCenter, new Color(0.9f, 0.9f, 0.9f), new Vector2(0, 0), new Vector2(1, 0.4f));
        }

        public void ShowImpostorMode()
        {
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "ImpostorMode", Vector2.zero, Vector2.one, UIFactory.DarkPurple);
            UIFactory.CreateText(_currentScreen.transform, "IMPOSTOR MODE", 46, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.88f), new Vector2(1, 0.96f));
            UIFactory.CreateText(_currentScreen.transform, "Find the Impostor!", 26, TextAnchor.MiddleCenter, new Color(0.85f, 0.9f, 1f), new Vector2(0, 0.82f), new Vector2(1, 0.88f));

            UIFactory.CreateText(_currentScreen.transform, "?", 110, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0.35f, 0.58f), new Vector2(0.65f, 0.78f));

            var taskBox = UIFactory.CreatePanel(_currentScreen.transform, "TasksBox", new Vector2(0.12f, 0.26f), new Vector2(0.88f, 0.52f), new Color(0.12f, 0.16f, 0.35f, 0.95f));
            UIFactory.CreateText(taskBox.transform, "Tasks:\n\n• Fix the Reactor\n• Download Data\n• Report Suspicious", 24, TextAnchor.MiddleLeft, Color.white, new Vector2(0.08f, 0.08f), new Vector2(0.92f, 0.92f));

            var startBtn = UIFactory.CreateButton(_currentScreen.transform, "START", () => StartChaosIsland(true), new Color(0.9f, 0.2f, 0.2f), 32);
            SetAnchors(startBtn, 0.22f, 0.12f, 0.78f, 0.21f);
            CreateBackButton(ShowModeSelect);
        }

        private void StartChaosIsland(bool offline)
        {
            GameManager.Instance.StartMatch("chaos_island");
            var matchGo = new GameObject("ChaosIslandMatch");
            matchGo.AddComponent<Chaosverse.Modes.ChaosIslandMatch>();
            GameManager.Instance.ChangeState(GameState.Playing);
            ShowHUD();
        }

        private void ShowComingSoon(string mode)
        {
            var popup = UIFactory.CreatePanel(_currentScreen.transform, "ComingSoon", new Vector2(0.2f, 0.4f), new Vector2(0.8f, 0.6f), new Color(0, 0, 0, 0.9f));
            UIFactory.CreateText(popup.transform, $"{mode}\nPlayable in Web Build!\nLaunching Chaos Island...", 26, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0.05f, 0.3f), new Vector2(0.95f, 0.95f));
            var btn = UIFactory.CreateButton(popup.transform, "OK", () => Destroy(popup), UIFactory.AccentGold, 24);
            SetAnchors(btn, 0.3f, 0.05f, 0.7f, 0.25f);
        }

        private void ShowMultiplayer()
        {
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "Multiplayer", Vector2.zero, Vector2.one, UIFactory.DarkPurple);
            UIFactory.CreateText(_currentScreen.transform, "MULTIPLAYER", 48, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.85f), new Vector2(1, 0.95f));
            UIFactory.CreateText(_currentScreen.transform,
                "Real authoritative multiplayer is pending server hosting.\nPlay OFFLINE MODE with intelligent bots now.\nMultiplayer will use: Matchmaking, Private Rooms,\nServer-side validation, Anti-cheat, Leaderboards.",
                22, TextAnchor.MiddleCenter, new Color(0.8f, 0.85f, 1f), new Vector2(0.1f, 0.4f), new Vector2(0.9f, 0.7f));
            CreateBackButton(ShowMainMenu);
        }

        public void ShowHUD()
        {
            if (_hud != null) Destroy(_hud);
            _hud = UIFactory.CreatePanel(_canvas.transform, "HUD", Vector2.zero, Vector2.one, new Color(0, 0, 0, 0));

            var topBar = UIFactory.CreatePanel(_hud.transform, "TopBar", new Vector2(0, 0.92f), new Vector2(1, 1f), new Color(0, 0, 0, 0.5f));
            UIFactory.CreateText(topBar.transform, "Alive: 20/20", 22, TextAnchor.MiddleLeft, Color.white, new Vector2(0.02f, 0), new Vector2(0.3f, 1));
            UIFactory.CreateText(topBar.transform, "05:00", 28, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0.4f, 0), new Vector2(0.6f, 1));
            UIFactory.CreateText(topBar.transform, "Score: 0", 22, TextAnchor.MiddleRight, UIFactory.AccentGold, new Vector2(0.7f, 0), new Vector2(0.98f, 1));

            var pauseBtn = UIFactory.CreateButton(_hud.transform, "❚❚", ShowMainMenu, new Color(0, 0, 0, 0.5f), 24);
            SetAnchors(pauseBtn, 0.9f, 0.82f, 0.98f, 0.9f);

            var healthBg = UIFactory.CreatePanel(_hud.transform, "HealthBg", new Vector2(0.02f, 0.85f), new Vector2(0.3f, 0.88f), new Color(0, 0, 0, 0.6f));
            UIFactory.CreatePanel(healthBg.transform, "HealthFill", Vector2.zero, Vector2.one, new Color(0.2f, 0.8f, 0.3f));

            var joyBg = UIFactory.CreatePanel(_hud.transform, "JoystickBg", new Vector2(0.03f, 0.05f), new Vector2(0.28f, 0.25f), new Color(1, 1, 1, 0.2f));
            UIFactory.CreatePanel(joyBg.transform, "JoystickHandle", new Vector2(0.3f, 0.3f), new Vector2(0.7f, 0.7f), new Color(1, 1, 1, 0.6f));

            CreateHudButton("◉", 0.82f, 0.05f, 0.95f, 0.13f, new Color(0.2f, 0.6f, 0.9f));
            CreateHudButton("▲", 0.82f, 0.15f, 0.95f, 0.23f, new Color(0.2f, 0.8f, 0.3f));
            CreateHudButton("✦", 0.7f, 0.1f, 0.8f, 0.2f, new Color(0.9f, 0.3f, 0.9f));
        }

        private void CreateHudButton(string label, float xMin, float yMin, float xMax, float yMax, Color bg)
        {
            var btn = UIFactory.CreateButton(_hud.transform, label, () => { }, bg, 28);
            SetAnchors(btn, xMin, yMin, xMax, yMax);
        }

        public void HideHUD() { if (_hud != null) Destroy(_hud); }

        private void CreateBackButton(Action onBack)
        {
            var btn = UIFactory.CreateButton(_currentScreen.transform, "← Back", onBack, new Color(0.3f, 0.3f, 0.5f), 22);
            SetAnchors(btn, 0.02f, 0.02f, 0.18f, 0.07f);
        }

        public void ShowShop()
        {
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "Shop", Vector2.zero, Vector2.one, UIFactory.DarkPurple);
            UIFactory.CreateText(_currentScreen.transform, "SHOP", 48, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.88f), new Vector2(1, 0.96f));

            var activeColor = new Color(0.9f, 0.5f, 0.2f);
            var idleColor = new Color(0.2f, 0.3f, 0.5f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Characters", () => { _shopTab = "Characters"; ShowShop(); }, _shopTab == "Characters" ? activeColor : idleColor, 22), 0.05f, 0.8f, 0.35f, 0.86f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Skins", () => { _shopTab = "Skins"; ShowShop(); }, _shopTab == "Skins" ? activeColor : idleColor, 22), 0.37f, 0.8f, 0.63f, 0.86f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Items", () => { _shopTab = "Items"; ShowShop(); }, _shopTab == "Items" ? activeColor : idleColor, 22), 0.65f, 0.8f, 0.95f, 0.86f);

            string[] chars = { "Panda", "Knight", "Astronaut", "Cat", "Bunny", "Dragon" };
            int[] costs = { 1500, 1500, 1500, 2000, 2000, 2500 };
            for (int i = 0; i < chars.Length; i++)
            {
                int idx = i;
                float x = 0.08f + (i % 3) * 0.3f;
                float y = 0.54f - (i / 3) * 0.24f;
                var card = UIFactory.CreatePanel(_currentScreen.transform, $"Char_{i}", new Vector2(x, y), new Vector2(x + 0.26f, y + 0.21f), new Color(0.15f, 0.18f, 0.35f));
                UIFactory.CreateText(card.transform, chars[idx], 20, TextAnchor.MiddleCenter, Color.white, new Vector2(0, 0.5f), new Vector2(1, 0.88f));
                UIFactory.CreateText(card.transform, $"🪙 {costs[idx]}", 18, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.22f), new Vector2(1, 0.48f));
                var buyBtn = UIFactory.CreateButton(card.transform, "Buy", () => TryUnlockCharacter(chars[idx], costs[idx]), new Color(0.9f, 0.6f, 0.1f), 16);
                SetAnchors(buyBtn, 0.1f, 0.04f, 0.9f, 0.20f);
            }

            // Rewarded Ad banner ("Get 1000 Coins - Watch Ad")
            var adBanner = UIFactory.CreatePanel(_currentScreen.transform, "WatchAdBanner", new Vector2(0.08f, 0.12f), new Vector2(0.92f, 0.24f), new Color(0.85f, 0.55f, 0.1f));
            UIFactory.CreateText(adBanner.transform, "Get 1000 Coins", 26, TextAnchor.MiddleLeft, Color.white, new Vector2(0.05f, 0.1f), new Vector2(0.55f, 0.9f));
            var watchBtn = UIFactory.CreateButton(adBanner.transform, "Watch Ad ▶", () =>
            {
                AdMobService.Instance?.ShowRewarded(() =>
                {
                    PlayerData.AddCoins(1000);
                    PlayerData.Save();
                    ShowShop();
                });
            }, new Color(0.15f, 0.7f, 0.95f), 22);
            SetAnchors(watchBtn, 0.58f, 0.18f, 0.95f, 0.82f);

            CreateBackButton(ShowMainMenu);
        }

        private void TryUnlockCharacter(string name, int cost)
        {
            if (PlayerData.UnlockCharacter(name, cost))
            {
                Debug.Log($"Unlocked {name}!");
                ShowShop();
            }
        }

        public void ShowMissions()
        {
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "Missions", Vector2.zero, Vector2.one, UIFactory.DarkPurple);
            UIFactory.CreateText(_currentScreen.transform, "MISSIONS", 48, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.88f), new Vector2(1, 0.96f));

            var mm = FindObjectOfType<Chaosverse.Gameplay.MissionManager>();
            if (mm == null)
            {
                var go = new GameObject("MissionManager");
                mm = go.AddComponent<Chaosverse.Gameplay.MissionManager>();
            }

            float y = 0.74f;
            foreach (var m in mm.ActiveMissions)
            {
                var card = UIFactory.CreatePanel(_currentScreen.transform, $"Mission_{m.Id}", new Vector2(0.05f, y), new Vector2(0.95f, y + 0.11f), new Color(0.15f, 0.18f, 0.35f));
                UIFactory.CreateText(card.transform, m.Title, 22, TextAnchor.MiddleLeft, Color.white, new Vector2(0.02f, 0.5f), new Vector2(0.6f, 0.95f));
                UIFactory.CreateText(card.transform, $"🪙 {m.RewardCoins}", 20, TextAnchor.MiddleRight, UIFactory.AccentGold, new Vector2(0.6f, 0.5f), new Vector2(0.98f, 0.95f));

                var progBg = UIFactory.CreatePanel(card.transform, "ProgBg", new Vector2(0.02f, 0.1f), new Vector2(0.7f, 0.4f), new Color(0, 0, 0, 0.5f));
                float pct = m.Target > 0 ? Mathf.Clamp01((float)m.Progress / m.Target) : 0f;
                UIFactory.CreatePanel(progBg.transform, "Fill", Vector2.zero, new Vector2(pct, 1f), new Color(0.2f, 0.8f, 0.3f));
                UIFactory.CreateText(card.transform, $"{m.Progress}/{m.Target}", 16, TextAnchor.MiddleCenter, Color.white, new Vector2(0.02f, 0.1f), new Vector2(0.7f, 0.4f));

                string id = m.Id;
                var claimBtn = UIFactory.CreateButton(card.transform, m.Progress >= m.Target ? "Claim" : "Go",
                    () => { if (mm.ClaimMission(id)) ShowMissions(); },
                    m.Progress >= m.Target ? new Color(0.2f, 0.8f, 0.3f) : new Color(0.4f, 0.4f, 0.5f), 18);
                SetAnchors(claimBtn, 0.75f, 0.15f, 0.98f, 0.4f);

                y -= 0.13f;
            }

            if (mm.CanClaimAll())
            {
                var claimAll = UIFactory.CreateButton(_currentScreen.transform, "🎁 Claim All", () => { mm.ClaimAllAvailable(); ShowMissions(); }, new Color(0.2f, 0.7f, 0.3f), 26);
                SetAnchors(claimAll, 0.1f, 0.08f, 0.9f, 0.15f);
            }

            CreateBackButton(ShowMainMenu);
        }

        public void ShowLeaderboard()
        {
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "Leaderboard", Vector2.zero, Vector2.one, UIFactory.DarkPurple);
            UIFactory.CreateText(_currentScreen.transform, "LEADERBOARD", 48, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.88f), new Vector2(1, 0.96f));

            var activeColor = new Color(0.2f, 0.5f, 0.9f);
            var idleColor = new Color(0.2f, 0.3f, 0.5f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Global", () => { _leaderboardTab = "Global"; ShowLeaderboard(); }, _leaderboardTab == "Global" ? activeColor : idleColor, 22), 0.18f, 0.8f, 0.49f, 0.86f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Friends", () => { _leaderboardTab = "Friends"; ShowLeaderboard(); }, _leaderboardTab == "Friends" ? activeColor : idleColor, 22), 0.51f, 0.8f, 0.82f, 0.86f);

            string[] names = { "ShadowPro", "GamerX", "ChaosKing", "NinjaRex", "Dreamer", $"{PlayerData.Profile.DisplayName} (You)" };
            int[] scores = { 125000, 118000, 112000, 98000, 92000, PlayerData.Profile.Trophies };
            for (int i = 0; i < names.Length; i++)
            {
                float y = 0.70f - i * 0.09f;
                bool isYou = names[i].Contains("You");
                var row = UIFactory.CreatePanel(_currentScreen.transform, $"Row_{i}",
                    new Vector2(0.05f, y), new Vector2(0.95f, y + 0.07f),
                    isYou ? new Color(0.9f, 0.6f, 0.1f, 0.8f) : new Color(0.15f, 0.18f, 0.35f));
                UIFactory.CreateText(row.transform, $"{i + 1}", 22, TextAnchor.MiddleLeft, i < 3 ? UIFactory.AccentGold : Color.white, new Vector2(0.02f, 0), new Vector2(0.12f, 1));
                UIFactory.CreateText(row.transform, names[i], 22, TextAnchor.MiddleLeft, Color.white, new Vector2(0.12f, 0), new Vector2(0.62f, 1));
                UIFactory.CreateText(row.transform, $"⭐ {scores[i]:N0}", 22, TextAnchor.MiddleRight, UIFactory.AccentGold, new Vector2(0.62f, 0), new Vector2(0.98f, 1));
            }

            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "See More ▼", () => PlayServicesManager.Instance?.ShowLeaderboard(PlayServicesManager.LeaderboardGlobalTrophies), idleColor, 20), 0.3f, 0.12f, 0.7f, 0.18f);
            CreateBackButton(ShowMainMenu);
        }

        public void ShowSettings()
        {
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "Settings", Vector2.zero, Vector2.one, UIFactory.DarkPurple);
            UIFactory.CreateText(_currentScreen.transform, "SETTINGS", 48, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.88f), new Vector2(1, 0.96f));

            var s = PlayerData.Profile.Settings;
            float y = 0.78f;
            CreateSettingToggle("Music", s.MusicEnabled, v => { s.MusicEnabled = v; PlayerData.Save(); }, ref y);
            CreateSettingToggle("SFX", s.SfxEnabled, v => { s.SfxEnabled = v; PlayerData.Save(); }, ref y);
            CreateSettingDropdown("Graphics Quality", s.GraphicsQuality, new[] { "Low", "Medium", "High" }, v => { s.GraphicsQuality = v; ApplyQuality(v); PlayerData.Save(); }, ref y);
            CreateSettingDropdown("Language", s.Language, new[] { "English", "Español", "Français", "Deutsch" }, v => { s.Language = v; PlayerData.Save(); }, ref y);

            var btnBg = new Color(0.2f, 0.3f, 0.5f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Privacy Policy", () => Application.OpenURL("https://chaosverse-c1e7f.web.app/privacy"), btnBg, 20), 0.1f, 0.30f, 0.9f, 0.36f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Terms of Service", () => Application.OpenURL("https://chaosverse-c1e7f.web.app/terms"), btnBg, 20), 0.1f, 0.22f, 0.9f, 0.28f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "About", () => { }, btnBg, 20), 0.1f, 0.14f, 0.9f, 0.20f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Logout", () => { PlayServicesManager.Instance?.SignOut(); ShowMainMenu(); }, new Color(0.8f, 0.2f, 0.2f), 22), 0.3f, 0.04f, 0.7f, 0.10f);

            CreateBackButton(ShowMainMenu);
        }

        private void CreateSettingToggle(string label, bool value, Action<bool> onChange, ref float y)
        {
            var row = UIFactory.CreatePanel(_currentScreen.transform, $"Setting_{label}", new Vector2(0.05f, y), new Vector2(0.95f, y + 0.07f), new Color(0.15f, 0.18f, 0.35f));
            UIFactory.CreateText(row.transform, label, 24, TextAnchor.MiddleLeft, Color.white, new Vector2(0.02f, 0), new Vector2(0.5f, 1));
            var tog = row.AddComponent<Toggle>();
            tog.isOn = value;
            tog.onValueChanged.AddListener(v => onChange(v));
            y -= 0.09f;
        }

        private void CreateSettingDropdown(string label, string current, string[] options, Action<string> onChange, ref float y)
        {
            var row = UIFactory.CreatePanel(_currentScreen.transform, $"Setting_{label}", new Vector2(0.05f, y), new Vector2(0.95f, y + 0.07f), new Color(0.15f, 0.18f, 0.35f));
            UIFactory.CreateText(row.transform, label, 24, TextAnchor.MiddleLeft, Color.white, new Vector2(0.02f, 0), new Vector2(0.45f, 1));
            var dd = row.AddComponent<TMP_Dropdown>();
            dd.AddOptions(new System.Collections.Generic.List<string>(options));
            int idx = Array.IndexOf(options, current);
            dd.value = idx >= 0 ? idx : 0;
            dd.onValueChanged.AddListener(i => onChange(options[i]));
            y -= 0.09f;
        }

        private void ApplyQuality(string level)
        {
            switch (level)
            {
                case "Low": QualitySettings.SetQualityLevel(0); break;
                case "Medium": QualitySettings.SetQualityLevel(2); break;
                case "High": QualitySettings.SetQualityLevel(5); break;
            }
        }

        public void ShowCharacter()
        {
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "Character", Vector2.zero, Vector2.one, UIFactory.DarkPurple);
            UIFactory.CreateText(_currentScreen.transform, "CHARACTER", 48, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.88f), new Vector2(1, 0.96f));

            var preview = UIFactory.CreatePanel(_currentScreen.transform, "Preview", new Vector2(0.15f, 0.45f), new Vector2(0.75f, 0.85f), new Color(0.1f, 0.12f, 0.25f));
            UIFactory.CreateText(preview.transform, "👑", 120, TextAnchor.MiddleCenter, Color.white);

            string[] chars = { "king", "panda", "knight", "astronaut", "cat" };
            for (int i = 0; i < chars.Length; i++)
            {
                string id = chars[i];
                float y = 0.78f - i * 0.08f;
                bool unlocked = PlayerData.Profile.UnlockedCharacters.Contains(id) || id == "king";
                var thumb = UIFactory.CreateButton(_currentScreen.transform, id.Substring(0, 1).ToUpper(),
                    () => { if (unlocked) { PlayerData.SetCharacter(id); PlayerData.Save(); ShowCharacter(); } },
                    unlocked ? new Color(0.9f, 0.6f, 0.1f) : new Color(0.3f, 0.3f, 0.35f), 20);
                SetAnchors(thumb, 0.80f, y, 0.95f, y + 0.07f);
            }

            var activeColor = new Color(0.9f, 0.5f, 0.2f);
            var idleColor = new Color(0.2f, 0.3f, 0.5f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Skins", () => { _charTab = "Skins"; ShowCharacter(); }, _charTab == "Skins" ? activeColor : idleColor, 20), 0.1f, 0.35f, 0.35f, 0.4f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Hats", () => { _charTab = "Hats"; ShowCharacter(); }, _charTab == "Hats" ? activeColor : idleColor, 20), 0.37f, 0.35f, 0.62f, 0.4f);
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Effects", () => { _charTab = "Effects"; ShowCharacter(); }, _charTab == "Effects" ? activeColor : idleColor, 20), 0.64f, 0.35f, 0.9f, 0.4f);

            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Equip", () => { PlayerData.Save(); ShowMainMenu(); }, new Color(0.6f, 0.3f, 0.9f), 26), 0.3f, 0.2f, 0.7f, 0.27f);
            CreateBackButton(ShowMainMenu);
        }

        public void ShowVictory(int rank, int coins, int xp)
        {
            HideHUD();
            ClearScreen();
            _currentScreen = UIFactory.CreatePanel(_canvas.transform, "Victory", Vector2.zero, Vector2.one, new Color(0.3f, 0.1f, 0.5f, 0.95f));
            UIFactory.CreateText(_currentScreen.transform, "VICTORY!", 80, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0, 0.65f), new Vector2(1, 0.82f));
            UIFactory.CreateText(_currentScreen.transform, $"Rank #{rank}", 40, TextAnchor.MiddleCenter, Color.white, new Vector2(0, 0.5f), new Vector2(1, 0.6f));
            UIFactory.CreateText(_currentScreen.transform, $"🪙 +{coins}\n⭐ +{xp}", 32, TextAnchor.MiddleCenter, UIFactory.AccentGold, new Vector2(0.3f, 0.32f), new Vector2(0.7f, 0.48f));
            SetAnchors(UIFactory.CreateButton(_currentScreen.transform, "Continue", ShowMainMenu, UIFactory.AccentGold, 32), 0.25f, 0.12f, 0.75f, 0.22f);
        }
    }
}
