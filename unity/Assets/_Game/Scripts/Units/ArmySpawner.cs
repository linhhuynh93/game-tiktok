using System.Collections.Generic;
using TinySiege.Bridge;
using UnityEngine;

namespace TinySiege.Units
{
    /// <summary>
    /// Turns bridge events into spawn requests using ArmyRules (which unit types, how many),
    /// and drains them a few per frame so a big gift doesn't spike one frame.
    /// Infantry climbs onto the table edges; siege engines roll out of the siege gate.
    /// </summary>
    public class ArmySpawner : MonoBehaviour
    {
        [SerializeField] BridgeClient bridge;
        [SerializeField] UnitManager units;
        [SerializeField] ArmyRules rules;
        [Tooltip("Where climbing infantry comes over the table edge (repeat an entry to weight it).")]
        [SerializeField] List<SpawnPortal> portals = new();
        [Tooltip("Where siege engines enter.")]
        [SerializeField] List<SpawnPortal> siegeGates = new();

        struct SpawnRequest
        {
            public string userId;
            public string name;
            public UnitTypeDef type;
            public int entryIndex;
        }

        readonly Queue<SpawnRequest> queue = new();
        readonly Dictionary<string, int> likeBank = new();
        readonly Dictionary<string, (float lastAt, int count)> revenge = new();
        int nextEdge;
        int nextGate;

        public int Queued => queue.Count;
        public int Dropped { get; private set; }

        /// <summary>While paused, requests are still queued (viewers joining during the
        /// results screen get into the next match) but nobody is spawned.</summary>
        public bool Paused { get; set; }

        public ArmyRules Rules => rules;

        public void ClearQueue() => queue.Clear();

        /// <summary>Raised when a viewer gets revenge units: (userId, name, units granted).</summary>
        public event System.Action<string, string, int> RevengeGranted;

        /// <summary>New match: everyone may be avenged again.</summary>
        public void ResetRevenge() => revenge.Clear();

        /// <summary>
        /// The hand picked on this viewer's unit: grant ArmyRules.onHandHit (with a per-viewer
        /// cooldown and cap), so being teased is a reward, not a loss. Returns units queued.
        /// </summary>
        public int GrantRevenge(string userId, string name)
        {
            if (rules == null || string.IsNullOrEmpty(userId) || rules.onHandHit == null || rules.onHandHit.Count == 0) return 0;
            revenge.TryGetValue(userId, out var r);
            if (r.count > 0 && Time.time - r.lastAt < rules.revengeCooldownSec) return 0;
            if (rules.revengeMaxPerMatch > 0 && r.count >= rules.revengeMaxPerMatch) return 0;
            int n = Grant(new BridgeUser { id = userId, name = name }, rules.onHandHit);
            if (n <= 0) return 0;
            revenge[userId] = (Time.time, r.count + 1);
            RevengeGranted?.Invoke(userId, name, n);
            return n;
        }

        /// <summary>Raised for every accepted gift: (event, gift tier label, units granted). UI banner hooks here.</summary>
        public event System.Action<BridgeEvent, string, int> GiftSpawned;

        void OnEnable()
        {
            if (bridge != null) bridge.EventReceived += OnBridgeEvent;
        }

        void OnDisable()
        {
            if (bridge != null) bridge.EventReceived -= OnBridgeEvent;
        }

        void OnBridgeEvent(BridgeEvent ev)
        {
            var user = ev.user;
            if (rules == null || user == null || string.IsNullOrEmpty(user.id)) return;

            switch (ev.type)
            {
                case "comment":
                    if (units.CountFor(user.id) > 0 || HasQueued(user.id)) return;
                    if (rules.anyCommentSpawns || IsJoinCommand(ev.comment?.text, rules.joinKeywords))
                        Grant(user, rules.onJoin);
                    break;
                case "join":
                    if (rules.roomJoinSpawns && units.CountFor(user.id) == 0 && !HasQueued(user.id))
                        Grant(user, rules.onJoin);
                    break;
                case "like":
                {
                    likeBank.TryGetValue(user.id, out int bank);
                    bank += Mathf.Max(1, ev.like.count);
                    int per = Mathf.Max(1, rules.likesPerReward);
                    while (bank >= per)
                    {
                        bank -= per;
                        Grant(user, rules.onLikeReward);
                    }
                    likeBank[user.id] = bank;
                    break;
                }
                case "follow":
                    Grant(user, rules.onFollow);
                    break;
                case "share":
                    Grant(user, rules.onShare);
                    break;
                case "gift":
                {
                    var tier = rules.TierFor(ev.gift.coins);
                    if (tier == null) return;
                    int n = Grant(user, tier.grants, ev.gift.totalCoins, ev.gift.count);
                    GiftSpawned?.Invoke(ev, tier.label, n);
                    break;
                }
            }
        }

        /// <summary>Queue every grant in the list; returns how many units were queued.</summary>
        int Grant(BridgeUser user, List<SpawnGrant> grants, int totalCoins = 0, int giftItems = 0)
        {
            if (grants == null) return 0;
            int total = 0;
            // One viewer's infantry squad climbs over the same stretch of edge.
            int edge = portals.Count > 0 ? nextEdge++ % portals.Count : 0;
            foreach (var g in grants)
            {
                if (g?.type == null) continue;
                int n = g.Count(totalCoins, giftItems);
                bool siege = g.type.entry == UnitEntry.SiegeGate;
                for (int i = 0; i < n; i++)
                {
                    if (queue.Count >= units.Balance.maxQueuedSpawns) { Dropped++; continue; }
                    int entry = siege ? (siegeGates.Count > 0 ? nextGate++ % siegeGates.Count : 0) : edge;
                    queue.Enqueue(new SpawnRequest { userId = user.id, name = user.name, type = g.type, entryIndex = entry });
                    total++;
                }
            }
            return total;
        }

        static bool IsJoinCommand(string text, string[] keywords)
        {
            if (string.IsNullOrEmpty(text) || keywords == null) return false;
            var t = text.Trim().ToLowerInvariant();
            foreach (var k in keywords)
                if (t == k || t.StartsWith(k + " ") || t.Contains(" " + k)) return true;
            return false;
        }

        bool HasQueued(string userId)
        {
            foreach (var r in queue)
                if (r.userId == userId) return true;
            return false;
        }

        void Update()
        {
            if (Paused) return;
            int budget = units.Balance.maxSpawnsPerFrame;
            while (budget-- > 0 && queue.Count > 0 && units.HasRoom)
            {
                var r = queue.Dequeue();
                if (r.type.entry == UnitEntry.SiegeGate && siegeGates.Count > 0)
                {
                    var gate = siegeGates[r.entryIndex % siegeGates.Count];
                    if (gate != null && gate.IsOpen)
                    {
                        units.Spawn(r.userId, r.name, r.type, gate.RandomPoint());
                        continue;
                    }
                }
                var portal = portals.Count > 0 ? portals[r.entryIndex % portals.Count] : null;
                if (portal == null || !portal.IsOpen) portal = FirstOpen(portals);
                if (portal == null) return;
                if (portal.Kind == SpawnKind.TableEdge)
                    units.Spawn(r.userId, r.name, r.type, portal.RandomPoint(), portal.Outward);
                else
                    units.Spawn(r.userId, r.name, r.type, portal.RandomPoint());
            }
        }

        static SpawnPortal FirstOpen(List<SpawnPortal> list)
        {
            foreach (var p in list)
                if (p != null && p.IsOpen) return p;
            return null;
        }
    }
}
