using UnityEngine;
using Chaosverse.Core;

namespace Chaosverse.Audio
{
    /// <summary>
    /// Audio manager for SFX and music. Reads volume from PlayerData settings.
    /// Audio clips are placeholders — replace with real assets in Phase 2.
    /// </summary>
    public class AudioManager : MonoBehaviour
    {
        public static AudioManager Instance { get; private set; }

        private AudioSource _musicSource;
        private AudioSource _sfxSource;

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);

            _musicSource = gameObject.AddComponent<AudioSource>();
            _musicSource.loop = true;
            _musicSource.playOnAwake = false;
            _sfxSource = gameObject.AddComponent<AudioSource>();
            _sfxSource.playOnAwake = false;

            ApplySettings();
        }

        public void ApplySettings()
        {
            var s = PlayerData.Profile.Settings;
            if (_musicSource != null)
            {
                _musicSource.volume = s.MusicEnabled ? s.MusicVolume : 0f;
            }
            if (_sfxSource != null)
            {
                _sfxSource.volume = s.SfxEnabled ? s.SfxVolume : 0f;
            }
        }

        public void PlaySfx(AudioClip clip, float volumeScale = 1f)
        {
            if (clip == null || _sfxSource == null) return;
            _sfxSource.PlayOneShot(clip, volumeScale);
        }

        public void PlayMusic(AudioClip clip)
        {
            if (clip == null || _musicSource == null) return;
            _musicSource.clip = clip;
            _musicSource.Play();
        }

        public void StopMusic()
        {
            if (_musicSource != null) _musicSource.Stop();
        }
    }
}
