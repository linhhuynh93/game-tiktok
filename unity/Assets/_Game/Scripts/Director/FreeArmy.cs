using System;
using TinySiege.Bridge;
using TinySiege.Castle;
using TinySiege.Units;
using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>
    /// "Free army": a few soldiers run by the game itself so the table is never empty while the room
    /// is quiet. They are openly the game's (grey "Lính tự do" tags, never viewer-like names), thin out
    /// as real viewers join, earn no score, XP or leaderboard place, can't bring the castle below
    /// a floor (only viewers can win), and a viewer who comments join takes over a squad on the spot.
    /// Settings: EngagementConfig → "Lính tự do".
    /// </summary>
    public class FreeArmy : MonoBehaviour
    {
        [SerializeField] EngagementConfig config;
        [SerializeField] MatchDirector match;
        [SerializeField] UnitManager units;
        [SerializeField] ArmySpawner spawner;
        [SerializeField] CastleController castle;

        int squadSeq;
        float nextSpawn;
        float nextInvite;

        /// <summary>Operator / automation switch (on top of config.freeArmyEnabled).</summary>
        public bool Enabled { get; set; } = true;
        public int Squads { get; private set; }
        public int RealViewers { get; private set; }
        public int TargetSquads { get; private set; }
        public int Adoptions { get; private set; }
        public string LastAdopt { get; private set; } = "-";
        string lastAdoptId;

        /// <summary>Time to remind chat they can take a free soldier's place.</summary>
        public event Action<string> Invite;
        /// <summary>(viewer name, free-army name, units taken over).</summary>
        public event Action<string, string, int> Adopted;

        bool On => config != null && config.freeArmyEnabled && Enabled;

        void OnEnable()
        {
            if (spawner != null) spawner.TryAdopt = TryAdopt;
            if (castle != null) castle.DamageFilter = FilterDamage;
            if (units != null) units.UnitSpawned += OnUnitSpawned;
        }

        void OnDisable()
        {
            if (spawner != null && spawner.TryAdopt == TryAdopt) spawner.TryAdopt = null;
            if (castle != null && castle.DamageFilter == FilterDamage) castle.DamageFilter = null;
            if (units != null) units.UnitSpawned -= OnUnitSpawned;
        }

        void OnUnitSpawned(Unit u)
        {
            if (u.IsBot && config != null) u.SetLabelColor(config.freeArmyLabelColor);
        }

        void Update()
        {
            if (units == null || spawner == null || match == null) return;
            units.CountOwners(out int viewers, out int squads);
            RealViewers = viewers;
            Squads = squads;

            bool phaseOk = match.State == MatchState.Playing || (match.State == MatchState.Lobby && config != null && config.freeArmyInLobby);
            if (!On || !phaseOk || spawner.Paused)
            {
                TargetSquads = 0;
                return;
            }

            int full = Mathf.Max(1, config.freeArmyFullAtViewers);
            TargetSquads = Mathf.Max(0, Mathf.RoundToInt(config.freeArmyMaxSquads * (1f - (float)viewers / full)));

            if (squads < TargetSquads && spawner.QueuedBots == 0 && Time.time >= nextSpawn && units.HasRoom)
            {
                nextSpawn = Time.time + Mathf.Max(0.5f, config.freeArmySpawnIntervalSec);
                var names = config.freeArmyNames;
                string name = names != null && names.Length > 0 ? names[squadSeq % names.Length] : "Lính tự do";
                spawner.SpawnSquad($"{Unit.BotPrefix}{++squadSeq}", name, config.freeArmySquadSize);
            }

            if (squads > 0 && config.freeArmyInviteEverySec > 0f && Time.time >= nextInvite)
            {
                if (nextInvite > 0f) Invite?.Invoke(JoinWord());
                nextInvite = Time.time + config.freeArmyInviteEverySec;
            }
        }

        string JoinWord()
        {
            var k = spawner.Rules != null ? spawner.Rules.joinKeywords : null;
            return k != null && k.Length > 0 ? k[0] : "join";
        }

        bool TryAdopt(BridgeUser user)
        {
            if (!On || !config.freeArmyAdopt || user == null || string.IsNullOrEmpty(user.id) || Unit.IsBotId(user.id)) return false;
            if (match.State == MatchState.Ended) return false;
            string squad = units.FindAdoptableBotSquad();
            if (squad == null) return false;
            var leader = units.FindUserUnit(squad);
            string botName = leader != null ? leader.DisplayName : "Lính tự do";
            int n = units.Reassign(squad, user.id, user.name);
            if (n <= 0) return false;
            Adoptions++;
            Debug.Log($"[TinySiege] {user.name} thay chỗ {botName} ({n} lính)");
            lastAdoptId = user.id;
            LastAdopt = $"{user.name}<-{botName} n={n} at={Time.time:0.0}";
            Adopted?.Invoke(user.name, botName, n);
            return true;
        }

        int FilterDamage(int amount, string userId)
        {
            if (!Unit.IsBotId(userId) || config == null) return amount;
            int a = Mathf.Max(1, Mathf.RoundToInt(amount * config.freeArmyCastleDamageMultiplier));
            int floor = Mathf.CeilToInt(castle.MaxHp * config.freeArmyCastleFloor);
            return Mathf.Min(a, Mathf.Max(0, castle.Hp - floor));
        }

        public string Status() =>
            $"freeArmy on={On} squads={Squads}/{TargetSquads} viewers={RealViewers} queued={spawner?.QueuedBots} adopted={Adoptions} last=[{LastAdopt} alive={(lastAdoptId != null ? units.CountFor(lastAdoptId) : 0)}] t={Time.time:0.0}";
    }
}
