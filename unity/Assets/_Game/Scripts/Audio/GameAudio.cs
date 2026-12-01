using TinySiege.Bridge;
using TinySiege.Castle;
using TinySiege.Director;
using TinySiege.Hand;
using TinySiege.Units;
using UnityEngine;

namespace TinySiege.Audio
{
    /// <summary>Maps game events to sound effects.</summary>
    public class GameAudio : MonoBehaviour
    {
        [SerializeField] SfxPlayer sfx;
        [SerializeField] HandController hand;
        [SerializeField] MatchDirector match;
        [SerializeField] CastleController castle;
        [SerializeField] UnitManager units;
        [SerializeField] BridgeClient bridge;
        [Tooltip("Quà từ chừng này xu trở lên dùng âm thanh quà lớn.")]
        [SerializeField] int bigGiftCoins = 100;
        [Tooltip("Tiếng thành bị đánh: tối đa 1 lần mỗi chừng này giây.")]
        [SerializeField] float castleHitGapSec = 0.35f;

        float lastCastleHit;

        void OnEnable()
        {
            if (hand != null) { hand.ActionImpact += OnHandImpact; }
            if (match != null) { match.WaveStarted += OnWave; match.MatchEnded += OnEnd; }
            if (castle != null) castle.Damaged += OnCastleHit;
            if (units != null) units.UnitCaptured += OnCaptured;
            if (bridge != null) bridge.EventReceived += OnBridge;
        }

        void OnDisable()
        {
            if (hand != null) { hand.ActionImpact -= OnHandImpact; }
            if (match != null) { match.WaveStarted -= OnWave; match.MatchEnded -= OnEnd; }
            if (castle != null) castle.Damaged -= OnCastleHit;
            if (units != null) units.UnitCaptured -= OnCaptured;
            if (bridge != null) bridge.EventReceived -= OnBridge;
        }

        void OnHandImpact(HandAction a, Unit unit, int count)
        {
            switch (a)
            {
                case HandAction.Flick: sfx.Play(Sfx.Flick); break;
                case HandAction.Slam: sfx.Play(Sfx.Slam, Mathf.Clamp(0.7f + count * 0.05f, 0.7f, 1f)); break;
                case HandAction.Pinch:
                case HandAction.Capture: sfx.Play(Sfx.Pinch); break;
            }
        }

        void OnCaptured(Unit u) => sfx.Play(Sfx.Capture);
        void OnWave(int wave) => sfx.Play(Sfx.Wave);
        void OnEnd(MatchResult r) => sfx.Play(r == MatchResult.StreamerWin ? Sfx.Win : Sfx.Lose);

        void OnCastleHit(int amount, string userId, string name)
        {
            if (Time.unscaledTime - lastCastleHit < castleHitGapSec) return;
            lastCastleHit = Time.unscaledTime;
            sfx.Play(Sfx.CastleHit, 0.6f);
        }

        void OnBridge(BridgeEvent ev)
        {
            if (ev.type != "gift" || ev.gift == null) return;
            sfx.Play(ev.gift.totalCoins >= bigGiftCoins ? Sfx.BigGift : Sfx.Gift);
        }
    }
}
