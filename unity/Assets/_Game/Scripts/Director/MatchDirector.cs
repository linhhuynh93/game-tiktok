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

        void Start() => EnterLobby();

        void Update()
        {
            TimeLeft -= Time.deltaTime;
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
                    EnterLobby();
                    break;
            }
        }

        // ------------------------------------------------------------------ phases

        void EnterLobby()
        {
            arrows.ClearAll();
            units.DespawnAll();
            if (prisoners != null) prisoners.ClearAll();
            units.Celebrating = false;
            castle.ResetCastle(config.castleMaxHp);
            castle.Vulnerable = false;
            castle.DefenseActive = false;
            spawner.Paused = false; // queued joins from the results screen spawn now
            Stats.Clear();
            Wave = 0;
            Result = MatchResult.None;
            SetState(MatchState.Lobby, config.lobbySec);
        }

        void StartMatch()
        {
            MatchNumber++;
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
            if (wave > 1) castle.Heal(Mathf.RoundToInt(config.castleMaxHp * config.castleHealPerWave));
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
            MatchEnded?.Invoke(result);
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
            if (State == MatchState.Playing) Stats.AddDamage(userId, name, amount);
        }

        void OnCastleDestroyed()
        {
            if (State == MatchState.Playing) EndMatch(MatchResult.ChatWin);
        }

        void OnUnitSpawned(Unit u) => Stats.AddSpawn(u.UserId, u.DisplayName);

        void OnUnitKilled(Unit u)
        {
            if (State == MatchState.Playing) Stats.AddLoss(u.UserId, u.DisplayName);
        }

        void OnUnitCaptured(Unit u)
        {
            if (State == MatchState.Playing) Stats.AddCapture(u.UserId, u.DisplayName);
        }

        void OnShooterKill(string userId, string name, Unit victim)
        {
            if (State == MatchState.Playing) Stats.AddPrisonerKill(userId, name);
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
