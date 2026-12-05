using System;
using TinySiege.Castle;
using TinySiege.Units;
using UnityEngine;

namespace TinySiege.Director
{
    public enum MatchState { Lobby, Playing, Ended }
    public enum MatchResult { None, ChatWin, StreamerWin }

    /// <summary>
    /// Match flow: Lobby (gather, castle invulnerable) → Playing (N timed waves)
    /// → Ended (results) → back to Lobby. Chat wins by breaking the castle;
    /// the streamer wins by surviving the last wave.
    /// </summary>
    public class MatchDirector : MonoBehaviour
    {
        [SerializeField] MatchConfig config;
        [SerializeField] CastleController castle;
        [SerializeField] UnitManager units;
        [SerializeField] ArmySpawner spawner;
        [SerializeField] ArrowSystem arrows;
        [SerializeField] PrisonerTowers prisoners;

        public MatchState State { get; private set; } = MatchState.Lobby;
        public MatchResult Result { get; private set; }
        public int Wave { get; private set; }
        public int WaveCount => config.waveCount;
        /// <summary>Seconds left in the current phase (lobby, wave or results).</summary>
        public float TimeLeft { get; private set; }
        public int MatchNumber { get; private set; }
        public MatchStats Stats { get; } = new();
        public CastleController Castle => castle;
        /// <summary>Castle HP this match starts with (adaptive or fixed).</summary>
        public int CastleHp { get; private set; }
        /// <summary>Last adaptive step, for the status line: "12000 → 8400 (chat thua, 9300 st)".</summary>
        public string LastAdaptNote { get; private set; } = "";

        const string HpPrefKey = "TinySiege.AdaptiveCastleHp";
        int matchDamage;
        float matchElapsed;
        float lobbyElapsed;
        readonly System.Collections.Generic.HashSet<string> lobbyViewers = new();
        /// <summary>Seconds the lobby was stretched because new viewers kept joining.</summary>
        public float LobbyExtendedSec { get; private set; }

        // ---- auto-restart loop (settings in scenarios/_operator.json, key F4 by default)
        /// <summary>After the results screen, go straight into a new match. Off: stop on the results screen.</summary>
        public bool AutoRestart { get; set; } = true;
        /// <summary>Stop by itself after this many matches in a row (0 = run until stopped).</summary>
        public int StopAfterMatches { get; set; }
        /// <summary>The operator asked to stop once the current match ends.</summary>
        public bool StopAfterThisMatch { get; set; }
        /// <summary>Stopped on the results screen, waiting for <see cref="ContinueLoop"/>.</summary>
        public bool Halted { get; private set; }
        /// <summary>Matches started since the loop last (re)started.</summary>
        public int MatchesThisRun { get; private set; }
        public event Action<bool> HaltedChanged;

        public event Action<MatchState> StateChanged;
        public event Action<int> WaveStarted;
        public event Action<MatchResult> MatchEnded;

        void OnEnable()
        {
            castle.Damaged += OnCastleDamaged;
            castle.Destroyed += OnCastleDestroyed;
            units.UnitSpawned += OnUnitSpawned;
            units.UnitKilled += OnUnitKilled;
            units.UnitCaptured += OnUnitCaptured;
            arrows.ShooterKill += OnShooterKill;
        }

        void OnDisable()
        {
            castle.Damaged -= OnCastleDamaged;
            castle.Destroyed -= OnCastleDestroyed;
            units.UnitSpawned -= OnUnitSpawned;
            units.UnitKilled -= OnUnitKilled;
            units.UnitCaptured -= OnUnitCaptured;
            arrows.ShooterKill -= OnShooterKill;
        }

        void Start()
        {
            CastleHp = config.adaptiveCastleHp
                ? (config.adaptiveRemember ? PlayerPrefs.GetInt(HpPrefKey, config.adaptiveStartHp) : config.adaptiveStartHp)
                : config.castleMaxHp;
            CastleHp = config.adaptiveCastleHp ? Mathf.Clamp(CastleHp, config.adaptiveMinHp, config.adaptiveMaxHp) : CastleHp;
            EnterLobby();
        }

        void Update()
        {
            if (Halted) return;
            TimeLeft -= Time.deltaTime;
            if (State == MatchState.Playing) matchElapsed += Time.deltaTime;
            else if (State == MatchState.Lobby) lobbyElapsed += Time.deltaTime;
            if (TimeLeft > 0f) return;

            switch (State)
            {
                case MatchState.Lobby:
                    StartMatch();
                    break;
                case MatchState.Playing:
                    if (Wave < config.waveCount) StartWave(Wave + 1);
                    else EndMatch(MatchResult.StreamerWin);
                    break;
                case MatchState.Ended:
                    if (ShouldHalt())
                    {
                        Halted = true;
                        TimeLeft = 0f;
                        Debug.Log($"[TinySiege] Dừng sau ván {MatchNumber} ({HaltReason})");
                        HaltedChanged?.Invoke(true);
                    }
                    else EnterLobby();
                    break;
            }
        }

        bool ShouldHalt() =>
            StopAfterThisMatch || !AutoRestart || (StopAfterMatches > 0 && MatchesThisRun >= StopAfterMatches);

        /// <summary>Why the loop stops (or will stop) after this match; "" when it keeps going.</summary>
        public string HaltReason =>
            StopAfterThisMatch ? "người trực bấm dừng"
            : !AutoRestart ? "tắt tự chạy lại"
            : StopAfterMatches > 0 && MatchesThisRun >= StopAfterMatches ? $"đủ {StopAfterMatches} ván"
            : "";

