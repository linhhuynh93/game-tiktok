using System.Collections.Generic;
using System.Linq;

namespace TinySiege.Director
{
    /// <summary>Per-viewer numbers for one match (MVP board, fun titles).</summary>
    public class MatchStats
    {
        public class Entry
        {
            public string userId;
            public string name;
            public int damage;
            public int unitsSpawned;
            public int unitsLost;
            /// <summary>Soldiers of this viewer captured by the hand (put on a watchtower).</summary>
            public int captured;
            /// <summary>Attackers shot down by this viewer's captured soldiers ("loyal prisoner").</summary>
            public int prisonerKills;
            /// <summary>Revenge units this viewer got for being picked on by the hand.</summary>
            public int revenge;
        }

        readonly Dictionary<string, Entry> entries = new();

        public int TotalDamage { get; private set; }
        public int TotalSpawned { get; private set; }
        public int TotalLost { get; private set; }
        public int ViewerCount => entries.Count;
        public IEnumerable<Entry> All => entries.Values;

        Entry Get(string userId, string name)
        {
            if (!entries.TryGetValue(userId, out var e))
                entries[userId] = e = new Entry { userId = userId, name = name };
            else if (!string.IsNullOrEmpty(name)) e.name = name;
            return e;
        }

        public void AddDamage(string userId, string name, int amount)
        {
            Get(userId, name).damage += amount;
            TotalDamage += amount;
        }

        public void AddSpawn(string userId, string name)
        {
            Get(userId, name).unitsSpawned++;
            TotalSpawned++;
        }

        public void AddLoss(string userId, string name)
        {
            Get(userId, name).unitsLost++;
            TotalLost++;
        }

        public void AddCapture(string userId, string name) => Get(userId, name).captured++;

        public void AddPrisonerKill(string userId, string name) => Get(userId, name).prisonerKills++;

        public void AddRevenge(string userId, string name, int units)
        {
            Get(userId, name).revenge += units;
            TotalRevenge += units;
        }

        public int TotalRevenge { get; private set; }

        public Entry MostAvenged() =>
            entries.Values.Where(e => e.revenge > 0).OrderByDescending(e => e.revenge).FirstOrDefault();

        public Entry MostCaptured() =>
            entries.Values.Where(e => e.captured > 0).OrderByDescending(e => e.captured).FirstOrDefault();

        public Entry MostLoyal() =>
            entries.Values.Where(e => e.prisonerKills > 0).OrderByDescending(e => e.prisonerKills).FirstOrDefault();

        public IReadOnlyList<Entry> TopDamage(int n) =>
            entries.Values.Where(e => e.damage > 0).OrderByDescending(e => e.damage).Take(n).ToList();

        public Entry MostLost() =>
            entries.Values.Where(e => e.unitsLost > 0).OrderByDescending(e => e.unitsLost).FirstOrDefault();

        public Entry MostSpawned() =>
            entries.Values.Where(e => e.unitsSpawned > 0).OrderByDescending(e => e.unitsSpawned).FirstOrDefault();

        public void Clear()
        {
            entries.Clear();
            TotalDamage = TotalSpawned = TotalLost = TotalRevenge = 0;
        }
    }
}
