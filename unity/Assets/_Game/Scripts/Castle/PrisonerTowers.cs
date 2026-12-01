using System;
using TinySiege.Director;
using TinySiege.Units;
using UnityEngine;
using Random = UnityEngine.Random;

namespace TinySiege.Castle
{
    /// <summary>
    /// Wooden watchtowers beside the castle. The hand drops captured soldiers on them
    /// ("grab_to_tower"): they switch sides, keep the viewer's name (green) and shoot
    /// arrows at the attackers. If the castle falls they jump down and rejoin the chat.
    /// </summary>
    public class PrisonerTowers : MonoBehaviour
    {
        [SerializeField] UnitManager units;
        [SerializeField] ArrowSystem arrows;
        [SerializeField] CastleController castle;
        [SerializeField] MatchConfig config;
        [Tooltip("Where prisoners stand (feet), facing +Z of each slot.")]
        [SerializeField] Transform[] slots;

        Unit[] occupants;
        int[] occupantGen;
        bool[] reserved;

        public int SlotCount => slots != null ? slots.Length : 0;
        public int PrisonerCount
        {
            get
            {
                int n = 0;
                for (int i = 0; i < SlotCount; i++) if (IsOccupied(i)) n++;
                return n;
            }
        }

        /// <summary>(prisoner) just took up its post.</summary>
        public event Action<Unit> PrisonerPlaced;

        void Awake()
        {
            occupants = new Unit[SlotCount];
            occupantGen = new int[SlotCount];
            reserved = new bool[SlotCount];
        }

        void OnEnable()
        {
            if (castle != null) castle.Destroyed += ReleaseAll;
        }

        void OnDisable()
        {
            if (castle != null) castle.Destroyed -= ReleaseAll;
        }

        bool IsOccupied(int i)
        {
            var u = occupants[i];
            return u != null && u.Generation == occupantGen[i] && u.IsPrisoner && u.PrisonSlot == i;
        }

        /// <summary>Book a free slot for a unit the hand is about to carry over. Prefers the emptier tower side.</summary>
        public bool TryReserve(out int slot)
        {
            slot = -1;
            int free = 0;
            for (int i = 0; i < SlotCount; i++)
                if (!IsOccupied(i) && !reserved[i] && Random.Range(0, ++free) == 0) slot = i;
            if (slot < 0) return false;
            reserved[slot] = true;
            return true;
        }

        public void CancelReservation(int slot)
        {
            if (slot >= 0 && slot < SlotCount) reserved[slot] = false;
        }

        public Vector3 SlotPosition(int slot) => slots[slot].position;
        public Quaternion SlotRotation(int slot) => slots[slot].rotation;

        /// <summary>Set the carried unit down on its slot: it changes sides.</summary>
        public bool Place(int slot, Unit unit)
        {
            if (slot < 0 || slot >= SlotCount) return false;
            reserved[slot] = false;
            if (!units.MakePrisoner(unit, slot, SlotPosition(slot), SlotRotation(slot))) return false;
            occupants[slot] = unit;
            occupantGen[slot] = unit.Generation;
            PrisonerPlaced?.Invoke(unit);
            return true;
        }

        void Update()
        {
            if (castle == null || !castle.DefenseActive || castle.IsDestroyed) return;
            float dt = Time.deltaTime * castle.DefenseRate;
            for (int i = 0; i < SlotCount; i++)
            {
                if (!IsOccupied(i)) continue;
                var u = occupants[i];
                if (u.StunTimer > 0f) continue; // still cheering
                u.FireTimer -= dt;
                if (u.FireTimer > 0f) continue;

                var from = u.transform.position + Vector3.up * 0.5f;
                var target = units.FindTarget(from, config.prisonerRange);
                if (target == null) { u.FireTimer = 0.25f; continue; }
                u.FireTimer = config.prisonerFireIntervalSec * Random.Range(0.85f, 1.15f);
                var face = target.transform.position - u.transform.position;
                face.y = 0f;
                if (face.sqrMagnitude > 0.001f) u.transform.rotation = Quaternion.LookRotation(face);
                u.LungeTimer = 0.45f; // attack animation
                arrows.Fire(from, target, config.prisonerArrowDamage, config.arrowSpeed, config.arrowArcHeight,
                    u.UserId, u.DisplayName);
            }
        }

        /// <summary>The castle fell: prisoners leap off their towers and rejoin the attackers.</summary>
        public void ReleaseAll()
        {
            for (int i = 0; i < SlotCount; i++)
            {
                reserved[i] = false;
                if (IsOccupied(i)) Free(i);
            }
        }

        /// <summary>The prisoner on duty. Owner's prisoner first if userId is given, else the longest-held.</summary>
        public Unit PickPrisoner(string preferUserId = null)
        {
            Unit best = null;
            for (int i = 0; i < SlotCount; i++)
            {
                if (!IsOccupied(i)) continue;
                var u = occupants[i];
                if (preferUserId != null && u.UserId == preferUserId) return u;
                if (best == null || u.SpawnSeq < best.SpawnSeq) best = u;
            }
            return best;
        }

        /// <summary>Jailbreak: one prisoner leaps off its tower and rejoins the attackers.</summary>
        public bool Release(Unit prisoner)
        {
            for (int i = 0; i < SlotCount; i++)
                if (IsOccupied(i) && occupants[i] == prisoner)
                {
                    Free(i);
                    return true;
                }
            return false;
        }

        void Free(int i)
        {
            var u = occupants[i];
            occupants[i] = null;
            var outward = u.transform.position - castle.Center;
            outward.y = 0f;
            outward = outward.sqrMagnitude > 0.001f ? outward.normalized : Vector3.back;
            units.FreePrisoner(u, outward * 2.5f + Vector3.up * 4f);
        }

        /// <summary>New match: forget everyone (units were despawned).</summary>
        public void ClearAll()
        {
            for (int i = 0; i < SlotCount; i++) { occupants[i] = null; reserved[i] = false; }
        }
    }
}
