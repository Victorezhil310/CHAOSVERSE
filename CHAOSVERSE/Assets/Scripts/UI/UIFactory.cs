using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using TMPro;

namespace Chaosverse.UI
{
    /// <summary>
    /// Shared UI helper factory for consistent stylized widgets matching the game's look:
    /// rounded panels, gradient buttons, title text, icon badges.
    /// </summary>
    public static class UIFactory
    {
        // Exact CHAOSVERSE vibrant royal-blue & gold palette
        public static Color PrimaryBlue = new Color(0.11f, 0.26f, 0.66f, 0.95f);
        public static Color AccentGold = new Color(1f, 0.8f, 0.2f);
        public static Color PanelBg = new Color(0.07f, 0.16f, 0.45f, 0.92f);
        public static Color DarkPurple = new Color(0.06f, 0.14f, 0.42f, 0.96f);

        public static GameObject CreatePanel(Transform parent, string name, Vector2 anchorMin, Vector2 anchorMax, Color? bg = null)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.offsetMin = Vector2.zero;
            rt.offsetMax = Vector2.zero;
            var img = go.AddComponent<Image>();
            img.color = bg ?? PanelBg;
            return go;
        }

        public static TMP_Text CreateText(Transform parent, string content, int fontSize = 24,
            TextAnchor alignment = TextAnchor.MiddleCenter, Color? color = null,
            Vector2? anchorMin = null, Vector2? anchorMax = null)
        {
            var go = new GameObject("Text", typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            if (anchorMin.HasValue) rt.anchorMin = anchorMin.Value; else rt.anchorMin = Vector2.zero;
            if (anchorMax.HasValue) rt.anchorMax = anchorMax.Value; else rt.anchorMax = Vector2.one;
            rt.offsetMin = Vector2.zero;
            rt.offsetMax = Vector2.zero;
            var tmp = go.AddComponent<TextMeshProUGUI>();
            tmp.text = content;
            tmp.fontSize = fontSize;
            tmp.alignment = alignment;
            tmp.color = color ?? Color.white;
            tmp.fontStyle = FontStyles.Bold;
            return tmp;
        }

        public static Button CreateButton(Transform parent, string label, System.Action onClick,
            Color? bg = null, int fontSize = 22)
        {
            var go = new GameObject("Button_" + label, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = Vector2.zero;
            rt.offsetMax = Vector2.zero;

            var img = go.AddComponent<Image>();
            img.color = bg ?? AccentGold;
            var btn = go.AddComponent<Button>();
            btn.onClick.AddListener(() => onClick?.Invoke());

            var txt = CreateText(go.transform, label, fontSize);
            txt.color = Color.black;
            return btn;
        }

        public static GameObject CreateIconBadge(Transform parent, Sprite icon, string label, Color bg)
        {
            var go = new GameObject("Badge", typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.sizeDelta = new Vector2(120, 40);
            var img = go.AddComponent<Image>();
            img.color = bg;

            var iconGo = new GameObject("Icon", typeof(RectTransform));
            iconGo.transform.SetParent(go.transform, false);
            var irt = iconGo.GetComponent<RectTransform>();
            irt.anchorMin = new Vector2(0, 0.5f);
            irt.anchorMax = new Vector2(0, 0.5f);
            irt.sizeDelta = new Vector2(30, 30);
            irt.anchoredPosition = new Vector2(20, 0);
            var iimg = iconGo.AddComponent<Image>();
            if (icon != null) iimg.sprite = icon;

            var txt = CreateText(go.transform, label, 18, TextAnchor.MiddleRight);
            var trt = txt.rectTransform;
            trt.anchorMin = new Vector2(0.25f, 0);
            trt.anchorMax = new Vector2(1, 1);
            return go;
        }
    }
}
