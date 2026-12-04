using UnityEngine;
using Chaosverse.Core;
using Chaosverse.UI;

namespace Chaosverse.Core
{
    /// <summary>
    /// Ensures the boot scene always has the required systems, even if the
    /// scene was not manually configured. Runs after scene load.
    /// </summary>
    public static class SceneAutoSetup
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void EnsureSystemsExist()
        {
            // Ensure Bootstrapper exists
            if (Bootstrapper.Instance == null && GameObject.FindObjectOfType<Bootstrapper>() == null)
            {
                var go = new GameObject("[AutoBoot]");
                go.AddComponent<Bootstrapper>();
            }

            // Ensure UIManager exists
            if (UIManager.Instance == null)
            {
                var go = new GameObject("[UIManager]");
                go.AddComponent<UIManager>();
            }

            // Ensure camera has audio listener
            var cam = Camera.main;
            if (cam != null && cam.GetComponent<AudioListener>() == null)
            {
                cam.gameObject.AddComponent<AudioListener>();
            }

            // Apply saved quality setting
            ApplyQualityFromSave();
        }

        private static void ApplyQualityFromSave()
        {
            var level = PlayerData.Profile.Settings.GraphicsQuality;
            switch (level)
            {
                case "Low": QualitySettings.SetQualityLevel(1, true); break;
                case "Medium": QualitySettings.SetQualityLevel(2, true); break;
                case "High": QualitySettings.SetQualityLevel(5, true); break;
            }
        }
    }
}
