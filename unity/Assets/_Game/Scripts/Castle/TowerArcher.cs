using TinySiege.Director;
using TinySiege.Units;
using UnityEngine;

namespace TinySiege.Castle
{
    /// <summary>An archer post on a castle tower: shoots the nearest attacker.</summary>
    public class TowerArcher : MonoBehaviour
    {
        [SerializeField] CastleController castle;
        [SerializeField] UnitManager units;
        [SerializeField] ArrowSystem arrows;
        [SerializeField] MatchConfig config;

        float cooldown;

        void OnEnable() => cooldown = Random.Range(0f, config != null ? config.towerFireIntervalSec : 1f);

        void Update()
        {
            if (!castle.DefenseActive || castle.IsDestroyed) return;
            cooldown -= Time.deltaTime * castle.DefenseRate;
            if (cooldown > 0f) return;

            var target = units.FindTarget(transform.position, config.towerRange);
            if (target == null)
            {
                cooldown = 0.2f; // nobody in range: check again soon
                return;
            }
            cooldown += config.towerFireIntervalSec;
            if (cooldown < 0f) cooldown = 0f;
            arrows.Fire(transform.position, target, config.arrowDamage, config.arrowSpeed, config.arrowArcHeight);
        }
    }
}
