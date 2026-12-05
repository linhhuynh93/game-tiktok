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
        [SerializeField] LiveOps liveOps;
        [SerializeField] ViewerProgress progress;
        [SerializeField] FreeArmy freeArmy;

        [Header("Vị trí (pixel ở khung 1080x1920, tính từ mép trên)")]
        [SerializeField] float topY = 250f;
        [SerializeField] float bannerY = 520f;
        [SerializeField] float waveBannerY = 1010f;
        [Tooltip("Bề rộng cột giữa (ô LIVE + thanh máu); hai bảng bên chiếm phần còn lại.")]
        [SerializeField] float centerWidth = 356f;
        [Tooltip("Bề rộng mỗi bảng bên (cách gọi quân / bình chọn).")]
        [SerializeField] float sidePanelWidth = 332f;
        [Tooltip("Thẻ \"Chuẩn bị công thành\" (tâm, px từ trên) – dưới chồng banner quà.")]
        [SerializeField] float lobbyY = 628f;
        [Tooltip("Bảng \"cách gọi quân\" bên trái: mép trên (px từ trên xuống).")]
        [SerializeField] float legendY = 250f;
        [Tooltip("Bảng bình chọn / vượt ngục bên phải: mép trên (px).")]
        [SerializeField] float opsY = 250f;
        [Tooltip("Bảng cách gọi quân: mỗi trang hiện chừng này giây rồi lật.")]
        [SerializeField] float legendPageSec = 7f;
        [Tooltip("Màn kết quả: sau chừng này giây chuyển sang bảng xếp hạng.")]
        [SerializeField] float leaderboardAfterSec = 6.5f;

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
        static readonly Color Teal = new(0.2f, 0.75f, 0.85f, 1f);
        const float BannerW = 760f, BannerH = 96f;
        // Side panels: see-through so the table shows behind them.
        static readonly Color PanelFill = new(0.05f, 0.04f, 0.035f, 0.68f);
        static readonly Color PanelRimGold = new(1f, 0.78f, 0.22f, 0.55f);
        static readonly Color PanelRimTeal = new(0.25f, 0.75f, 0.85f, 0.55f);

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
            public bool lowPriority;
        }
        readonly List<Banner> banners = new();
        readonly Stack<Banner> bannerPool = new();

        CanvasGroup waveGroup;
        RectTransform waveRt;
        TextMeshProUGUI waveText, waveSub;
        float waveShownAt = -99f;

        CanvasGroup legendGroup;
        RectTransform legendRt;
        TextMeshProUGUI legendText;
        readonly List<string> legendPages = new();
        int legendPage;
        float legendFlipAt;

        CanvasGroup opsGroup;
        RectTransform opsRt;
        TextMeshProUGUI opsText;
        Image opsRim;

        CanvasGroup lobbyGroup;
        const float LobbyH = 196f;
        const float ResultsTop = 470f, ResultsH = 900f;
        TextMeshProUGUI lobbySub;

        CanvasGroup resultsGroup;
        TextMeshProUGUI resultsTitle, resultsSub, resultsTop, resultsTitles, resultsFooter;
        float resultsShownAt;
        int lastSecond = -1;
        // Change keys: rebuild HUD strings only when what they show changes (no garbage per frame).
        int lastHpPct = -1, lobbyKey = -1, resultsKey = -1, opsKey = int.MinValue;

        void Start()
        {
            Build();
            if (match != null)
            {
                match.WaveStarted += OnWave;
                match.MatchEnded += OnEnded;
            }
            if (spawner != null)
            {
                spawner.GiftSpawned += OnGift;
                spawner.RevengeGranted += OnRevenge;
            }
            if (units != null) units.UnitCaptured += OnCaptured;
            if (liveOps != null)
            {
                liveOps.VoteApplied += OnVoteApplied;
                liveOps.JailbreakDone += OnJailbreak;
                liveOps.GoldenHourStarted += OnGoldenHour;
            }
            if (freeArmy != null)
            {
                freeArmy.Invite += OnFreeArmyInvite;
                freeArmy.Adopted += OnFreeArmyAdopted;
            }
        }

        void OnDestroy()
        {
            if (match != null)
            {
                match.WaveStarted -= OnWave;
                match.MatchEnded -= OnEnded;
            }
            if (spawner != null)
            {
                spawner.GiftSpawned -= OnGift;
                spawner.RevengeGranted -= OnRevenge;
            }
            if (units != null) units.UnitCaptured -= OnCaptured;
            if (liveOps != null)
            {
                liveOps.VoteApplied -= OnVoteApplied;
                liveOps.JailbreakDone -= OnJailbreak;
                liveOps.GoldenHourStarted -= OnGoldenHour;
            }
            if (freeArmy != null)
            {
                freeArmy.Invite -= OnFreeArmyInvite;
                freeArmy.Adopted -= OnFreeArmyAdopted;
            }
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
            // Centre column between the two side panels (all three start at topY, under TikTok's own overlay).
            var pill = UiKit.Panel("StatusPill", root, Dark).rectTransform.Place(top, top, new Vector2(0f, -topY), new Vector2(centerWidth, 70f));
            var chip = UiKit.Panel("LiveChip", pill, Red).rectTransform.Place(new Vector2(0f, 0.5f), new Vector2(0f, 0.5f), new Vector2(10f, 0f), new Vector2(86f, 46f));
            var live = UiKit.Text("Live", chip, 25f, Color.white, TextAlignmentOptions.Center, bold: true, shadow: false);
            live.rectTransform.Stretch();
            live.text = "LIVE";
            phaseText = UiKit.Text("Phase", pill, 29f, Color.white, TextAlignmentOptions.Center, bold: true);
            phaseText.rectTransform.Stretch();
            phaseText.rectTransform.offsetMin = new Vector2(100f, 0f);
            phaseText.rectTransform.offsetMax = new Vector2(-8f, 0f);
            phaseText.textWrappingMode = TextWrappingModes.NoWrap;
            phaseText.enableAutoSizing = true;
            phaseText.fontSizeMin = 20f;
            phaseText.fontSizeMax = 29f;
            // TikTok already shows the viewer count; no room for it in the narrow pill.
            viewersText = UiKit.Text("Viewers", pill, 22f, new Color(1f, 1f, 1f, 0.8f), TextAlignmentOptions.Right);
            viewersText.gameObject.SetActive(false);

            // --- Castle HP bar ---
            var bar = UiKit.Panel("CastleHp", root, Dark).rectTransform.Place(top, top, new Vector2(0f, -topY - 82f), new Vector2(centerWidth, 54f));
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
            hpText = UiKit.Text("Label", bar, 28f, Color.white, TextAlignmentOptions.Center, bold: true);
            hpText.rectTransform.Stretch();

            // --- "How to call troops" legend: always up (except on the results board) so viewers
            // who arrive mid-match know what to comment or send. Left side, above TikTok's comments.
            // Gold rim + near-opaque inside: the walnut table is as dark as the panel itself.
            var legend = UiKit.Panel("Legend", root, PanelFill).rectTransform
                .Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(14f, -legendY), new Vector2(sidePanelWidth, 300f));
            legendRt = legend;
            legendGroup = legend.gameObject.AddComponent<CanvasGroup>();
            UiKit.Panel("Rim", legend, PanelRimGold, UiKit.Frame).rectTransform.Stretch();
            legendText = UiKit.Text("Text", legend, 24f, Color.white, TextAlignmentOptions.TopLeft);
            legendText.rectTransform.Stretch(12f);
            legendText.lineSpacing = -4f;
            BuildLegend(legendPages);
            legendText.text = legendPages.Count > 0 ? legendPages[0] : "";
            legendFlipAt = Time.time;

            // --- Right panel: wave vote, active bonus, jailbreak meter, golden hour ---
            var ops = UiKit.Panel("LiveOps", root, PanelFill);
            opsRt = ops.rectTransform.Place(new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-14f, -opsY), new Vector2(sidePanelWidth, 200f));
            opsGroup = opsRt.gameObject.AddComponent<CanvasGroup>();
            opsRim = UiKit.Panel("Rim", opsRt, PanelRimTeal, UiKit.Frame);
            opsRim.rectTransform.Stretch();
            opsText = UiKit.Text("Text", opsRt, 23f, Color.white, TextAlignmentOptions.TopLeft);
            opsText.rectTransform.Stretch(12f);
            opsText.lineSpacing = -4f;
            opsGroup.alpha = 0f;

            // --- Wave banner ---
            waveRt = UiKit.Node("WaveBanner", root).Place(top, new Vector2(0.5f, 0.5f), new Vector2(0f, -waveBannerY), new Vector2(1000f, 220f));
            waveGroup = waveRt.gameObject.AddComponent<CanvasGroup>();
            waveText = UiKit.Text("Title", waveRt, 120f, Color.white, TextAlignmentOptions.Center, bold: true);
            waveText.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(1000f, 150f));
            waveSub = UiKit.Text("Sub", waveRt, 36f, Gold, TextAlignmentOptions.Center, bold: true);
            waveSub.rectTransform.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), Vector2.zero, new Vector2(1000f, 60f));
            waveGroup.alpha = 0f;

            // --- Lobby card ---
            var lobby = UiKit.Panel("Lobby", root, new Color(0.05f, 0.04f, 0.035f, 0.66f)).rectTransform.Place(top, new Vector2(0.5f, 0.5f), new Vector2(0f, -lobbyY), new Vector2(900f, LobbyH));
            lobbyGroup = lobby.gameObject.AddComponent<CanvasGroup>();
            UiKit.Panel("Rim", lobby, PanelRimGold, UiKit.Frame).rectTransform.Stretch();
            var lt = UiKit.Text("Title", lobby, 60f, Gold, TextAlignmentOptions.Center, bold: true);
            lt.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -14f), new Vector2(860f, 80f));
            lt.text = "CHUẨN BỊ CÔNG THÀNH!";
            lobbySub = UiKit.Text("Sub", lobby, 34f, Color.white);
            lobbySub.rectTransform.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 14f), new Vector2(860f, 92f));

            // --- Results board ---
            var res = UiKit.Panel("Results", root, new Color(0.05f, 0.04f, 0.03f, 0.93f)).rectTransform
                .Place(top, top, new Vector2(0f, -ResultsTop), new Vector2(960f, ResultsH));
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

        void OnVoteApplied(int option, int wave)
        {
            var o = option >= 0 ? liveOps.Config.voteOptions[option] : null;
            if (o != null) waveSub.text = $"Chat chọn: {o.label} · {o.hint}";
        }

        void OnGoldenHour()
        {
            var c = liveOps.Config;
            waveText.text = "GIỜ VÀNG!";
            waveSub.text = $"Quà x{c.goldenHourMultiplier:0.#} quân trong {c.goldenHourSec:0} giây cuối";
            waveShownAt = Time.time;
        }

        void OnJailbreak(Unit u, string helper) =>
            ShowBanner($"jail:{u.UserId}:{u.SpawnSeq}", $"<b>{u.DisplayName}</b> vượt ngục thành công!",
                helper == u.DisplayName ? "Tự tháo dây chạy thoát!" : $"Chat cứu ra · cú chót của {helper}", Teal);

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
            string boost = "";
            if (liveOps != null && liveOps.LastGiftMultiplier > 1.01f)
            {
                if (liveOps.LastCombo > 1) boost += $" · <color=#FF7A2E><b>COMBO x{liveOps.LastCombo}</b></color>";
                if (liveOps.GoldenHour) boost += " · <color=#FFC83A><b>GIỜ VÀNG</b></color>";
            }
            ShowBanner($"gift:{ev.user?.id}:{ev.gift.name}", $"<b>{name}</b> tặng {count}{ev.gift.name}",
                $"+{n} quân · {tierLabel}{boost}", color);
            if (coins >= epicGiftCoins)
            {
                waveText.text = "QUÀ KHỦNG!";
                waveSub.text = $"{name} tặng {count}{ev.gift.name}";
                waveShownAt = Time.time;
            }
        }

        void OnRevenge(string userId, string name, int n)
        {
            string unit = spawner.Rules != null && spawner.Rules.onHandHit.Count > 0 && spawner.Rules.onHandHit[0].type != null
                ? spawner.Rules.onHandHit[0].type.displayName : "lính";
            ShowBanner($"rev:{userId}", $"<b>{name}</b> bị bàn tay trêu!", $"+{n} {unit} báo thù", Teal, lowPriority: true);
        }

        void OnCaptured(Unit u)
        {
            if (u.IsBot) return; // free army: no news
            ShowBanner($"cap:{u.UserId}:{u.SpawnSeq}", $"<b>{u.DisplayName}</b> bị bắt làm tù binh!", "Bắn tên cho thành · thả tim để tháo dây", Green);
        }

        static readonly Color Grey = new(0.7f, 0.7f, 0.7f, 1f);

        void OnFreeArmyInvite(string joinWord) =>
            ShowBanner("freearmy:invite", $"Comment <color=#FFC83A>{joinWord}</color> để thay chỗ lính tự do!",
                "Lính xám là quân của game · vào là có lính mang tên bạn", Grey, lowPriority: true);

        void OnFreeArmyAdopted(string viewer, string botName, int n) =>
            ShowBanner($"freearmy:adopt:{viewer}", $"<b>{viewer}</b> thay chỗ {botName}!",
                $"Nhận ngay {n} lính đang đánh", Teal);

        // ------------------------------------------------------------------ banners

        /// <param name="lowPriority">Skipped when the banner stack is busy, so it never pushes a gift card out.</param>
        public void ShowBanner(string key, string title, string sub, Color color, bool lowPriority = false)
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
            if (lowPriority)
            {
                // At most one low-priority card at a time, and always leave room for a gift.
                if (banners.Count >= MaxBanners - 1) return;
                foreach (var other in banners) if (other.lowPriority) return;
            }
            if (banners.Count >= MaxBanners) RecycleBanner(banners[0]);

            var bn = bannerPool.Count > 0 ? bannerPool.Pop() : CreateBanner();
            bn.rt.gameObject.SetActive(true);
            bn.key = key;
            bn.lowPriority = lowPriority;
            bn.back.color = color;
            bn.title.text = title;
            bn.sub.text = sub;
            bn.born = Time.time;
            bn.slot = banners.Count;
            banners.Add(bn);
        }

        Banner CreateBanner()
        {
            // See-through card: dark glass + thin coloured rim (the colour says what kind of news it is).
            var rt = UiKit.Node("Banner", root).Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(BannerW, BannerH));
            var b = new Banner { rt = rt, group = rt.gameObject.AddComponent<CanvasGroup>() };
            UiKit.Panel("Fill", rt, new Color(0.05f, 0.04f, 0.035f, 0.5f)).rectTransform.Stretch();
            b.back = UiKit.Panel("Rim", rt, Gold, UiKit.Frame);
            b.back.rectTransform.Stretch();
            b.title = UiKit.Text("Title", rt, 34f, Color.white, TextAlignmentOptions.Left, shadow: true);
            b.title.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(26f, -8f), new Vector2(BannerW - 52f, 46f));
            b.sub = UiKit.Text("Sub", rt, 27f, new Color(1f, 0.9f, 0.6f), TextAlignmentOptions.Left);
            b.sub.rectTransform.Place(new Vector2(0f, 0f), new Vector2(0f, 0f), new Vector2(26f, 8f), new Vector2(BannerW - 52f, 38f));
            return b;
        }

        void RecycleBanner(Banner b)
        {
            banners.Remove(b);
            b.rt.gameObject.SetActive(false);
            bannerPool.Push(b);
        }

        /// <summary>
        /// Top of the free screen area below the HUD cards (px from the top): other overlays
        /// (speech bubble) stay under it. Larger while the lobby card is up.
        /// </summary>
        public static float ReservedTopPx { get; private set; } = 560f;

        /// <summary>Fewer banners while the lobby card is up: they hang over the table there.</summary>
        int MaxBanners => (lobbyGroup != null && lobbyGroup.alpha > 0.5f) || (resultsGroup != null && resultsGroup.alpha > 0.5f)
            ? Mathf.Min(2, maxBanners) : maxBanners;

        /// <summary>Banners start under the lobby card while it is showing.</summary>
        float BannerTop()
        {
            float underLobby = lobbyY + LobbyH * 0.5f + 14f;
            float top = Mathf.Lerp(bannerY, Mathf.Max(bannerY, underLobby), lobbyGroup != null ? lobbyGroup.alpha : 0f);
            // Results board: banners go under it instead of over its lists.
            return Mathf.Lerp(top, ResultsTop + ResultsH + 14f, resultsGroup != null ? resultsGroup.alpha : 0f);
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
                b.rt.anchoredPosition = new Vector2(-1100f * slideIn, -BannerTop() - b.slot * (BannerH + 12f));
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

            lobbyGroup.alpha = Mathf.MoveTowards(lobbyGroup.alpha, match.State == MatchState.Lobby ? 1f : 0f, 5f * Time.deltaTime);
            UpdateLegendPage();
            ReservedTopPx = match.State == MatchState.Ended
                ? ResultsTop + ResultsH + 16f + banners.Count * (BannerH + 12f) // under the board and its banners
                : Mathf.Max(Mathf.Lerp(bannerY + 40f, lobbyY + LobbyH * 0.5f + 16f, lobbyGroup.alpha),
                    banners.Count > 0 ? BannerTop() + banners.Count * (BannerH + 12f) + 4f : 0f); // never over a banner
            UpdateOps();
            // Fit the panel to the text (the font may only be ready after the first frame).
            float lh = legendText.preferredHeight + 24f;
            if (Mathf.Abs(legendRt.sizeDelta.y - lh) > 1f) legendRt.sizeDelta = new Vector2(legendRt.sizeDelta.x, lh);
            legendGroup.alpha = Mathf.MoveTowards(legendGroup.alpha, match.State == MatchState.Ended ? 0f : 1f, 4f * Time.deltaTime);
            int lk = match.State != MatchState.Lobby ? -1
                : Mathf.CeilToInt(match.TimeLeft) * 2 + (match.LobbyExtendedSec > 0f ? 1 : 0);
            bool lobbyChanged = lk != lobbyKey;
            lobbyKey = lk;
            if (lk >= 0 && lobbyChanged)
                lobbySub.text = $"Comment <b><color=#FFC83A>join</color></b> để gọi lính\nBắt đầu sau {Mathf.CeilToInt(match.TimeLeft)}s"
                                + (match.LobbyExtendedSec > 0f ? " <color=#FFFFFFAA>(chờ thêm người vào)</color>" : "");

            bool ended = match.State == MatchState.Ended;
            resultsGroup.alpha = ended ? Mathf.Clamp01((Time.time - resultsShownAt - 1.2f) / 0.4f) : 0f; // let the castle fall first
            // Name tags would show through the board and mix with its lists.
            if (FontProvider.Instance != null) FontProvider.Instance.SetLabelAlpha(1f - 0.9f * resultsGroup.alpha);
            if (ended)
            {
                int rk = Mathf.CeilToInt(match.TimeLeft) * 2 + (Time.time - resultsShownAt > leaderboardAfterSec ? 1 : 0) + (match.Halted ? 100000 : 0);
                if (rk != resultsKey)
                {
                    resultsKey = rk;
                    UpdateResults();
                }
            }
            else resultsKey = -1;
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
                    MatchState.Playing when liveOps != null && liveOps.GoldenHour =>
                        $"<color=#FFC83A>GIỜ VÀNG</color> · {UiKit.Clock(match.TimeLeft)}",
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
            int pct = Mathf.CeilToInt(f * 100f);
            if (pct != lastHpPct)
            {
                lastHpPct = pct;
                hpText.text = $"THÀNH {pct}%";
            }
        }

        /// <summary>Legend text from ArmyRules, so rebalancing the asset updates the screen.</summary>
        /// <summary>
        /// Legend pages from ArmyRules (rebalancing the asset updates the screen): free ways first,
        /// then gifts. Big enough to read on a phone, so it flips instead of listing everything.
        /// </summary>
        void BuildLegend(List<string> pages)
        {
            pages.Clear();
            var r = spawner != null ? spawner.Rules : null;
            if (r == null) return;
            var sb = new StringBuilder();
            void Row(string how, List<SpawnGrant> grants, int maxNames = 2)
            {
                string what = Names(grants, maxNames);
                if (what.Length > 0) sb.Append($"<b>{how}</b> <color=#FFFFFFB0>→</color> {what}\n");
            }

            var tiers = new List<GiftTier>(r.giftTiers);
            tiers.Sort((a, b) => a.minCoinsPerGift.CompareTo(b.minCoinsPerGift));
            int pageCount = tiers.Count > 0 ? 2 : 1;
            string Header(string title, int page) =>
                $"<color=#FFC83A><b>{title}</b></color>" +
                (pageCount > 1 ? $" <size=70%><color=#FFFFFF90>{page}/{pageCount}</color></size>" : "") + "\n";

            // Page 1: free.
            sb.Append(Header("GỌI QUÂN MIỄN PHÍ", 1));
            string join = r.joinKeywords != null && r.joinKeywords.Length > 0 ? r.joinKeywords[0] : "join";
            Row($"Comment <color=#FFC83A>{join}</color>", r.onJoin);
            Row($"{r.likesPerReward} tim", r.onLikeReward);
            Row("Follow", r.onFollow);
            Row("Share", r.onShare);
            if (r.laneLeftWords?.Length > 0 && r.laneRightWords?.Length > 0)
                sb.Append($"<b><color=#FFC83A>{r.laneLeftWords[0]}</color>/<color=#FFC83A>{r.laneRightWords[0]}</color>/<color=#FFC83A>{(r.laneMiddleWords?.Length > 0 ? r.laneMiddleWords[0] : "giữa")}</color></b> → hướng\n");
            if (r.onHandHit != null && r.onHandHit.Count > 0)
                sb.Append($"<color=#5FD3E6>Bị tay trêu → +{Names(r.onHandHit, 1)}</color>\n");
            pages.Add(sb.ToString().TrimEnd('\n'));

            // Page 2: gifts.
            if (tiers.Count == 0) return;
            sb.Clear();
            sb.Append(Header("TẶNG QUÀ (xu)", 2));
            foreach (var t in tiers)
                Row($"{Mathf.Max(1, t.minCoinsPerGift)}+", t.grants, t.minCoinsPerGift <= 1 ? 2 : 1);
            sb.Append("<size=85%><color=#FFFFFFB0>Tặng liên tục = combo x2</color></size>");
            pages.Add(sb.ToString().TrimEnd('\n'));
        }

        void UpdateLegendPage()
        {
            if (legendPages.Count == 0) return;
            float age = Time.time - legendFlipAt;
            if (legendPages.Count > 1 && age > legendPageSec)
            {
                legendPage = (legendPage + 1) % legendPages.Count;
                legendText.text = legendPages[legendPage];
                legendFlipAt = Time.time;
                age = 0f;
            }
            legendText.alpha = Mathf.Clamp01(age / 0.3f); // fade the new page in
        }

        static string Names(List<SpawnGrant> grants, int maxNames)
        {
            if (grants == null) return "";
            var names = new List<string>();
            foreach (var g in grants)
            {
                if (g?.type == null || names.Count >= maxNames) continue;
                bool fixedCount = g.perCoin <= 0f && g.perGiftItem <= 0;
                string n = fixedCount && g.baseCount > 1 ? $"{g.baseCount} {g.type.displayName}" : g.type.displayName;
                if (!names.Contains(n)) names.Add(n);
            }
            return string.Join(" + ", names);
        }

        void UpdateResults()
        {
            if (progress != null && progress.Config != null && progress.Config.progressEnabled
                && Time.time - resultsShownAt > leaderboardAfterSec)
            {
                UpdateLeaderboard();
                return;
            }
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
            var avenged = s.MostAvenged();
            var flown = s.MostFlown();
            if (flown != null) sb.Append($"<color=#FFC83A>Bay xa nhất:</color> <b>{flown.name}</b> <color=#FFFFFFAA>({FunFx.FormatCm(flown.flightCm)})</color>\n");
            Title("Tù binh trung thành", loyal, loyal?.prisonerKills ?? 0);
            Title("Bị tay trêu nhiều nhất", avenged, avenged?.revenge ?? 0);
            Title("Bị bắt nhiều nhất", captured, captured?.captured ?? 0);
            Title("Bị hạ nhiều nhất", lost, lost?.unitsLost ?? 0);
            Title("Đông quân nhất", spawned, spawned?.unitsSpawned ?? 0);
            resultsTitles.text = sb.ToString();
            resultsFooter.text = ResultsFooter();
        }

        string ResultsFooter() => match.Halted
            ? "Nghỉ giải lao · ván mới sắp bắt đầu"
            : $"Ván mới sau {Mathf.CeilToInt(match.TimeLeft)}s · comment <b>join</b>";

        void UpdateLeaderboard()
        {
            int n = progress.Config.leaderboardSize;
            resultsTitle.text = "BẢNG XẾP HẠNG";
            resultsTitle.color = Gold;
            var ups = progress.LastLevelUps;
            resultsSub.text = ups.Count == 0 ? "Chơi càng nhiều, cấp càng cao, lính càng bền"
                : ups.Count == 1 ? $"<b>{ups[0].name}</b> lên <color=#FFC83A>Lv{ups[0].level}</color>!"
                : $"<b>{ups[0].name}</b> và {ups.Count - 1} người khác vừa lên cấp!";

            var sb = new StringBuilder("<color=#FFC83A><b>TOP BUỔI LIVE</b></color>\n");
            var session = progress.TopSession(Mathf.Min(n, 4)); // the upper block fits 4 rows
            if (session.Count == 0) sb.Append("<color=#FFFFFFAA>(chưa có ai)</color>");
            for (int i = 0; i < session.Count; i++)
                sb.Append($"{i + 1}. <color=#FFC83A>Lv{progress.Config.LevelForXp(session[i].xp)}</color> <b>{session[i].name}</b>  <color=#FFFFFFAA>— {session[i].sessionXp} XP</color>\n");
            resultsTop.text = sb.ToString();

            sb.Clear();
            sb.Append("<color=#FFC83A><b>TOP TUẦN</b></color>\n");
            var week = progress.TopWeek(n);
            if (week.Count == 0) sb.Append("<color=#FFFFFFAA>(chưa có ai)</color>");
            for (int i = 0; i < week.Count; i++)
                sb.Append($"{i + 1}. <color=#FFC83A>Lv{progress.Config.LevelForXp(week[i].xp)}</color> <b>{week[i].name}</b>  <color=#FFFFFFAA>— {week[i].weekXp} XP</color>\n");
            resultsTitles.text = sb.ToString();
            resultsFooter.text = ResultsFooter();
        }

        /// <summary>Right panel: what chat can do right now besides joining.</summary>
        void UpdateOps()
        {
            if (liveOps == null || liveOps.Config == null)
            {
                opsGroup.alpha = 0f;
                return;
            }
            var c = liveOps.Config;
            bool show = match.State != MatchState.Ended;
            int key = OpsKey();
            if (key == opsKey)
            {
                opsGroup.alpha = Mathf.MoveTowards(opsGroup.alpha, show && opsAny ? 1f : 0f, 4f * Time.deltaTime);
                return;
            }
            opsKey = key;
            var sb = new StringBuilder();
            bool any = false;
            if (liveOps.GoldenHour)
            {
                sb.Append($"<color=#FFC83A><b>GIỜ VÀNG · QUÀ x{c.goldenHourMultiplier:0.#}</b></color>\n");
                any = true;
            }
            if (match.State == MatchState.Playing && liveOps.ActiveVote is { } active)
            {
                sb.Append($"<color=#5FD3E6><b>ĐANG:</b></color> <b>{active.label}</b>\n<size=85%><color=#FFFFFFC0>{active.hint}</color></size>\n");
                any = true;
            }
            if (liveOps.VotingOpen && c.voteOptions.Length > 0)
            {
                if (any) sb.Append('\n');
                sb.Append($"<color=#FFC83A><b>BÌNH CHỌN ĐỢT {liveOps.VotingForWave}</b></color>\n<size=85%><color=#FFFFFFC0>comment 1, 2 hoặc 3</color></size>\n");
                int total = Mathf.Max(1, liveOps.TotalVotes);
                for (int i = 0; i < c.voteOptions.Length; i++)
                {
                    int v = liveOps.VoteCount(i);
                    sb.Append($"<b><color=#FFC83A>{i + 1}</color></b> {c.voteOptions[i].label}<pos=55%>{UiKit.Meter((float)v / total, 9, "#5FD3E6")} <color=#FFFFFFD0>{v}</color>\n");
                }
                any = true;
            }
            if (liveOps.JailbreakOpen)
            {
                if (any) sb.Append('\n');
                int p = liveOps.JailbreakPoints, need = liveOps.JailbreakNeeded;
                sb.Append($"<color=#5FD3E6><b>VƯỢT NGỤC</b></color> <color=#FFFFFFD0>{p}/{need}</color>\n")
                  .Append("<size=85%><color=#FFFFFFC0>comment <b>vượt ngục</b> · tù binh thả tim</color></size>\n")
                  .Append(UiKit.Meter((float)p / need, 28, "#5FD3E6")).Append('\n');
                any = true;
            }
            opsText.text = sb.ToString().TrimEnd('\n');
            opsRim.color = liveOps.GoldenHour ? PanelRimGold : PanelRimTeal;
            float h = opsText.preferredHeight + 24f;
            if (Mathf.Abs(opsRt.sizeDelta.y - h) > 1f) opsRt.sizeDelta = new Vector2(opsRt.sizeDelta.x, h);
            opsAny = any;
            opsGroup.alpha = Mathf.MoveTowards(opsGroup.alpha, show && any ? 1f : 0f, 4f * Time.deltaTime);
        }

        bool opsAny;

        /// <summary>Everything the ops panel shows, folded into one number.</summary>
        int OpsKey()
        {
            var h = new System.HashCode();
            h.Add(match.State);
            h.Add(liveOps.GoldenHour);
            h.Add(liveOps.ActiveOption);
            h.Add(liveOps.VotingOpen);
            h.Add(liveOps.VotingForWave);
            h.Add(liveOps.TotalVotes);
            for (int i = 0; i < liveOps.Config.voteOptions.Length; i++) h.Add(liveOps.VoteCount(i));
            h.Add(liveOps.JailbreakOpen);
            h.Add(liveOps.JailbreakPoints);
            return h.ToHashCode();
        }
    }
}
