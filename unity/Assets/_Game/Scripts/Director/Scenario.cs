using System;

namespace TinySiege.Director
{
    // Data model of scenarios/*.json (see scenarios/README.md). Parsed with JsonUtility:
    // missing fields keep the defaults below.

    [Serializable]
    public class ScenarioTrigger
    {
        /// <summary>
        /// Viewer events: comment | gift | like | follow | share | join.
        /// Game events: siege_arrived | castle_hp_below | crowd | idle | only_free_army | wave_start | match_won | match_lost.
        /// </summary>
        public string @event = "";
        /// <summary>gift: total coins of the gift event must be within [minCoins, maxCoins] (0 = no max).</summary>
        public int minCoins;
        public int maxCoins;
        /// <summary>comment: any keyword contained in the (lower-cased) comment.</summary>
        public string[] keywords = Array.Empty<string>();
        /// <summary>siege_arrived: unit type asset name (Catapult, Ram, Trebuchet; empty = any siege).</summary>
        public string unitType = "";
        /// <summary>castle_hp_below: fraction 0..1.</summary>
        public float value;
        /// <summary>crowd: units attacking the castle; like: likes in one event.</summary>
        public int minCount;
        /// <summary>idle / only_free_army: seconds without any hand action (only_free_army: and no viewer has soldiers).</summary>
        public float seconds;
    }

    [Serializable]
    public class Scenario
    {
        public string id = "";
        public bool enabled = true;
        public ScenarioTrigger trigger = new();
        /// <summary>event_user_unit | event_unit | random_unit | random_infantry | biggest_siege |
        /// crowd | top_damage_user | free_army_unit | none</summary>
        public string target = "none";
        /// <summary>flick | pinch | slam | point | wave | thumbs_up | grab_to_tower (capture onto a watchtower)</summary>
        public string action = "point";
        /// <summary>Line ids from scenarios/_lines.json; one is picked at random.</summary>
        public string[] lines = Array.Empty<string>();
        /// <summary>grab_to_tower only: lines used when the watchtowers are full and the hand just pinches and tosses.</summary>
        public string[] fallbackLines = Array.Empty<string>();
        /// <summary>dust_poof | shake | sparkle | none</summary>
        public string vfx = "none";
        public float cooldownSec = 8f;
        public float weight = 1f;
        public int priority = 1;
        /// <summary>How long to wait for the target to exist (e.g. a gift's units still climbing in).</summary>
        public float waitSec = 8f;
    }

    [Serializable]
    public class ScenarioLine
    {
        public string id = "";
        /// <summary>Subtitle text; {name}, {gift}, {count} are replaced.</summary>
        public string text = "";
    }

    [Serializable]
    public class LineBook
    {
        public ScenarioLine[] lines = Array.Empty<ScenarioLine>();
    }
}
