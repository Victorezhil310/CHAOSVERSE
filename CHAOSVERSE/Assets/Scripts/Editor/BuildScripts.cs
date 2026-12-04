#if UNITY_EDITOR
using UnityEngine;
using UnityEditor;
using UnityEditor.Build.Reporting;
using System.IO;

namespace Chaosverse.EditorTools
{
    /// <summary>
    /// One-click build helpers for CHAOSVERSE.
    /// Menu: CHAOSVERSE → Build Android APK
    /// </summary>
    public static class BuildScripts
    {
        private const string AppName = "CHAOSVERSE";
        private const string PackageName = "com.chaosverse.game";

        [MenuItem("CHAOSVERSE/Build Android APK")]
        public static void BuildAndroidAPK()
        {
            PlayerSettings.applicationIdentifier = PackageName;
            PlayerSettings.productName = AppName;
            PlayerSettings.Android.bundleVersionCode = 1;
            PlayerSettings.bundleVersion = "0.1.0";
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel23;
            PlayerSettings.Android.targetSdkVersion = AndroidSdkVersions.AndroidApiLevel34;
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.LandscapeLeft;

            string outputPath = Path.Combine(Directory.GetParent(Application.dataPath).FullName, "Builds", "Android", AppName + ".apk");
            Directory.CreateDirectory(Path.GetDirectoryName(outputPath));

            BuildPlayerOptions options = new BuildPlayerOptions
            {
                scenes = new[] { "Assets/Scenes/Boot.unity" },
                locationPathName = outputPath,
                target = BuildTarget.Android,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result == BuildResult.Succeeded)
                Debug.Log($"[Build] APK built successfully: {outputPath}");
            else
                Debug.LogError("[Build] APK build failed.");
        }

        [MenuItem("CHAOSVERSE/Build Android AAB (Release)")]
        public static void BuildAndroidAAB()
        {
            PlayerSettings.applicationIdentifier = PackageName;
            EditorUserBuildSettings.buildAppBundle = true;

            string outputPath = Path.Combine(Directory.GetParent(Application.dataPath).FullName, "Builds", "Android", AppName + ".aab");
            Directory.CreateDirectory(Path.GetDirectoryName(outputPath));

            BuildPlayerOptions options = new BuildPlayerOptions
            {
                scenes = new[] { "Assets/Scenes/Boot.unity" },
                locationPathName = outputPath,
                target = BuildTarget.Android,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result == BuildResult.Succeeded)
                Debug.Log($"[Build] AAB built successfully: {outputPath}");
            else
                Debug.LogError("[Build] AAB build failed.");
        }

        [MenuItem("CHAOSVERSE/Setup Project (apply recommended settings)")]
        public static void SetupProject()
        {
            PlayerSettings.applicationIdentifier = PackageName;
            PlayerSettings.productName = AppName;
            PlayerSettings.companyName = "CHAOSVERSE Studio";
            QualitySettings.vSyncCount = 0;
            Application.targetFrameRate = 60;
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel23;
            PlayerSettings.Android.targetSdkVersion = AndroidSdkVersions.AndroidApiLevel34;
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.LandscapeLeft;
            PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android, true);
            Debug.Log("[Setup] Project configured for Android (com.chaosverse.game).");
        }
    }
}
#endif
