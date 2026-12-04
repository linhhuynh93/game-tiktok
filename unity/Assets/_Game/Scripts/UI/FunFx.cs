using System.Collections.Generic;
using TinySiege.Audio;
using TinySiege.Bridge;
using TinySiege.Castle;
using TinySiege.Director;
using TinySiege.Hand;
using TinySiege.Units;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace TinySiege.UI
{
    /// <summary>
    /// Comedy layer on top of the battle (one screen-space canvas, pooled popups):
    /// - a viewer's comment pops up as a little speech bubble over their own soldier,
    /// - soldiers scream while flicked through the air, then land with a "boing" and their flight in cm,
    /// - the longest flight of the match gets a record banner and a line on the results board,
    /// - comic words (BÚNG! RẦM!!) at the hand's hits, "TRÚNG 5 ĐỨA!" for a big slam,
    /// - grouped damage numbers over the castle.
    /// Settings: FunConfig.
    /// </summary>
    public class FunFx : MonoBehaviour
    {
        [SerializeField] FunConfig config;
        [SerializeField] UnitManager units;
        [SerializeField] HandController hand;
        [SerializeField] BridgeClient bridge;
        [SerializeField] CastleController castle;
        [SerializeField] MatchDirector match;
        [SerializeField] SfxPlayer sfx;
        [SerializeField] GameHud hud;
        [SerializeField] int poolSize = 48;

        enum Kind { Word, Scream, Comment, Number, Distance }

        class Popup
        {
            public RectTransform rt;
            public CanvasGroup group;
            public TextMeshProUGUI text;
            public Image bg;
            public Image tail;
            public Kind kind;
            public Unit unit;
            public int gen;
            public Vector3 world;
            public float lift;      // world units above the anchor
            public float born, life, rise, punch, tilt;
            public bool active;
        }

        struct Flight
        {
            public Unit unit;
            public int gen;
            public Vector3 start;
            public Vector3 last;
            public float t0;
            public float still;
            public float maxDist;
        }

        readonly List<Popup> popups = new();
        readonly List<Flight> flights = new();
        readonly Dictionary<string, float> lastComment = new();
        readonly List<Vector3> slamHits = new();
        RectTransform canvasRt;
        Camera cam;
        int pendingDamage;
        float damageAt;
        float lastRecordBanner = -99f;

        static readonly Color Yellow = new(1f, 0.85f, 0.2f);
        static readonly Color Orange = new(1f, 0.62f, 0.22f);
        static readonly Color DamageRed = new(1f, 0.35f, 0.3f);

        public int ActivePopups { get; private set; }
        public int TrackedFlights => flights.Count;
        public string LastFlight { get; private set; } = "-";

        void Awake()
        {
            var canvas = GameHud.CreateCanvas("FunCanvas", 15, transform);
            canvasRt = (RectTransform)canvas.transform;
        }

        void OnEnable()
        {
            if (hand != null)
            {
                hand.UnitHit += OnUnitHit;
                hand.ActionImpact += OnImpact;
            }
            if (bridge != null) bridge.EventReceived += OnEvent;
            if (castle != null) castle.Damaged += OnCastleDamaged;
            if (match != null) match.StateChanged += OnState;
        }

        void OnDisable()
        {
            if (hand != null)
            {
                hand.UnitHit -= OnUnitHit;
                hand.ActionImpact -= OnImpact;
            }
            if (bridge != null) bridge.EventReceived -= OnEvent;
            if (castle != null) castle.Damaged -= OnCastleDamaged;
            if (match != null) match.StateChanged -= OnState;
        }

        void OnState(MatchState s)
        {
            if (s == MatchState.Lobby) lastComment.Clear();
        }

        // ------------------------------------------------------------------ events

        void OnEvent(BridgeEvent ev)
        {
            if (config == null || !config.commentBubbles || ev.type != "comment" || ev.user == null || ev.comment == null) return;
            if (ev.comment.filtered || string.IsNullOrWhiteSpace(ev.comment.text)) return;
            string id = ev.user.id ?? "";
            if (lastComment.TryGetValue(id, out float t) && Time.time - t < config.commentUserCooldownSec) return;
            var u = units != null ? units.FindUserUnit(id) : null;
            if (u == null || u.Hidden || !u.IsAlive) return;
            if (CountActive(Kind.Comment) >= config.maxCommentBubbles) return;
            lastComment[id] = Time.time;

            string text = ev.comment.text.Trim();
            if (text.Length > config.commentMaxChars) text = text.Substring(0, config.commentMaxChars - 1) + "…";
            // Plain text only: a viewer's "<b>" must not turn into markup.
            text = text.Replace("<", "‹").Replace(">", "›");
            var p = Spawn(Kind.Comment, text, 30f, new Color(0.1f, 0.08f, 0.08f), u, 1.8f, config.commentSec);
            p.rise = 10f;
            p.punch = 0.5f;
            Play(Sfx.Pop, 0.6f);
        }

        void OnUnitHit(HandAction action, Unit u)
        {
            if (config == null || u == null) return;
            switch (action)
            {
                case HandAction.Flick:
                case HandAction.Slam:
                    if (action == HandAction.Slam) slamHits.Add(u.transform.position);
                    if (!u.IsHeavy) Track(u);
                    break;
                case HandAction.Pinch:
                case HandAction.Capture:
                    if (Random.value < config.screamChance) Scream(u, config.pinchedLines, 0.25f);
                    break;
            }
        }

        void OnImpact(HandAction action, Unit u, int count)
        {
            if (config == null) return;
            switch (action)
            {
                case HandAction.Flick:
                    if (u == null) break;
                    if (hand.LastFlickSuper) Word(u.transform.position, config.superFlickWord, Orange, 96f).life = 1.2f;
                    else Word(u.transform.position, Pick(config.flickWords), Yellow, 70f);
                    break;
                case HandAction.Pinch:
                    if (u != null) Word(u.transform.position, Pick(config.pinchWords), Color.white, 56f);
                    break;
                case HandAction.Slam:
                {
                    Vector3 c = Vector3.zero;
                    foreach (var p in slamHits) c += p;
                    c = slamHits.Count > 0 ? c / slamHits.Count : (castle != null ? castle.Center : Vector3.zero);
                    slamHits.Clear();
                    Word(c, Pick(config.slamWords), Orange, 92f);
                    if (count >= config.slamComboMin)
                    {
                        var p = Word(c, $"TRÚNG {count} ĐỨA!", Yellow, 60f);
                        p.lift = 2.6f;
                        p.born += 0.12f; // just after the big word
                        p.life = 1.4f;
                    }
                    break;
                }
            }
        }

        void OnCastleDamaged(int amount, string userId, string name)
        {
            if (config == null || !config.damageNumbers || amount <= 0) return;
            if (pendingDamage == 0) damageAt = Time.time;
            pendingDamage += amount;
        }

        // ------------------------------------------------------------------ flights

        void Track(Unit u)
        {
            for (int i = 0; i < flights.Count; i++)
                if (flights[i].unit == u) return;
            var pos = u.transform.position;
            flights.Add(new Flight { unit = u, gen = u.Generation, start = pos, last = pos, t0 = Time.time });
            if (Random.value < config.screamChance) Scream(u, config.screams, 0.9f);
            Play(Sfx.Whee, 0.8f);
        }

        void UpdateFlights(float dt)
        {
            for (int i = flights.Count - 1; i >= 0; i--)
            {
                var f = flights[i];
                var u = f.unit;
                if (u == null || !u.gameObject.activeSelf || u.Generation != f.gen) { flights.RemoveAt(i); continue; }
                var pos = u.transform.position;
                float d = Horizontal(pos - f.start);
                if (d > f.maxDist) f.maxDist = d;
                float age = Time.time - f.t0;

                bool done = false, offTable = false;
                switch (u.State)
                {
                    case UnitState.Knocked:
                    case UnitState.Held:
                        break;
                    case UnitState.Flung:
                        // Dead body: landed once it stops moving.
                        f.still = (pos - f.last).sqrMagnitude < 0.0004f ? f.still + dt : 0f;
                        done = age > 0.35f && f.still > 0.12f;
                        break;
                    case UnitState.Away:
                        offTable = true;
                        done = true;
                        f.maxDist = Mathf.Max(f.maxDist, Horizontal(u.ExitPoint - f.start));
                        pos = u.ExitPoint;
                        break;
                    default: // Stunned, Marching, Dying, ...: back on the table
                        done = age > 0.1f;
                        break;
                }
                f.last = pos;
                if (age > 4f) done = true;
                if (!done) { flights[i] = f; continue; }
                flights.RemoveAt(i);
                Landed(u, pos, f.maxDist * config.cmPerUnit, offTable);
            }
        }

        void Landed(Unit u, Vector3 at, float cm, bool offTable)
        {
            if (!config.flightDistance) return;
            if (offTable)
            {
                var w = Word(at, config.offTableText, DamageRed, 50f);
                w.lift = 0.6f;
            }
            else Play(Sfx.Boing, 0.7f);
            if (cm < config.minShowCm) return;
            // A big slam lands many at once: show the distance only while few numbers are up (records still count).
            if (CountActive(Kind.Distance) < config.maxDistanceLabels)
            {
                var p = Spawn(Kind.Distance, $"bay {FormatCm(cm)}", 40f, Yellow, null, offTable ? 1.6f : 1.1f, 1.6f);
                p.world = at;
                p.rise = 70f;
                p.punch = 0.6f;
            }
            LastFlight = $"{u.DisplayName} {FormatCm(cm)}{(offTable ? " (rớt)" : "")}";

            // Records: viewers only, during a match.
            if (u.IsBot || match == null || match.State != MatchState.Playing || cm < config.minRecordCm) return;
            if (!match.Stats.AddFlight(u.UserId, u.DisplayName, cm)) return;
            if (Time.time - lastRecordBanner < 5f) return;
            lastRecordBanner = Time.time;
            if (hud != null)
                hud.ShowBanner("fly:record", $"KỶ LỤC BAY XA: <b>{u.DisplayName}</b> {FormatCm(cm)}!",
                    "Bị tay búng bay xa nhất ván này", Yellow);
            Play(Sfx.Record, 0.8f);
        }

        public static string FormatCm(float cm)
        {
            int c = Mathf.RoundToInt(cm);
            return c < 100 ? $"{c}cm" : $"{c / 100}m{c % 100:00}";
        }

        static float Horizontal(Vector3 v) => new Vector2(v.x, v.z).magnitude;

        // ------------------------------------------------------------------ popups

        void Scream(Unit u, string[] lines, float lift)
        {
            if (lines == null || lines.Length == 0 || CountActive(Kind.Scream) >= config.maxScreams) return;
            var p = Spawn(Kind.Scream, Pick(lines), 34f, Color.white, u, lift + 0.9f, 1.1f);
            p.rise = 20f;
            p.punch = 0.4f;
            p.tilt = Random.Range(-8f, 8f);
        }

        Popup Word(Vector3 world, string text, Color color, float size)
        {
            var p = Spawn(Kind.Word, $"<b>{text}</b>", size, color, null, 1.2f, 0.9f);
            p.world = world;
            p.rise = 70f;
            p.punch = 0.9f;
            p.tilt = Random.Range(-12f, 12f);
            return p;
        }

        Popup Spawn(Kind kind, string text, float size, Color color, Unit follow, float lift, float life)
        {
            Popup p = null;
            foreach (var q in popups)
                if (!q.active) { p = q; break; }
            if (p == null)
            {
                if (popups.Count < poolSize) popups.Add(p = Create());
                else
                {
                    // Pool full: reuse the oldest.
                    p = popups[0];
                    foreach (var q in popups) if (q.born < p.born) p = q;
                }
            }
            p.active = true;
            p.kind = kind;
            p.unit = follow;
            p.gen = follow != null ? follow.Generation : 0;
            p.world = follow != null ? follow.transform.position : Vector3.zero;
            p.lift = lift;
            p.born = Time.time;
            p.life = life;
            p.rise = 0f;
            p.punch = 0f;
            p.tilt = 0f;
            p.rt.gameObject.SetActive(true);
            p.text.text = text;
            p.text.fontSize = size;
            p.text.color = color;

            bool bubble = kind == Kind.Comment;
            p.bg.enabled = bubble;
            p.tail.enabled = bubble;
            float maxW = bubble ? 420f : 900f;
            var pref = p.text.GetPreferredValues(text, maxW - (bubble ? 36f : 0f), 0f);
            float w = Mathf.Min(maxW, pref.x + (bubble ? 36f : 8f));
            p.rt.sizeDelta = new Vector2(w, pref.y + (bubble ? 18f : 4f));
            p.text.rectTransform.offsetMin = bubble ? new Vector2(18f, 9f) : Vector2.zero;
            p.text.rectTransform.offsetMax = bubble ? new Vector2(-18f, -9f) : Vector2.zero;
            p.rt.SetAsLastSibling();
            return p;
        }

        Popup Create()
        {
            var rt = UiKit.Node("Popup", canvasRt);
            rt.anchorMin = rt.anchorMax = Vector2.zero;
            rt.pivot = new Vector2(0.5f, 0f);
            var p = new Popup { rt = rt, group = rt.gameObject.AddComponent<CanvasGroup>() };
            p.bg = UiKit.Panel("Bubble", rt, new Color(1f, 1f, 1f, 0.88f));
            p.bg.rectTransform.Stretch();
            p.tail = UiKit.Panel("Tail", rt, new Color(1f, 1f, 1f, 0.88f), UiKit.TriangleDown);
            p.tail.type = Image.Type.Simple;
            p.tail.rectTransform.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(26f, 16f));
            p.text = UiKit.Text("Text", rt, 30f, Color.white, TextAlignmentOptions.Center, bold: true, shadow: true);
            p.text.rectTransform.Stretch();
            p.text.overflowMode = TextOverflowModes.Overflow;
            rt.gameObject.SetActive(false);
            return p;
        }

        int CountActive(Kind k)
        {
            int n = 0;
            foreach (var p in popups) if (p.active && p.kind == k) n++;
            return n;
        }

        void Recycle(Popup p)
        {
            p.active = false;
            p.unit = null;
            p.rt.gameObject.SetActive(false);
        }

        void LateUpdate()
        {
            float dt = Time.deltaTime;
            if (config != null) UpdateFlights(dt);
            FlushDamage();

            if (cam == null) cam = Camera.main;
            if (cam == null) return;
            var size = canvasRt.rect.size;
            float topLimit = size.y - Mathf.Max(560f, GameHud.ReservedTopPx);
            int active = 0;
            foreach (var p in popups)
            {
                if (!p.active) continue;
                float age = Time.time - p.born;
                if (age > p.life) { Recycle(p); continue; }
                active++;
                if (age < 0f) { p.group.alpha = 0f; continue; }

                if (p.unit != null)
                {
                    if (p.unit.Generation != p.gen || !p.unit.gameObject.activeSelf) p.unit = null; // keep last spot
                    else if (p.unit.Hidden && p.kind == Kind.Comment) { Recycle(p); active--; continue; }
                    else p.world = p.unit.transform.position;
                }
                Vector3 sp = cam.WorldToScreenPoint(p.world + Vector3.up * p.lift);
                if (sp.z < 0f) { p.group.alpha = 0f; continue; }
                RectTransformUtility.ScreenPointToLocalPointInRectangle(canvasRt, sp, null, out var local);
                var pos = local + size * 0.5f;
                float k = age / p.life;
                pos.y += p.rise * Mathf.Sin(Mathf.Min(1f, k * 1.6f) * Mathf.PI * 0.5f);
                float half = p.rt.sizeDelta.x * 0.5f;
                pos.x = Mathf.Clamp(pos.x, half + 10f, size.x - half - 10f);
                pos.y = Mathf.Min(pos.y, topLimit - p.rt.sizeDelta.y);
                p.rt.anchoredPosition = pos;
                float pop = p.punch > 0f ? 1f + p.punch * Mathf.Max(0f, 1f - age / 0.18f) : 1f;
                float grow = Mathf.Lerp(0.5f, 1f, UiKit.Pop(age / 0.15f));
                p.rt.localScale = Vector3.one * (grow * pop);
                p.rt.localRotation = Quaternion.Euler(0f, 0f, p.tilt);
                p.group.alpha = Mathf.Clamp01(age / 0.06f) * Mathf.Clamp01((p.life - age) / 0.3f);
            }
            ActivePopups = active;
        }

        void FlushDamage()
        {
            if (pendingDamage <= 0 || Time.time - damageAt < (config != null ? config.damageGroupSec : 0.35f)) return;
            int amount = pendingDamage;
            pendingDamage = 0;
            if (castle == null) return;
            var at = castle.Center + new Vector3(Random.Range(-1.2f, 1.2f), 0f, Random.Range(-0.6f, 0.6f));
            float size = Mathf.Clamp(34f + amount * 0.4f, 34f, 64f);
            var p = Spawn(Kind.Number, $"<b>-{amount}</b>", size, DamageRed, null, 2.2f, 0.8f);
            p.world = at;
            p.rise = 60f;
            p.punch = 0.35f;
        }

        void Play(Sfx id, float vol)
        {
            if (sfx != null) sfx.Play(id, vol);
        }

        static string Pick(string[] list) => list == null || list.Length == 0 ? "" : list[Random.Range(0, list.Length)];

        public string Status() =>
            $"fun popups={ActivePopups} flights={TrackedFlights} lastFlight=[{LastFlight}] best={(match != null ? FormatCm(match.Stats.BestFlightCm) : "-")}";
    }
}
