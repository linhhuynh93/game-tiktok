using System.Collections.Generic;
using TinySiege.Bridge;
using UnityEngine;

namespace TinySiege.Units
{
    /// <summary>
    /// Turns bridge events into spawn requests (rules in UnitBalance) and drains
    /// them a few per frame so a big gift doesn't spike one frame.
    /// </summary>
    public class ArmySpawner : MonoBehaviour
    {
        [SerializeField] BridgeClient bridge;
        [SerializeField] UnitManager units;
        [SerializeField] List<SpawnPortal> portals = new();

        struct SpawnRequest
        {
            public string userId;
            public string name;
            public int portalIndex;
        }

        readonly Queue<SpawnRequest> queue = new();
        int nextPortal;

        public int Queued => queue.Count;
        public int Dropped { get; private set; }

        /// <summary>While paused, requests are still queued (viewers joining during the
        /// results screen get into the next match) but nobody is spawned.</summary>
        public bool Paused { get; set; }

        public void ClearQueue() => queue.Clear();

        /// <summary>Raised for every accepted gift: (event, units granted). UI banner hooks here later.</summary>
        public event System.Action<BridgeEvent, int> GiftSpawned;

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
            var b = units.Balance;
            var user = ev.user;
            if (user == null || string.IsNullOrEmpty(user.id)) return;

            switch (ev.type)
            {
                case "comment":
                    if (units.CountFor(user.id) > 0 || HasQueued(user.id)) return;
                    if (b.anyCommentSpawns || IsJoinCommand(ev.comment?.text, b.joinKeywords))
                        Enqueue(user, 1);
                    break;
                case "join":
                    if (b.roomJoinSpawns && units.CountFor(user.id) == 0 && !HasQueued(user.id))
                        Enqueue(user, 1);
                    break;
                case "gift":
                {
                    int n = b.UnitsForGift(ev.gift.totalCoins);
                    Enqueue(user, n);
                    GiftSpawned?.Invoke(ev, n);
                    break;
                }
                case "follow":
                    if (b.followUnits > 0) Enqueue(user, b.followUnits);
                    break;
                case "share":
                    if (b.shareUnits > 0) Enqueue(user, b.shareUnits);
                    break;
            }
        }

        static bool IsJoinCommand(string text, string[] keywords)
        {
            if (string.IsNullOrEmpty(text)) return false;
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

        void Enqueue(BridgeUser user, int count)
        {
            if (portals.Count == 0) return;
            // One viewer's squad comes out of the same gate.
            int portal = nextPortal++ % portals.Count;
            for (int i = 0; i < count; i++)
            {
                if (queue.Count >= units.Balance.maxQueuedSpawns) { Dropped++; continue; }
                queue.Enqueue(new SpawnRequest { userId = user.id, name = user.name, portalIndex = portal });
            }
        }

        void Update()
        {
            if (Paused) return;
            int budget = units.Balance.maxSpawnsPerFrame;
            while (budget-- > 0 && queue.Count > 0 && units.HasRoom)
            {
                var r = queue.Dequeue();
                var portal = portals[r.portalIndex % portals.Count];
                if (portal == null || !portal.IsOpen) portal = FirstOpenPortal();
                if (portal == null) return;
                units.Spawn(r.userId, r.name, portal.RandomPoint());
            }
        }

        SpawnPortal FirstOpenPortal()
        {
            foreach (var p in portals)
                if (p != null && p.IsOpen) return p;
            return null;
        }
    }
}
