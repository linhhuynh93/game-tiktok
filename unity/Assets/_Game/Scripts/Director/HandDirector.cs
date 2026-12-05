using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using TinySiege.Bridge;
using TinySiege.Hand;
using TinySiege.UI;
using TinySiege.Units;
using UnityEngine;
using Random = UnityEngine.Random;

namespace TinySiege.Director
{
    /// <summary>
    /// The "streamer brain": turns viewer and game events into scripted hand actions using
    /// data-driven scenarios (scenarios/*.json): trigger → target → action → line → vfx,
    /// with per-scenario cooldowns, per-action cooldowns, priority and weight.
    /// </summary>
    public class HandDirector : MonoBehaviour
    {
        [SerializeField] DirectorConfig config;
        [SerializeField] BridgeClient bridge;
        [SerializeField] HandController hand;
        [SerializeField] UnitManager units;
        [SerializeField] MatchDirector match;
        [SerializeField] SpeechBubble speech;
        [SerializeField] HandVfx vfx;
        [SerializeField] TinySiege.Audio.VoicePlayer voice;

        class Pending
        {
            public Scenario scenario;
            public string userId;
            public string userName;
            public string gift;
            public int count;
            public Unit eventUnit;
            public float expires;
            public bool forced;
        }

        readonly ScenarioLibrary library = new();
        readonly List<Pending> pending = new();
        readonly Dictionary<string, float> scenarioReady = new();
        readonly Dictionary<HandAction, float> actionReady = new();
        float nextAction;
        float lastActionTime;
        float nextPoll;
        Pending current;

        public ScenarioLibrary Library => library;
        public string LastFired { get; private set; } = "";
        /// <summary>Off: the hand only does what the operator fires by hotkey (no automatic scenarios).</summary>
        public bool Automatic { get; set; } = true;
        /// <summary>While true (operator talking on the mic), automatic scenarios wait so the hand doesn't talk over them.</summary>
        public System.Func<bool> HoldAutomatic;

        void Awake() => library.Load();

        void OnEnable()
        {
            if (bridge != null) bridge.EventReceived += OnBridgeEvent;
            if (units != null) units.UnitArrived += OnUnitArrived;
            if (match != null)
            {
                match.WaveStarted += OnWaveStarted;
                match.MatchEnded += OnMatchEnded;
                match.StateChanged += OnMatchState;
            }
            if (hand != null) hand.ActionImpact += OnImpact;
            if (voice != null) voice.Started += OnVoiceStarted;
        }

        // The subtitle stays while the voice is still talking.
        void OnVoiceStarted(string lineId, float seconds)
        {
            if (speech != null) speech.HoldFor(seconds + (voice.Config != null ? voice.Config.subtitlePadSec : 0.4f));
        }

        void OnDisable()
        {
            if (voice != null) voice.Started -= OnVoiceStarted;
            if (bridge != null) bridge.EventReceived -= OnBridgeEvent;
            if (units != null) units.UnitArrived -= OnUnitArrived;
            if (match != null)
            {
                match.WaveStarted -= OnWaveStarted;
                match.MatchEnded -= OnMatchEnded;
                match.StateChanged -= OnMatchState;
            }
            if (hand != null) hand.ActionImpact -= OnImpact;
        }

        void Start()
        {
            if (hand != null) hand.AutoDemoEnabled = false; // the director drives the hand now
            lastActionTime = Time.time;
        }

        /// <summary>Reload scenarios from disk (edit JSON while playing, then call this).</summary>
        public void Reload()
        {
            library.Load();
            pending.Clear();
        }

        /// <summary>Fire a scenario by id right away (operator hotkeys / testing).</summary>
        /// <summary>Last scenarios run, oldest first (automation / debugging).</summary>
        public readonly System.Collections.Generic.Queue<string> Recent = new();

        public bool Fire(string id, string userId = null, string userName = null)
        {
            var sc = library.Scenarios.Find(s => s.id == id);
            if (sc == null) return false;
            Enqueue(sc, userId, userName, null, 0, null, force: true);
            return true;
        }

        // ------------------------------------------------------------------ triggers

        void OnBridgeEvent(BridgeEvent ev)
        {
            if (ev.user == null) return;
            foreach (var sc in library.Scenarios)
            {
                if (!sc.enabled || sc.trigger.@event != ev.type) continue;
                if (!Matches(sc.trigger, ev)) continue;
                string gift = ev.type == "gift" ? ev.gift.name : null;
                int count = ev.type == "gift" ? ev.gift.count : ev.type == "like" ? ev.like.count : 0;
                Enqueue(sc, ev.user.id, ev.user.name, gift, count, null);
            }
        }

        static bool Matches(ScenarioTrigger t, BridgeEvent ev)
        {
            switch (ev.type)
            {
                case "gift":
                    int coins = ev.gift.totalCoins;
                    return coins >= t.minCoins && (t.maxCoins <= 0 || coins <= t.maxCoins);
                case "comment":
                    if (t.keywords == null || t.keywords.Length == 0) return true;
                    var text = (ev.comment?.text ?? "").ToLowerInvariant();
                    foreach (var k in t.keywords)
                        if (ContainsWord(text, k)) return true;
                    return false;
                case "like":
                    return ev.like.count >= t.minCount;
                default:
                    return true;
            }
        }

