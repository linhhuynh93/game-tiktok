using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using TinySiege.Units;
using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>
    /// Viewer levels that survive between matches and streams: XP for playing, castle damage,
    /// gifts and wins. Level shows before the unit's name and makes its soldiers a bit tougher.
    /// Saved as JSON in Application.persistentDataPath (viewers.json). Keeps a session board
    /// (this run of the game) and a weekly board (resets every ISO week).
    /// </summary>
    public class ViewerProgress : MonoBehaviour
    {
        [SerializeField] EngagementConfig config;
        [SerializeField] MatchDirector match;
        [SerializeField] UnitManager units;
        [SerializeField] ArmySpawner spawner;

        [Serializable]
        public class Record
        {
            public string id;
            public string name;
            public long xp;
            public string week;
            public long weekXp;
            [NonSerialized] public long sessionXp;
        }

        [Serializable]
        class SaveFile { public List<Record> viewers = new(); }

        public struct LevelUp { public string name; public int level; }

        readonly Dictionary<string, Record> records = new();
        readonly Dictionary<string, int> matchCoins = new();
        readonly List<LevelUp> lastLevelUps = new();

        public string SavePath => Path.Combine(Application.persistentDataPath, "viewers.json");
        public int Count => records.Count;
        public EngagementConfig Config => config;
        /// <summary>Who levelled up at the end of the last match.</summary>
        public IReadOnlyList<LevelUp> LastLevelUps => lastLevelUps;

        static string CurrentWeek()
        {
            var now = DateTime.Now;
            int w = ISOWeek.GetWeekOfYear(now);
            return $"{ISOWeek.GetYear(now)}-W{w:00}";
        }

        void Awake() => Load();

        void OnEnable()
        {
            if (match != null) match.MatchEnded += OnMatchEnded;
            if (units != null) units.UnitSpawned += OnUnitSpawned;
            if (spawner != null) spawner.GiftSpawned += OnGift;
            if (match != null) match.StateChanged += OnState;
        }

        void OnDisable()
        {
            if (match != null) match.MatchEnded -= OnMatchEnded;
            if (units != null) units.UnitSpawned -= OnUnitSpawned;
            if (spawner != null) spawner.GiftSpawned -= OnGift;
            if (match != null) match.StateChanged -= OnState;
        }

        public int LevelOf(string userId) =>
            config != null && records.TryGetValue(userId ?? "", out var r) ? config.LevelForXp(r.xp) : 1;

        void OnUnitSpawned(Unit u)
        {
            if (config == null || !config.progressEnabled) return;
            int lv = LevelOf(u.UserId);
            if (lv > 1) u.ApplyLevel(lv, config.HpMultiplier(lv));
        }

        void OnState(MatchState s)
        {
            if (s == MatchState.Playing) matchCoins.Clear();
        }

        void OnGift(Bridge.BridgeEvent ev, string tier, int n)
        {
            if (ev.user == null || string.IsNullOrEmpty(ev.user.id) || ev.gift == null) return;
            matchCoins.TryGetValue(ev.user.id, out int c);
            matchCoins[ev.user.id] = c + ev.gift.totalCoins;
        }

        void OnMatchEnded(MatchResult result)
        {
            lastLevelUps.Clear();
            if (config == null || !config.progressEnabled) return;
            string week = CurrentWeek();
            bool chatWon = result == MatchResult.ChatWin;
            foreach (var e in match.Stats.All)
            {
                if (string.IsNullOrEmpty(e.userId) || e.unitsSpawned <= 0) continue;
                matchCoins.TryGetValue(e.userId, out int coins);
                long gain = config.xpPerMatch
                            + Mathf.RoundToInt(e.damage * config.xpPerCastleDamage)
                            + Mathf.RoundToInt(coins * config.xpPerCoin)
                            + e.prisonerKills * config.xpPerPrisonerKill
                            + (chatWon ? config.xpWinBonus : 0);
                Add(e.userId, e.name, gain, week);
            }
            matchCoins.Clear();
            Save();
        }

        void Add(string id, string name, long gain, string week)
        {
            if (!records.TryGetValue(id, out var r)) records[id] = r = new Record { id = id, name = name, week = week };
            if (!string.IsNullOrEmpty(name)) r.name = name;
            if (r.week != week) { r.week = week; r.weekXp = 0; }
            int before = config.LevelForXp(r.xp);
            r.xp += gain;
            r.weekXp += gain;
            r.sessionXp += gain;
            int after = config.LevelForXp(r.xp);
            if (after > before) lastLevelUps.Add(new LevelUp { name = r.name, level = after });
        }

        public List<Record> TopSession(int n) =>
            records.Values.Where(r => r.sessionXp > 0).OrderByDescending(r => r.sessionXp).Take(n).ToList();

        public List<Record> TopWeek(int n)
        {
            string week = CurrentWeek();
            return records.Values.Where(r => r.week == week && r.weekXp > 0).OrderByDescending(r => r.weekXp).Take(n).ToList();
        }

        void Load()
        {
            records.Clear();
            try
            {
                if (!File.Exists(SavePath)) return;
                var data = JsonUtility.FromJson<SaveFile>(File.ReadAllText(SavePath));
                if (data?.viewers == null) return;
                foreach (var r in data.viewers)
                    if (!string.IsNullOrEmpty(r.id)) records[r.id] = r;
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[TinySiege] Không đọc được {SavePath}: {ex.Message}");
            }
        }

        void Save()
        {
            try
            {
                var data = new SaveFile { viewers = records.Values.ToList() };
                string tmp = SavePath + ".tmp";
                File.WriteAllText(tmp, JsonUtility.ToJson(data));
                if (File.Exists(SavePath)) File.Delete(SavePath);
                File.Move(tmp, SavePath);
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[TinySiege] Không lưu được {SavePath}: {ex.Message}");
            }
        }

        /// <summary>Debug: forget everyone (file too).</summary>
        public void ResetAll()
        {
            records.Clear();
            try { if (File.Exists(SavePath)) File.Delete(SavePath); } catch { /* ignore */ }
        }
    }
}
