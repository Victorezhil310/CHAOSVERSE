using UnityEngine;
using Chaosverse.Core;
using Chaosverse.Services;

namespace Chaosverse.Core
{
    /// <summary>
    /// Bootstrapper that initializes all persistent systems (GameManager, PlayerData,
    /// services, UI) on startup. Attach to an empty GameObject in the Boot scene.
    /// </summary>
    public class Bootstrapper : MonoBehaviour
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void PreBoot()
        {
            // Load saved data before anything else
            PlayerData.Load();
            Application.targetFrameRate = 60;
            QualitySettings.vSyncCount = 0;
        }

        private void Awake()
        {
            // Core systems
            if (GameManager.Instance == null)
                gameObject.AddComponent<GameManager>();

            // Services
            if (FirebaseService.Instance == null)
                gameObject.AddComponent<FirebaseService>();
            if (AdMobService.Instance == null)
                gameObject.AddComponent<AdMobService>();
            if (PlayServicesManager.Instance == null)
                gameObject.AddComponent<PlayServicesManager>();
            if (Network.MultiplayerClient.Instance == null)
                gameObject.AddComponent<Network.MultiplayerClient>();

            // UI
            if (UI.UIManager.Instance == null)
                gameObject.AddComponent<UI.UIManager>();

            // Audio
            if (Audio.AudioManager.Instance == null)
                gameObject.AddComponent<Audio.AudioManager>();

            // Mission manager
            if (Gameplay.MissionManager.Instance == null)
                gameObject.AddComponent<Gameplay.MissionManager>();

            Debug.Log("[Boot] CHAOSVERSE initialized.");
        }
    }
}