        /// <summary>Whole-word match ("tha" must not match "thành").</summary>
        static bool ContainsWord(string text, string keyword)
        {
            if (string.IsNullOrEmpty(keyword)) return false;
            var k = Regex.Escape(keyword.ToLowerInvariant());
            return Regex.IsMatch(text, $@"(?<![\p{{L}}\p{{N}}]){k}(?![\p{{L}}\p{{N}}])");
        }

        void OnUnitArrived(Unit u)
        {
            if (u.Type == null || !u.Type.isSiege) return;
            foreach (var sc in library.Scenarios)
            {
                if (!sc.enabled || sc.trigger.@event != "siege_arrived") continue;
                if (!string.IsNullOrEmpty(sc.trigger.unitType) && u.Type.name != sc.trigger.unitType) continue;
                Enqueue(sc, u.UserId, u.DisplayName, null, 0, u);
            }
        }

        void OnWaveStarted(int wave) => FireGameEvent("wave_start");

        void OnMatchEnded(MatchResult r) => FireGameEvent(r == MatchResult.StreamerWin ? "match_won" : "match_lost");

        void OnMatchState(MatchState s)
        {
            if (s == MatchState.Lobby) pending.Clear(); // stale stuff from the last match
        }

        void FireGameEvent(string evName)
        {
            foreach (var sc in library.Scenarios)
                if (sc.enabled && sc.trigger.@event == evName)
                    Enqueue(sc, null, null, null, 0, null);
        }

        /// <summary>Polled game conditions: castle HP, crowd at the gate, idle hand.</summary>
        void Poll()
        {
            if (match == null || match.State != MatchState.Playing) return;
            float hp = match.Castle.HpFraction;
            int crowd = units.CrowdAtCastle(out _);
            float idle = Time.time - lastActionTime;
            units.CountOwners(out int viewers, out int botSquads);
            bool onlyFreeArmy = viewers == 0 && botSquads > 0;
            foreach (var sc in library.Scenarios)
            {
                if (!sc.enabled || !Ready(sc)) continue;
                var t = sc.trigger;
                bool hit = t.@event switch
                {
                    "castle_hp_below" => hp < t.value,
                    "crowd" => crowd >= t.minCount,
                    "idle" => idle >= t.seconds,
                    "only_free_army" => onlyFreeArmy && idle >= t.seconds,
                    _ => false,
                };
                if (hit) Enqueue(sc, null, null, null, 0, null);
            }
        }

        void Enqueue(Scenario sc, string userId, string userName, string gift, int count, Unit eventUnit, bool force = false)
        {
            if (!force && !Automatic) return;
            // Events arriving during a cooldown wait (up to waitSec) instead of being dropped.
            // One pending copy per scenario+viewer.
            foreach (var p in pending)
                if (p.scenario == sc && p.userId == userId) return;
            if (pending.Count >= config.maxPending) pending.RemoveAt(0);
            pending.Add(new Pending
            {
                scenario = sc, userId = userId, userName = userName, gift = gift, count = count,
                eventUnit = eventUnit, expires = Time.time + Mathf.Max(0.5f, sc.waitSec), forced = force,
            });
            if (force) scenarioReady.Remove(sc.id);
        }

        bool Ready(Scenario sc) => !scenarioReady.TryGetValue(sc.id, out var t) || Time.time >= t;

        // ------------------------------------------------------------------ choosing & running

        void Update()
        {
            if (Time.time >= nextPoll)
            {
                nextPoll = Time.time + config.pollSec;
                Poll();
            }
            pending.RemoveAll(p => Time.time > p.expires);
            if (hand == null || hand.Busy || Time.time < nextAction || pending.Count == 0) return;
            // Operator on the mic: only their own hotkey scenarios run.
            if (HoldAutomatic != null && HoldAutomatic() && !pending.Exists(p => p.forced)) return;

            // Highest priority first; weighted random among equals; skip what can't run yet.
            pending.Sort((a, b) => b.scenario.priority.CompareTo(a.scenario.priority));
            int i = 0;
            while (i < pending.Count)
            {
                int prio = pending[i].scenario.priority;
                int j = i;
                while (j < pending.Count && pending[j].scenario.priority == prio) j++;
                var group = pending.GetRange(i, j - i);
                while (group.Count > 0)
                {
                    if (HoldAutomatic != null && HoldAutomatic()) group.RemoveAll(p => !p.forced);
                    if (group.Count == 0) break;
                    var pick = WeightedPick(group);
                    group.Remove(pick);
                    if (TryRun(pick))
                    {
                        pending.Remove(pick);
                        return;
                    }
                }
                i = j;
            }
        }

