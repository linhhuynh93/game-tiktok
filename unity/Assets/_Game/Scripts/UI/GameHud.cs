using System.Collections.Generic;
using System.Text;
using TinySiege.Bridge;
using TinySiege.Director;
using TinySiege.Units;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace TinySiege.UI
{
    /// <summary>
    /// The stream HUD (uGUI, built from code at 1080x1920 reference):
    /// LIVE pill with wave + timer, castle HP bar, gift / prisoner banners, wave banner,
    /// lobby card and the results board. Kept clear of TikTok's own overlays
    /// (top ~240 px and the bottom-left comment area).
    /// </summary>
    public class GameHud : MonoBehaviour
    {
        [SerializeField] MatchDirector match;
        [SerializeField] ArmySpawner spawner;
        [SerializeField] UnitManager units;
        [SerializeField] BridgeClient bridge;

        [Header("Vị trí (pixel ở khung 1080x1920, tính từ mép trên)")]
        [SerializeField] float topY = 250f;
        [SerializeField] float bannerY = 455f;
        [SerializeField] float waveBannerY = 760f;

        [Header("Banner")]
        [SerializeField] float bannerHoldSec = 3.2f;
        [SerializeField] int maxBanners = 3;
        [Tooltip("Quà từ chừng này xu (cả combo) có viền tím và thông báo lớn giữa màn hình.")]
        [SerializeField] int epicGiftCoins = 1000;
        [Tooltip("Quà từ chừng này xu có màu cam.")]
        [SerializeField] int bigGiftCoins = 100;
        [SerializeField] float waveBannerSec = 2.2f;

        static readonly Color Dark = new(0.06f, 0.05f, 0.05f, 0.72f);
        static readonly Color Gold = new(1f, 0.78f, 0.22f, 1f);
        static readonly Color Orange = new(1f, 0.48f, 0.18f, 1f);
        static readonly Color Purple = new(0.62f, 0.32f, 1f, 1f);
        static readonly Color Green = new(0.25f, 0.78f, 0.35f, 1f);
        static readonly Color Red = new(0.92f, 0.16f, 0.22f, 1f);

        RectTransform root;
        TextMeshProUGUI phaseText, viewersText, hpText;
        RectTransform hpFill, hpTrail;
        Image hpFillImg;
        float trailFrac = 1f, shownFrac = 1f;

        class Banner
        {
            public RectTransform rt;
            public CanvasGroup group;
            public Image back;
            public TextMeshProUGUI title, sub;
            public float born;
            public float slot;
            public string key;
        }
        readonly List<Banner> banners = new();
        readonly Stack<Banner> bannerPool = new();

        CanvasGroup waveGroup;
        RectTransform waveRt;
        TextMeshProUGUI waveText, waveSub;
        float waveShownAt = -99f;

        CanvasGroup lobbyGroup;
        TextMeshProUGUI lobbySub;

        CanvasGroup resultsGroup;
        TextMeshProUGUI resultsTitle, resultsSub, resultsTop, resultsTitles, resultsFooter;
        float resultsShownAt;
        int lastSecond = -1;

        void Start()
        {
            Build();
            if (match != null)
            {
                match.WaveStarted += OnWave;
                match.MatchEnded += OnEnded;
            }
            if (spawner != null) spawner.GiftSpawned += OnGift;
            if (units != null) units.UnitCaptured += OnCaptured;
        }

        void OnDestroy()
        {
            if (match != null)
            {
                match.WaveStarted -= OnWave;
                match.MatchEnded -= OnEnded;
            }
            if (spawner != null) spawner.GiftSpawned -= OnGift;
            if (units != null) units.UnitCaptured -= OnCaptured;
        }

        // ------------------------------------------------------------------ build

        public static Canvas CreateCanvas(string name, int order, Transform parent = null)
        {
            var go = new GameObject(name, typeof(RectTransform));
            if (parent != null) go.transform.SetParent(parent, false);
            var canvas = go.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = order;
            var scaler = go.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1080f, 1920f);
            scaler.matchWidthOrHeight = 0.5f;
            return canvas;
        }

        void Build()
        {
            root = (RectTransform)CreateCanvas("HUD", 10, transform).transform;
            var top = new Vector2(0.5f, 1f);

            // --- LIVE pill: [LIVE] Đợt 2/5 · 00:41   123 xem ---
            var pill = UiKit.Panel("StatusPill", root, Dark).rectTransform.Place(top, top, new Vector2(0f, -topY), new Vector2(620f, 78f));
            var chip = UiKit.Panel("LiveChip", pill, Red).rectTransform.Place(new Vector2(0f, 0.5f), new Vector2(0f, 0.5f), new Vector2(14f, 0f), new Vector2(104f, 50f));
            var live = UiKit.Text("Live", chip, 30f, Color.white, TextAlignmentOptions.Center, bold: true, shadow: false);
            live.rectTransform.Stretch();
            live.text = "LIVE";
            phaseText = UiKit.Text("Phase", pill, 38f, Color.white, TextAlignmentOptions.Center, bold: true);
            phaseText.rectTransform.Stretch();
            phaseText.rectTransform.offsetMin = new Vector2(124f, 0f);
            phaseText.rectTransform.offsetMax = new Vector2(-124f, 0f);
            viewersText = UiKit.Text("Viewers", pill, 26f, new Color(1f, 1f, 1f, 0.8f), TextAlignmentOptions.Right);
            viewersText.rectTransform.Place(new Vector2(1f, 0.5f), new Vector2(1f, 0.5f), new Vector2(-20f, 0f), new Vector2(110f, 50f));

            // --- Castle HP bar ---
            var bar = UiKit.Panel("CastleHp", root, Dark).rectTransform.Place(top, top, new Vector2(0f, -topY - 96f), new Vector2(800f, 60f));
            hpTrail = UiKit.Panel("Trail", bar, new Color(1f, 0.95f, 0.85f, 0.85f)).rectTransform;
            hpFillImg = UiKit.Panel("Fill", bar, Green);
            hpFill = hpFillImg.rectTransform;
            foreach (var r in new[] { hpTrail, hpFill })
            {
                r.anchorMin = new Vector2(0f, 0f);
                r.anchorMax = new Vector2(1f, 1f);
                r.pivot = new Vector2(0f, 0.5f);
                r.offsetMin = new Vector2(6f, 6f);
                r.offsetMax = new Vector2(-6f, -6f);
            }
            hpText = UiKit.Text("Label", bar, 32f, Color.white, TextAlignmentOptions.Center, bold: true);
            hpText.rectTransform.Stretch();

            // --- Wave banner ---
            waveRt = UiKit.Node("WaveBanner", root).Place(top, new Vector2(0.5f, 0.5f), new Vector2(0f, -waveBannerY), new Vector2(1000f, 220f));
            waveGroup = waveRt.gameObject.AddComponent<CanvasGroup>();
            waveText = UiKit.Text("Title", waveRt, 120f, Color.white, TextAlignmentOptions.Center, bold: true);
            waveText.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(1000f, 150f));
            waveSub = UiKit.Text("Sub", waveRt, 36f, Gold, TextAlignmentOptions.Center, bold: true);
            waveSub.rectTransform.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), Vector2.zero, new Vector2(1000f, 60f));
            waveGroup.alpha = 0f;

            // --- Lobby card ---
            var lobby = UiKit.Panel("Lobby", root, Dark).rectTransform.Place(top, new Vector2(0.5f, 0.5f), new Vector2(0f, -760f), new Vector2(920f, 230f));
            lobbyGroup = lobby.gameObject.AddComponent<CanvasGroup>();
            var lt = UiKit.Text("Title", lobby, 62f, Gold, TextAlignmentOptions.Center, bold: true);
            lt.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -22f), new Vector2(880f, 90f));
            lt.text = "CHUẨN BỊ CÔNG THÀNH!";
            lobbySub = UiKit.Text("Sub", lobby, 36f, Color.white);
            lobbySub.rectTransform.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 26f), new Vector2(880f, 100f));

            // --- Results board ---
            var res = UiKit.Panel("Results", root, new Color(0.05f, 0.04f, 0.03f, 0.86f)).rectTransform
                .Place(top, top, new Vector2(0f, -470f), new Vector2(960f, 900f));
            resultsGroup = res.gameObject.AddComponent<CanvasGroup>();
            resultsTitle = UiKit.Text("Title", res, 76f, Gold, TextAlignmentOptions.Center, bold: true);
            resultsTitle.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -30f), new Vector2(920f, 100f));
            resultsSub = UiKit.Text("Sub", res, 36f, new Color(1f, 1f, 1f, 0.85f));
            resultsSub.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -130f), new Vector2(920f, 56f));
            var divider = UiKit.Panel("Divider", res, new Color(1f, 1f, 1f, 0.15f)).rectTransform;
            divider.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -200f), new Vector2(820f, 4f));
            resultsTop = UiKit.Text("Top", res, 38f, Color.white, TextAlignmentOptions.TopLeft);
            resultsTop.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -226f), new Vector2(820f, 250f));
            resultsTitles = UiKit.Text("Titles", res, 34f, Color.white, TextAlignmentOptions.TopLeft);
            resultsTitles.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -490f), new Vector2(820f, 300f));
            resultsFooter = UiKit.Text("Footer", res, 30f, new Color(1f, 1f, 1f, 0.75f));
            resultsFooter.rectTransform.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 26f), new Vector2(920f, 50f));
            resultsGroup.alpha = 0f;
        }

        // ------------------------------------------------------------------ events

        void OnWave(int wave)
        {
            waveText.text = wave == match.WaveCount ? "ĐỢT CUỐI!" : $"ĐỢT {wave}";
            waveSub.text = wave == 1 ? "Công thành!" : "Tháp bắn nhanh hơn · Thành hồi máu";
            waveShownAt = Time.time;
        }

        void OnEnded(MatchResult r)
        {
            waveShownAt = -99f;
            resultsShownAt = Time.time;
        }

        void OnGift(BridgeEvent ev, string tierLabel, int n)
        {
            string name = ev.user?.name ?? "?";
            int coins = ev.gift.totalCoins;
            var color = coins >= epicGiftCoins ? Purple : coins >= bigGiftCoins ? Orange : Gold;
            string count = ev.gift.count > 1 ? $"{ev.gift.count} " : "";
            ShowBanner($"gift:{ev.user?.id}:{ev.gift.name}", $"<b>{name}</b> tặng {count}{ev.gift.name}",
                $"+{n} quân · {tierLabel}", color);
            if (coins >= epicGiftCoins)
            {
                waveText.text = "QUÀ KHỦNG!";
                waveSub.text = $"{name} tặng {count}{ev.gift.name}";
                waveShownAt = Time.time;
            }
        }

        void OnCaptured(Unit u) =>
            ShowBanner($"cap:{u.UserId}:{u.SpawnSeq}", $"<b>{u.DisplayName}</b> bị bắt làm tù binh!", "Giờ bắn tên cho phe thành", Green);

        // ------------------------------------------------------------------ banners

        public void ShowBanner(string key, string title, string sub, Color color)
        {
            // Same viewer + same gift while the card is still up: refresh it instead of stacking.
            foreach (var b in banners)
                if (b.key == key)
                {
                    b.title.text = title;
                    b.sub.text = sub;
                    b.born = Time.time - 0.25f;
                    return;
                }
            if (banners.Count >= maxBanners) RecycleBanner(banners[0]);

            var bn = bannerPool.Count > 0 ? bannerPool.Pop() : CreateBanner();
            bn.rt.gameObject.SetActive(true);
            bn.key = key;
            bn.back.color = color;
            bn.title.text = title;
            bn.sub.text = sub;
            bn.born = Time.time;
            bn.slot = banners.Count;
            banners.Add(bn);
        }

        Banner CreateBanner()
        {
            var rt = UiKit.Node("Banner", root).Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(880f, 118f));
            var b = new Banner { rt = rt, group = rt.gameObject.AddComponent<CanvasGroup>() };
            var shadow = UiKit.Panel("Shadow", rt, new Color(0f, 0f, 0f, 0.35f)).rectTransform;
            shadow.Stretch();
            shadow.offsetMin += new Vector2(6f, -8f);
            shadow.offsetMax += new Vector2(6f, -8f);
            b.back = UiKit.Panel("Back", rt, Gold);
            b.back.rectTransform.Stretch();
            var inner = UiKit.Panel("Inner", rt, new Color(0.08f, 0.06f, 0.05f, 0.82f)).rectTransform;
            inner.Stretch(5f);
            b.title = UiKit.Text("Title", rt, 40f, Color.white, TextAlignmentOptions.Left, shadow: true);
            b.title.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(32f, -12f), new Vector2(816f, 56f));
            b.sub = UiKit.Text("Sub", rt, 32f, new Color(1f, 0.9f, 0.6f), TextAlignmentOptions.Left);
            b.sub.rectTransform.Place(new Vector2(0f, 0f), new Vector2(0f, 0f), new Vector2(32f, 12f), new Vector2(816f, 46f));
            return b;
        }

        void RecycleBanner(Banner b)
        {
            banners.Remove(b);
            b.rt.gameObject.SetActive(false);
            bannerPool.Push(b);
        }

        void UpdateBanners()
        {
            for (int i = banners.Count - 1; i >= 0; i--)
                if (Time.time - banners[i].born > bannerHoldSec + 0.4f) RecycleBanner(banners[i]);

            for (int i = 0; i < banners.Count; i++)
            {
                var b = banners[i];
                float age = Time.time - b.born;
                b.slot = Mathf.Lerp(b.slot, i, 1f - Mathf.Exp(-12f * Time.deltaTime)); // slide up when one leaves
                float slideIn = 1f - UiKit.Pop(age / 0.3f);                                // from the left, with a bounce
                float fade = Mathf.Clamp01((bannerHoldSec + 0.4f - age) / 0.4f);
                b.rt.anchoredPosition = new Vector2(-1100f * slideIn, -bannerY - b.slot * 132f);
                b.group.alpha = Mathf.Clamp01(age / 0.12f) * fade;
            }
        }

        // ------------------------------------------------------------------ per frame

        void Update()
        {
            if (root == null || match == null) return;
            UpdateTop();
            UpdateBanners();

            // Wave / epic-gift banner: pop in, hold, fade.
            float wa = Time.time - waveShownAt;
            bool waveOn = wa < waveBannerSec && match.State != MatchState.Lobby;
            waveGroup.alpha = waveOn ? Mathf.Clamp01(wa / 0.1f) * Mathf.Clamp01((waveBannerSec - wa) / 0.35f) : 0f;
            if (waveOn) waveRt.localScale = Vector3.one * Mathf.Lerp(0.5f, 1f, UiKit.Pop(wa / 0.35f));

            lobbyGroup.alpha = match.State == MatchState.Lobby ? 1f : 0f;
            if (match.State == MatchState.Lobby)
                lobbySub.text = $"Comment <b><color=#FFC83A>join</color></b> để gọi lính\nBắt đầu sau {Mathf.CeilToInt(match.TimeLeft)}s";

            bool ended = match.State == MatchState.Ended;
            resultsGroup.alpha = ended ? Mathf.Clamp01((Time.time - resultsShownAt - 1.2f) / 0.4f) : 0f; // let the castle fall first
            if (ended) UpdateResults();
        }

        void UpdateTop()
        {
            int sec = Mathf.CeilToInt(match.TimeLeft);
            if (sec != lastSecond)
            {
                lastSecond = sec;
                phaseText.text = match.State switch
                {
                    MatchState.Lobby => $"Chuẩn bị · {UiKit.Clock(match.TimeLeft)}",
                    MatchState.Playing => $"Đợt {match.Wave}/{match.WaveCount} · {UiKit.Clock(match.TimeLeft)}",
                    _ => "Hết trận",
                };
                int v = bridge != null ? bridge.Viewers : 0;
                viewersText.text = v > 0 ? (v >= 1000 ? $"{v / 1000f:0.#}K xem" : $"{v} xem") : "";
            }

            float f = match.Castle.HpFraction;
            shownFrac = Mathf.Lerp(shownFrac, f, 1f - Mathf.Exp(-14f * Time.deltaTime));
            trailFrac = f > trailFrac ? f : Mathf.MoveTowards(trailFrac, f, 0.25f * Time.deltaTime); // white "damage taken" trail
            hpFill.anchorMax = new Vector2(Mathf.Max(0.001f, shownFrac), 1f);
            hpTrail.anchorMax = new Vector2(Mathf.Max(0.001f, trailFrac), 1f);
            hpFillImg.color = f > 0.5f ? Green : f > 0.25f ? new Color(1f, 0.7f, 0.15f) : Red;
            hpText.text = $"THÀNH {Mathf.CeilToInt(f * 100f)}%";
        }

        void UpdateResults()
        {
            var s = match.Stats;
            bool chatWon = match.Result == MatchResult.ChatWin;
            resultsTitle.text = chatWon ? "THÀNH ĐÃ SỤP!" : "THỦ THÀNH THÀNH CÔNG!";
            resultsTitle.color = chatWon ? new Color(1f, 0.45f, 0.35f) : Gold;
            resultsSub.text = chatWon ? $"Chat thắng ở đợt {match.Wave}" : $"Streamer trụ qua {match.WaveCount} đợt";

            var sb = new StringBuilder();
            sb.Append("<color=#FFC83A><b>TOP SÁT THƯƠNG</b></color>\n");
            var top = s.TopDamage(3);
            if (top.Count == 0) sb.Append("<color=#FFFFFFAA>(chưa ai đánh trúng thành)</color>");
            for (int i = 0; i < top.Count; i++)
                sb.Append($"{i + 1}. <b>{top[i].name}</b>  <color=#FFFFFFAA>— {top[i].damage}</color>\n");
            resultsTop.text = sb.ToString();

            sb.Clear();
            void Title(string label, MatchStats.Entry e, int value)
            {
                if (e != null) sb.Append($"<color=#FFC83A>{label}:</color> <b>{e.name}</b> <color=#FFFFFFAA>({value})</color>\n");
            }
            var loyal = s.MostLoyal();
            var captured = s.MostCaptured();
            var lost = s.MostLost();
            var spawned = s.MostSpawned();
            Title("Tù binh trung thành", loyal, loyal?.prisonerKills ?? 0);
            Title("Bị bắt nhiều nhất", captured, captured?.captured ?? 0);
            Title("Bị hạ nhiều nhất", lost, lost?.unitsLost ?? 0);
            Title("Đông quân nhất", spawned, spawned?.unitsSpawned ?? 0);
            resultsTitles.text = sb.ToString();
            resultsFooter.text = $"Ván mới sau {Mathf.CeilToInt(match.TimeLeft)}s · comment <b>join</b>";
        }
    }
}