        /// <summary>Leave the stopped results screen and start a new lobby (also clears a pending stop).</summary>
        public void ContinueLoop()
        {
            StopAfterThisMatch = false;
            if (!Halted) return;
            Halted = false;
            MatchesThisRun = 0;
            HaltedChanged?.Invoke(false);
            EnterLobby();
        }

        // ------------------------------------------------------------------ phases

        void EnterLobby()
        {
            arrows.ClearAll();
            units.DespawnAll();
            if (prisoners != null) prisoners.ClearAll();
            units.Celebrating = false;
            castle.ResetCastle(CastleHp);
            spawner.ResetRevenge();
            castle.Vulnerable = false;
            castle.DefenseActive = false;
            spawner.Paused = false; // queued joins from the results screen spawn now
            Stats.Clear();
            Wave = 0;
            Result = MatchResult.None;
            lobbyElapsed = 0f;
            LobbyExtendedSec = 0f;
            lobbyViewers.Clear();
            SetState(MatchState.Lobby, config.lobbySec);
        }

        void StartMatch()
        {
            MatchNumber++;
            MatchesThisRun++;
            matchDamage = 0;
            matchElapsed = 0f;
            castle.Vulnerable = true;
            castle.DefenseActive = true;
            SetState(MatchState.Playing, 0f);
            StartWave(1);
        }

        void StartWave(int wave)
        {
            Wave = wave;
            TimeLeft = config.waveDurationSec;
            castle.DefenseRate = config.TowerRateMultiplier(wave);
            if (wave > 1) castle.Heal(Mathf.RoundToInt(castle.MaxHp * config.castleHealPerWave));
            WaveStarted?.Invoke(wave);
        }

        void EndMatch(MatchResult result)
        {
            if (State == MatchState.Ended) return;
            Result = result;
            castle.Vulnerable = false;
            castle.DefenseActive = false;
            spawner.ClearQueue();
            spawner.Paused = true;
            SetState(MatchState.Ended, config.endScreenSec); // before KillAll: end-of-match deaths don't count as losses
            if (result == MatchResult.ChatWin)
            {
                units.Celebrating = true;
                if (prisoners != null) prisoners.ReleaseAll(); // the prisoners rejoin the winning side
            }
            else units.KillAll();
            Adapt(result == MatchResult.ChatWin);
            MatchEnded?.Invoke(result);
        }

        /// <summary>Pick the next match's castle HP so chat wins about half the time.</summary>
        void Adapt(bool chatWon)
        {
            if (!config.adaptiveCastleHp) return;
            int before = CastleHp;
            float used = matchElapsed / Mathf.Max(1f, config.MatchDurationSec);
            CastleHp = config.NextAdaptiveHp(before, matchDamage, chatWon, used);
            LastAdaptNote = $"{before} → {CastleHp} (chat {(chatWon ? "thắng" : "thua")}, {matchDamage} st, {used:P0} thời gian)";
            if (config.adaptiveRemember)
            {
                PlayerPrefs.SetInt(HpPrefKey, CastleHp);
                PlayerPrefs.Save();
            }
            Debug.Log($"[TinySiege] Máu thành ván sau: {LastAdaptNote}");
        }

        void SetState(MatchState s, float duration)
        {
            State = s;
            TimeLeft = duration;
            StateChanged?.Invoke(s);
        }

        // ------------------------------------------------------------------ events

        void OnCastleDamaged(int amount, string userId, string name)
        {
            if (State != MatchState.Playing || Unit.IsBotId(userId)) return; // free army: no score, no difficulty change
            Stats.AddDamage(userId, name, amount);
            matchDamage += amount;
        }

        void OnCastleDestroyed()
        {
            if (State == MatchState.Playing) EndMatch(MatchResult.ChatWin);
        }

        void OnUnitSpawned(Unit u)
        {
            if (u.IsBot) return; // free army: not a viewer (no stats, no lobby extension)
            Stats.AddSpawn(u.UserId, u.DisplayName);
            // People still arriving: give the lobby a little longer (capped), so late joiners make the start.
            if (State == MatchState.Lobby && lobbyViewers.Add(u.UserId))
            {
                float room = config.lobbyMaxSec - lobbyElapsed - TimeLeft;
                float add = Mathf.Clamp(config.lobbyExtendPerJoinSec, 0f, Mathf.Max(0f, room));
                if (add > 0f && TimeLeft < config.lobbySec)
                {
                    TimeLeft += add;
                    LobbyExtendedSec += add;
                }
            }
        }

        void OnUnitKilled(Unit u)
        {
            if (State == MatchState.Playing && !u.IsBot) Stats.AddLoss(u.UserId, u.DisplayName);
        }

        void OnUnitCaptured(Unit u)
        {
            if (State == MatchState.Playing && !u.IsBot) Stats.AddCapture(u.UserId, u.DisplayName);
        }

        void OnShooterKill(string userId, string name, Unit victim)
        {
            if (State == MatchState.Playing && !Unit.IsBotId(userId)) Stats.AddPrisonerKill(userId, name);
        }

        // ------------------------------------------------------------------ operator / debug

        /// <summary>Skip the current phase (debug hotkey).</summary>
        public void SkipPhase() => TimeLeft = 0f;

        /// <summary>Force a result (debug hotkey).</summary>
        public void ForceEnd(MatchResult result)
        {
            if (State == MatchState.Playing) EndMatch(result);
        }
    }
}