        static Pending WeightedPick(List<Pending> list)
        {
            float total = 0f;
            foreach (var p in list) total += Mathf.Max(0.01f, p.scenario.weight);
            float r = Random.value * total;
            foreach (var p in list)
            {
                r -= Mathf.Max(0.01f, p.scenario.weight);
                if (r <= 0f) return p;
            }
            return list[list.Count - 1];
        }

        static HandAction ParseAction(string a) => a switch
        {
            "flick" => HandAction.Flick,
            "pinch" => HandAction.Pinch,
            "grab_to_tower" => HandAction.Capture,
            "slam" => HandAction.Slam,
            "wave" => HandAction.Wave,
            "thumbs_up" => HandAction.ThumbsUp,
            _ => HandAction.Point,
        };

        float ActionCooldown(HandAction a) => a switch
        {
            HandAction.Flick => config.flickCooldown,
            HandAction.Pinch or HandAction.Capture => config.pinchCooldown,
            HandAction.Slam => config.slamCooldown,
            _ => config.gestureCooldown,
        };

        bool TryRun(Pending p)
        {
            var sc = p.scenario;
            if (!Ready(sc)) return false;
            var action = ParseAction(sc.action);
            if (actionReady.TryGetValue(action, out var ready) && Time.time < ready) return false;
            bool combat = !HandController.IsGesture(action);
            if (combat && (match == null || match.State != MatchState.Playing)) return false;

            bool started;
            if (action == HandAction.Slam && sc.target == "crowd")
            {
                if (units.CrowdAtCastle(out var center) == 0) return false;
                started = hand.PerformSlamAt(center);
            }
            else
            {
                var unit = ResolveTarget(sc.target, p, action);
                // A named target that isn't on the table yet (still climbing / rolling in):
                // keep the scenario pending until it shows up or the wait expires.
                if (sc.target != "none" && unit == null) return false;
                started = hand.Perform(action, unit);
                // Random / game-event targets have no event user: lines say the picked soldier's name.
                if (started && unit != null && string.IsNullOrEmpty(p.userName)) p.userName = unit.DisplayName;
            }
            if (!started) return false;

            current = p;
            LastFired = sc.id;
            Recent.Enqueue($"{sc.id}({p.userName ?? "-"})");
            while (Recent.Count > 16) Recent.Dequeue();
            lastActionTime = Time.time;
            nextAction = Time.time + config.minGapSec;
            scenarioReady[sc.id] = Time.time + sc.cooldownSec;
            actionReady[action] = Time.time + ActionCooldown(action);
            // Towers full → the hand fell back to a plain pinch: use the scenario's fallback lines.
            bool fellBack = action == HandAction.Capture && hand.CurrentAction != HandAction.Capture;
            Say(p, fellBack && sc.fallbackLines != null && sc.fallbackLines.Length > 0 ? sc.fallbackLines : sc.lines);
            return true;
        }

        Unit ResolveTarget(string target, Pending p, HandAction action)
        {
            bool infantryOnly = action == HandAction.Pinch || action == HandAction.Capture;
            switch (target)
            {
                case "event_user_unit":
                    return units.FindUserUnit(p.userId, preferSiege: action == HandAction.Slam, infantryOnly: infantryOnly);
                case "event_unit":
                    return p.eventUnit != null && p.eventUnit.IsTargetable ? p.eventUnit : null;
                case "biggest_siege":
                    return units.BiggestSiege();
                case "random_infantry":
                    return units.PickRandom(u => !u.IsHeavy && units.IsOverTable(u.transform.position));
                case "free_army_unit":
                    return units.PickRandom(u => u.IsBot && !u.IsHeavy && units.IsOverTable(u.transform.position));
                case "random_unit":
                    return units.PickRandom(u => units.IsOverTable(u.transform.position) && (!infantryOnly || !u.IsHeavy));
                case "top_damage_user":
                {
                    var top = match != null ? match.Stats.TopDamage(1) : null;
                    if (top == null || top.Count == 0) return null;
                    p.userId = top[0].userId;
                    p.userName = top[0].name;
                    return units.FindUserUnit(p.userId, infantryOnly: infantryOnly);
                }
                default:
                    return null;
            }
        }

        void Say(Pending p, string[] lines)
        {
            if (speech == null || lines == null || lines.Length == 0) return;
            string id = lines[Random.Range(0, lines.Length)];
            string template = library.LineText(id);
            bool personalized = template.Contains("{name}") || template.Contains("{gift}") || template.Contains("{count}");
            string text = template
                .Replace("{name}", string.IsNullOrEmpty(p.userName) ? "mấy đứa" : p.userName)
                .Replace("{gift}", p.gift ?? "quà")
                .Replace("{count}", p.count.ToString());
            speech.Show(text, config.subtitleSec);
            if (voice != null) voice.Speak(id, text, personalized);
        }

        void OnImpact(HandAction action, Unit unit, int count)
        {
            if (vfx == null || current == null) return;
            var at = unit != null ? unit.transform.position : hand.transform.position;
            vfx.Play(current.scenario.vfx, at);
        }
    }
}
