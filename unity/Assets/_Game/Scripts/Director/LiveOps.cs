using System;
using System.Collections.Generic;
using TinySiege.Bridge;
using TinySiege.Castle;
using TinySiege.Units;
using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>
    /// Free comment commands and gift boosts that keep chat busy between gifts:
    /// - Vote "1/2/3" for the next wave's bonus (applied at wave start, lasts one wave).
    /// - "vượt ngục": fill a meter to free one prisoner from the watchtowers.
    /// - Golden hour: the last seconds of the final wave multiply gift units.
    /// - Gift combo: the same viewer gifting again within a few seconds multiplies units.
    /// </summary>
    public class LiveOps : MonoBehaviour
    {
        [SerializeField] EngagementConfig config;
        [SerializeField] BridgeClient bridge;
        [SerializeField] MatchDirector match;
        [SerializeField] UnitManager units;
        [SerializeField] ArmySpawner spawner;
        [SerializeField] PrisonerTowers prisoners;

        readonly Dictionary<string, int> votes = new();
        readonly int[] tally = new int[9];
        readonly Dictionary<string, float> jailbreakLast = new();
        readonly Dictionary<string, (float at, int combo)> combos = new();
        string lastOwnerHelper;
        readonly Dictionary<string, int> ownerLikes = new();

        public EngagementConfig Config => config;
        /// <summary>Votes are open (lobby and every wave but the last).</summary>
        public bool VotingOpen => config != null && config.votesEnabled && match != null &&
                                  (match.State == MatchState.Lobby || (match.State == MatchState.Playing && match.Wave < match.WaveCount));
        /// <summary>Wave number the current vote is for.</summary>
        public int VotingForWave => match == null ? 1 : match.State == MatchState.Lobby ? 1 : match.Wave + 1;
        public int VoteCount(int option) => option >= 0 && option < tally.Length ? tally[option] : 0;
        public int TotalVotes => votes.Count;
        /// <summary>Bonus active this wave (-1 = none).</summary>
        public int ActiveOption { get; private set; } = -1;
        public VoteOption ActiveVote => ActiveOption >= 0 ? config.voteOptions[ActiveOption] : null;

        public int JailbreakPoints { get; private set; }
        public int JailbreakNeeded => config != null ? Mathf.Max(1, config.jailbreakNeeded) : 1;
        public bool JailbreakOpen => config != null && config.jailbreakEnabled && match != null &&
                                     match.State == MatchState.Playing && prisoners != null && prisoners.PrisonerCount > 0;

        public bool GoldenHour => config != null && config.goldenHourEnabled && match != null &&
                                  match.State == MatchState.Playing && match.Wave == match.WaveCount &&
                                  match.TimeLeft <= config.goldenHourSec;
        public int LastCombo { get; private set; }
        public float LastGiftMultiplier { get; private set; } = 1f;

        /// <summary>(option index or -1, wave) at the start of each wave.</summary>
        public event Action<int, int> VoteApplied;
        /// <summary>A prisoner broke out (the unit, who filled the meter last).</summary>
        public event Action<Unit, string> JailbreakDone;
        public event Action GoldenHourStarted;

        bool goldenAnnounced;

        void OnEnable()
        {
            if (bridge != null) bridge.EventReceived += OnEvent;
            if (match != null)
            {
                match.WaveStarted += OnWave;
                match.StateChanged += OnState;
            }
            if (spawner != null) spawner.GiftMultiplier = GiftMultiplier;
        }

        void OnDisable()
        {
            if (bridge != null) bridge.EventReceived -= OnEvent;
            if (match != null)
            {
                match.WaveStarted -= OnWave;
                match.StateChanged -= OnState;
            }
            if (spawner != null && spawner.GiftMultiplier == GiftMultiplier) spawner.GiftMultiplier = null;
        }

        void Update()
        {
            if (GoldenHour && !goldenAnnounced)
            {
                goldenAnnounced = true;
                GoldenHourStarted?.Invoke();
            }
        }

        void OnState(MatchState s)
        {
            if (s == MatchState.Playing) return;
            // Lobby / results: bonuses off, new vote for wave 1, empty meter.
            units.ResetModifiers();
            ActiveOption = -1;
            JailbreakPoints = 0;
            ownerLikes.Clear();
            goldenAnnounced = false;
            combos.Clear();
            if (s == MatchState.Lobby) ClearVotes();
        }

        void OnWave(int wave)
        {
            units.ResetModifiers();
            ActiveOption = -1;
            if (config != null && config.votesEnabled && config.voteOptions.Length > 0 && votes.Count >= Mathf.Max(1, config.minVotes))
            {
                int best = 0;
                for (int i = 1; i < config.voteOptions.Length; i++)
                    if (tally[i] > tally[best]) best = i;
                var o = config.voteOptions[best];
                ActiveOption = best;
                units.SpeedMultiplier = o.speed;
                units.CastleDamageMultiplier = o.castleDamage;
                units.ArrowDamageTakenMultiplier = o.arrowDamageTaken;
            }
            VoteApplied?.Invoke(ActiveOption, wave);
            ClearVotes();
        }

        void ClearVotes()
        {
            votes.Clear();
            Array.Clear(tally, 0, tally.Length);
        }

        void OnEvent(BridgeEvent ev)
        {
            if (ev.user == null || string.IsNullOrEmpty(ev.user.id) || config == null) return;
            if (ev.type == "like")
            {
                OnLike(ev);
                return;
            }
            if (ev.type != "comment") return;
            var text = ev.comment?.text;
            if (string.IsNullOrEmpty(text)) return;
            var t = text.Trim().ToLowerInvariant().Normalize(System.Text.NormalizationForm.FormC);

            // Vote: the comment is just a number 1..N (a trailing emoji / punctuation is fine).
            if (VotingOpen && t.Length >= 1 && char.IsDigit(t[0]) && (t.Length == 1 || !char.IsLetterOrDigit(t[1])))
            {
                int opt = t[0] - '1';
                if (opt >= 0 && opt < Mathf.Min(config.voteOptions.Length, tally.Length))
                {
                    if (votes.TryGetValue(ev.user.id, out int prev)) tally[prev]--;
                    votes[ev.user.id] = opt;
                    tally[opt]++;
                }
                return;
            }

            if (JailbreakOpen && ContainsAny(t, config.jailbreakWords))
            {
                if (jailbreakLast.TryGetValue(ev.user.id, out float last) && Time.time - last < config.jailbreakUserCooldownSec) return;
                jailbreakLast[ev.user.id] = Time.time;
                bool owner = prisoners.PickPrisoner(ev.user.id) is { } p && p.UserId == ev.user.id;
                if (owner) lastOwnerHelper = ev.user.id;
                AddJailbreak(owner ? Mathf.Max(1, config.jailbreakOwnerPoints) : 1, ev.user.name);
            }
        }

        /// <summary>A prisoner's owner tapping likes loosens the ropes (fills the jailbreak meter).</summary>
        void OnLike(BridgeEvent ev)
        {
            if (!JailbreakOpen || config.jailbreakLikesPerPoint <= 0) return;
            var p = prisoners.PickPrisoner(ev.user.id);
            if (p == null || p.UserId != ev.user.id) return;
            ownerLikes.TryGetValue(ev.user.id, out int bank);
            bank += Mathf.Max(1, ev.like?.count ?? 1);
            int points = bank / config.jailbreakLikesPerPoint;
            ownerLikes[ev.user.id] = bank % config.jailbreakLikesPerPoint;
            if (points <= 0) return;
            lastOwnerHelper = ev.user.id;
            AddJailbreak(points, ev.user.name);
        }

        void AddJailbreak(int points, string helperName)
        {
            JailbreakPoints += points;
            if (JailbreakPoints < JailbreakNeeded) return;
            var freed = prisoners.PickPrisoner(lastOwnerHelper);
            JailbreakPoints = 0;
            lastOwnerHelper = null;
            if (freed != null && prisoners.Release(freed))
            {
                Debug.Log($"[TinySiege] Vượt ngục: {freed.DisplayName} (cú chót: {helperName})");
                JailbreakDone?.Invoke(freed, helperName);
            }
        }

        static bool ContainsAny(string t, string[] words)
        {
            if (words == null) return false;
            foreach (var w in words)
            {
                if (string.IsNullOrEmpty(w)) continue;
                int i = t.IndexOf(w, StringComparison.Ordinal);
                if (i < 0) continue;
                // Whole word only ("cứu" but not "nghiên cứu"-like glued text is fine; avoid matching inside words).
                bool startOk = i == 0 || !char.IsLetter(t[i - 1]);
                int end = i + w.Length;
                bool endOk = end >= t.Length || !char.IsLetter(t[end]);
                if (startOk && endOk) return true;
            }
            return false;
        }

        /// <summary>Called by ArmySpawner for each gift: golden hour × combo.</summary>
        float GiftMultiplier(BridgeEvent ev)
        {
            float mul = 1f;
            LastCombo = 1;
            if (config == null || match == null || match.State != MatchState.Playing)
            {
                LastGiftMultiplier = 1f;
                return 1f;
            }
            if (config.comboEnabled && ev.user != null && !string.IsNullOrEmpty(ev.user.id))
            {
                combos.TryGetValue(ev.user.id, out var c);
                int combo = c.combo > 0 && Time.time - c.at <= config.comboWindowSec ? c.combo + 1 : 1;
                combos[ev.user.id] = (Time.time, combo);
                LastCombo = combo;
                mul *= Mathf.Min(config.comboMaxMultiplier, 1f + config.comboStep * (combo - 1));
            }
            if (GoldenHour) mul *= config.goldenHourMultiplier;
            LastGiftMultiplier = mul;
            return mul;
        }
    }
}
