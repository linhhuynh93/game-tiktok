using System.Linq;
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
        readonly Dictionary<string, Lane> lanes = new();

        public enum Lane { Any, Left, Middle, Right }

        /// <summary>Multiplier on the units a gift grants (golden hour, combo). Set by LiveOps.</summary>
        public System.Func<BridgeEvent, float> GiftMultiplier;

        /// <summary>Raised when a viewer picks a lane by comment: (userId, name, lane).</summary>
        public event System.Action<string, string, Lane> LaneChosen;

        public Lane LaneOf(string userId) => lanes.TryGetValue(userId, out var l) ? l : Lane.Any;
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
            if (rules == null || string.IsNullOrEmpty(userId) || Unit.IsBotId(userId) || rules.onHandHit == null || rules.onHandHit.Count == 0) return 0;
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

        void Start()
        {
            if (rules != null && units != null) StartCoroutine(units.Prewarm(AllTypes()));
        }

        /// <summary>Every unit type the rules can spawn.</summary>
        IEnumerable<UnitTypeDef> AllTypes()
        {
            IEnumerable<SpawnGrant> grants = rules.onJoin.Concat(rules.onLikeReward).Concat(rules.onFollow)
                .Concat(rules.onShare).Concat(rules.onHandHit).Concat(rules.giftTiers.SelectMany(t => t.grants));
            return grants.Where(g => g != null && g.type != null).Select(g => g.type).Distinct();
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
                {
                    var lane = ParseLane(ev.comment?.text);
                    if (lane != Lane.Any)
                    {
                        lanes[user.id] = lane;
                        LaneChosen?.Invoke(user.id, user.name, lane);
                        if (units.CountFor(user.id) == 0 && !HasQueued(user.id)) JoinGrant(user);
                        return;
                    }
                    if (units.CountFor(user.id) > 0 || HasQueued(user.id)) return;
                    if (rules.anyCommentSpawns || IsJoinCommand(ev.comment?.text, rules.joinKeywords))
                        JoinGrant(user);
                    break;
                }
                case "join":
                    if (rules.roomJoinSpawns && units.CountFor(user.id) == 0 && !HasQueued(user.id))
                        JoinGrant(user);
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
                    float mul = GiftMultiplier != null ? Mathf.Max(1f, GiftMultiplier(ev)) : 1f;
                    int n = Grant(user, tier.grants, ev.gift.totalCoins, ev.gift.count, mul);
                    GiftSpawned?.Invoke(ev, tier.label, n);
                    break;
                }
            }
        }

        /// <summary>Set by FreeArmy: hand a fighting free-army squad to this viewer instead of spawning (true = done).</summary>
        public System.Func<BridgeUser, bool> TryAdopt;

        void JoinGrant(BridgeUser user)
        {
            if (TryAdopt != null && TryAdopt(user)) return;
            Grant(user, rules.onJoin);
        }

        /// <summary>Queue one free-army squad (times × the units of a comment join). Returns units queued.</summary>
        public int SpawnSquad(string id, string name, int times = 1)
        {
            if (rules == null) return 0;
            var user = new BridgeUser { id = id, name = name };
            int n = 0;
            for (int i = 0; i < Mathf.Max(1, times); i++) n += Grant(user, rules.onJoin);
            return n;
        }

        /// <summary>Free-army soldiers waiting in the spawn queue.</summary>
        public int QueuedBots
        {
            get
            {
                int n = 0;
                foreach (var r in queue)
                    if (Unit.IsBotId(r.userId)) n++;
                return n;
            }
        }

        /// <summary>Queue every grant in the list; returns how many units were queued.</summary>
        int Grant(BridgeUser user, List<SpawnGrant> grants, int totalCoins = 0, int giftItems = 0, float multiplier = 1f)
        {
            if (grants == null) return 0;
            int total = 0;
            // One viewer's infantry squad climbs over the same stretch of edge (their chosen side if any).
            int edge = PickEdge(LaneOf(user.id));
            foreach (var g in grants)
            {
                if (g?.type == null) continue;
                int n = Mathf.RoundToInt(g.Count(totalCoins, giftItems) * multiplier);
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

        int PickEdge(Lane lane)
        {
            if (portals.Count == 0) return 0;
            if (lane != Lane.Any)
                for (int i = 0; i < portals.Count; i++)
                {
                    var p = portals[i];
                    if (p == null) continue;
                    var o = p.Outward;
                    bool match = lane switch
                    {
                        Lane.Left => o.x < -0.5f,
                        Lane.Right => o.x > 0.5f,
                        _ => o.z > 0.5f,
                    };
                    if (match) return i;
                }
            return nextEdge++ % portals.Count;
        }

        Lane ParseLane(string text)
        {
            if (string.IsNullOrEmpty(text) || rules == null) return Lane.Any;
            var t = text.Trim().ToLowerInvariant().Normalize(System.Text.NormalizationForm.FormC);
            if (IsExact(t, rules.laneLeftWords)) return Lane.Left;
            if (IsExact(t, rules.laneRightWords)) return Lane.Right;
            if (IsExact(t, rules.laneMiddleWords)) return Lane.Middle;
            return Lane.Any;
        }

        /// <summary>The whole comment is the word (optionally followed by punctuation / emoji).</summary>
        static bool IsExact(string t, string[] words)
        {
            if (words == null) return false;
            foreach (var w in words)
                if (t == w || (t.StartsWith(w) && t.Length > w.Length && !char.IsLetterOrDigit(t[w.Length]))) return true;
            return false;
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
