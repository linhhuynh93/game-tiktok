using TinySiege.Hand;
using TinySiege.Units;
using UnityEngine;

namespace TinySiege.Director
{
    /// <summary>
    /// "Lính báo thù": when the hand flicks, pinches, slams or captures a viewer's unit during a
    /// match, that viewer gets bonus units (ArmyRules.onHandHit, with cooldown and cap). Being
    /// picked on by the hand becomes a reward, so getting called out never feels like a lost gift.
    /// </summary>
    public class HandRevenge : MonoBehaviour
    {
        [SerializeField] HandController hand;
        [SerializeField] ArmySpawner spawner;
        [SerializeField] MatchDirector match;

        void OnEnable()
        {
            if (hand != null) hand.UnitHit += OnUnitHit;
        }

        void OnDisable()
        {
            if (hand != null) hand.UnitHit -= OnUnitHit;
        }

        void OnUnitHit(HandAction action, Unit unit)
        {
            if (unit == null || match == null || match.State != MatchState.Playing) return;
            int n = spawner.GrantRevenge(unit.UserId, unit.DisplayName);
            if (n > 0) match.Stats.AddRevenge(unit.UserId, unit.DisplayName, n);
        }
    }
}
