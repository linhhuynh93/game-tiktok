using System;
using System.Collections;
using System.Collections.Generic;
using TinySiege.Castle;
using TinySiege.Director;
using TinySiege.Units;
using UnityEngine;
using Random = UnityEngine.Random;

namespace TinySiege.Hand
{
    public enum HandAction
    {
        Flick, Pinch, Slam,
        /// <summary>Gestures: no damage, just attitude.</summary>
        Point, Wave, ThumbsUp,
        /// <summary>Pinch a soldier and set it on a watchtower: it changes sides (prisoner).</summary>
        Capture,
    }

    /// <summary>
    /// The giant streamer hand. Plays one scripted action at a time (flick, pinch,
    /// slam) as a coroutine and returns to its rest spot at the right edge.
    /// The Director (step 6) decides what to do; for now an auto-demo picks randomly.
    /// </summary>
    public class HandController : MonoBehaviour
    {
        [SerializeField] HandConfig config;
        [SerializeField] HandRig rig;
        [SerializeField] UnitManager units;
        [SerializeField] CastleController castle;
        [SerializeField] MatchDirector match;
        [SerializeField] CameraShake cameraShake;
        [SerializeField] PrisonerTowers prisoners;

        public bool Busy { get; private set; }
        /// <summary>The last flick was a "super flick" (extra power).</summary>
        public bool LastFlickSuper { get; private set; }
        /// <summary>Runtime switch for the random demo (initialised from HandConfig.autoDemo).</summary>
        public bool AutoDemoEnabled { get; set; }
        public HandAction? CurrentAction { get; private set; }

        /// <summary>Action begins (target may be null for slam).</summary>
        public event Action<HandAction, Unit> ActionStarted;
        /// <summary>Moment of contact: (action, main unit or null, units affected).</summary>
        public event Action<HandAction, Unit, int> ActionImpact;
        /// <summary>A viewer's unit was flicked, pinched, captured or caught in a slam (once per unit).</summary>
        public event Action<HandAction, Unit> UnitHit;

        Unit target;
        Unit held;
        int reservedSlot = -1;
        bool returning;
        float autoTimer;
        readonly List<Unit> hits = new();

        Quaternion RestRotation => ArmRotation(config.restPosition, config.restPitchDeg);

        /// <summary>Hand orientation with the forearm pointing back toward the virtual shoulder
        /// (behind-right of the camera), fingers toward the point, pitched down by pitchDeg.</summary>
        Quaternion ArmRotation(Vector3 point, float pitchDeg)
        {
            var dir = Flat(point - config.shoulderPosition);
            if (dir.sqrMagnitude < 0.0001f) dir = Vector3.forward;
            return Quaternion.LookRotation(dir.normalized, Vector3.up) * Quaternion.Euler(pitchDeg, 0f, 0f);
        }

        Vector3 AwayFromShoulder(Vector3 point)
        {
            var d = Flat(point - config.shoulderPosition);
            return d.sqrMagnitude > 0.0001f ? d.normalized : Vector3.forward;
        }

        void Start()
        {
            transform.localScale = Vector3.one * config.handScale;
            transform.SetPositionAndRotation(config.restPosition, RestRotation);
            rig.Apply(HandPose.Relaxed);
            AutoDemoEnabled = config.autoDemo;
            ResetAutoTimer();
        }

        void OnEnable()
        {
            if (match != null) match.StateChanged += OnMatchState;
        }

        void OnDisable()
        {
            if (match != null) match.StateChanged -= OnMatchState;
        }

        void OnMatchState(MatchState s)
        {
            if (s != MatchState.Playing) Abort();
        }

        // ------------------------------------------------------------------ public API

        /// <summary>Start an action. Returns false if the hand is busy or there is no valid target.</summary>
        public bool Perform(HandAction action, Unit unit = null) => PerformInternal(action, unit, null);

        /// <summary>Slam a specific spot (e.g. the middle of a crowd).</summary>
        public bool PerformSlamAt(Vector3 point) => PerformInternal(HandAction.Slam, null, point);

        public static bool IsGesture(HandAction a) => a == HandAction.Point || a == HandAction.Wave || a == HandAction.ThumbsUp;

        bool PerformInternal(HandAction action, Unit unit, Vector3? point)
        {
            if (Busy) return false;
            if (action == HandAction.Capture && (prisoners == null || !prisoners.TryReserve(out reservedSlot)))
            {
                reservedSlot = -1;
                action = HandAction.Pinch; // towers full: an ordinary pinch-and-toss instead
            }
            if (action == HandAction.Pinch || action == HandAction.Capture)
            {
                // Only foot soldiers can be picked up; siege engines are too heavy.
                unit ??= units.PickRandom(u => CanGrab(u) && units.IsOverTable(u.transform.position));
                if (unit == null || !unit.IsTargetable || !CanGrab(unit))
                {
                    CancelReservation();
                    return false;
                }
            }
            else if (action == HandAction.Flick)
            {
                // Anyone can be flicked: soldiers fly off, siege engines get shoved back.
                unit ??= units.PickRandom(u => units.IsOverTable(u.transform.position));
                if (unit == null || !unit.IsTargetable) return false;
            }
            else if (action == HandAction.Slam)
            {
                if (point == null)
                {
                    // Slams go for siege engines first (the big-gift units), then any crowd.
                    unit ??= units.PickRandom(u => u.Type != null && u.Type.isSiege) ?? units.PickRandom();
                    if (unit == null) return false;
                    point = unit.transform.position;
                }
            }
            else if (action == HandAction.Point)
            {
                if (unit != null && !unit.IsTargetable) unit = null; // then it wags a finger at the camera
            }

            StopAllCoroutines(); // cancels a return-to-rest in progress
            returning = false;
            Busy = true;
            CurrentAction = action;
            target = unit;
            if (target != null && action != HandAction.Slam) target.Frozen = true; // "caught" moment
            ActionStarted?.Invoke(action, target);

            IEnumerator routine = action switch
            {
                HandAction.Flick => FlickRoutine(unit),
                HandAction.Pinch => PinchRoutine(unit),
                HandAction.Capture => CaptureRoutine(unit, reservedSlot),
                HandAction.Slam => SlamRoutine(point.Value),
                HandAction.Point => PointRoutine(unit),
                HandAction.Wave => WaveRoutine(),
                _ => ThumbsUpRoutine(),
            };
            StartCoroutine(Run(routine));
            return true;
        }

        public void Abort()
        {
            if (!Busy) return;
            StopAllCoroutines();
            ReleaseTarget();
            CancelReservation();
            if (held != null)
            {
                units.Impact(held, 0, Vector3.zero, Random.insideUnitSphere * 200f); // dropped, survives
                held = null;
            }
            Busy = false;
            CurrentAction = null;
            StartCoroutine(ReturnToRest());
        }

        // ------------------------------------------------------------------ loop

        void Update()
        {
            if (!Busy && !returning) IdleBob();
            AutoDemo();
        }

        void LateUpdate()
        {
            AimForearm();
            if (held == null) return;
            // Dangle from the pinch by the head.
            var pinch = rig.WorldPoint(HandPoint.Pinch);
            held.transform.position = pinch + Vector3.down * 0.55f; // head height of a 0.7 soldier
            float swing = Mathf.Sin(Time.time * 11f) * 12f;
            held.transform.rotation = Quaternion.Euler(swing, held.transform.eulerAngles.y, swing * 0.5f);
        }

        Transform forearm;
        Quaternion forearmRest; // forearm rotation in hand space at rest (it points back along -Z)

        /// <summary>The forearm pivots at the wrist and always runs back toward the virtual shoulder
        /// (behind-right of the camera), so the arm enters from the bottom-right like a real arm
        /// reaching over the table — even when the hand pitches down to pinch or slam.</summary>
        void AimForearm()
        {
            if (forearm == null)
            {
                forearm = HandRig.FindDeep(transform, "Forearm");
                if (forearm == null) return;
                // Works for any bone orientation: remember the bone's rotation relative to a
                // "looking back along the arm" frame, then aim that frame at the shoulder.
                var restFrame = Quaternion.LookRotation(Vector3.back, Vector3.up);
                forearmRest = Quaternion.Inverse(restFrame) * (Quaternion.Inverse(transform.rotation) * forearm.rotation);
            }
            var toShoulder = config.shoulderPosition - forearm.position;
            if (toShoulder.sqrMagnitude > 0.01f)
                forearm.rotation = Quaternion.LookRotation(toShoulder.normalized, Vector3.up) * forearmRest;
        }

        void IdleBob()
        {
            var p = config.restPosition + Vector3.up * (Mathf.Sin(Time.time * 1.3f) * config.idleBobAmount);
            transform.position = Vector3.Lerp(transform.position, p, 1f - Mathf.Exp(-6f * Time.deltaTime));
            transform.rotation = Quaternion.Slerp(transform.rotation, RestRotation, 1f - Mathf.Exp(-6f * Time.deltaTime));
            float breathe = (Mathf.Sin(Time.time * 0.9f) + 1f) * 0.04f;
            var pose = HandPose.Relaxed;
            pose.index += breathe; pose.middle += breathe; pose.ring += breathe; pose.pinky += breathe;
            rig.Apply(HandPose.Lerp(rig.Current, pose, 1f - Mathf.Exp(-5f * Time.deltaTime)));
        }

        void AutoDemo()
        {
            if (!AutoDemoEnabled || Busy || match == null || match.State != MatchState.Playing) return;
            autoTimer -= Time.deltaTime;
            if (autoTimer > 0f) return;
            ResetAutoTimer();
            var action = (HandAction)Random.Range(0, 3);
            Perform(action);
        }

        void ResetAutoTimer() =>
            autoTimer = Random.Range(config.autoDemoIntervalSec.x, config.autoDemoIntervalSec.y);

        // ------------------------------------------------------------------ actions

        IEnumerator Run(IEnumerator action)
        {
            yield return action;
            ReleaseTarget();
            CancelReservation();
            Busy = false;
            CurrentAction = null;
            yield return ReturnToRest();
        }

        IEnumerator FlickRoutine(Unit unit)
        {
            int gen = unit.Generation;
            // Flick away from the viewer (the way the fingers point), bent away from the castle.
            var away = AwayFromShoulder(unit.transform.position);
            var outward = Flat(unit.transform.position - castle.Center).normalized;
            var dir = Flat(away + outward * 0.9f).normalized;
            if (Vector3.Dot(dir, away) < 0.2f) dir = Flat(away * 0.6f + dir).normalized; // keep it a forward flick

            var rot = Quaternion.LookRotation(dir, Vector3.up) * Quaternion.Euler(35f, 0f, 0f);
            var tipLocal = rig.LocalPoint(HandPose.FlickReady, HandPoint.IndexTip);
            Vector3 Contact() => unit.transform.position + Vector3.up * 0.28f - dir * 0.25f;

            yield return MoveTo(() => Contact() + Vector3.up * 1.1f - Off(rot, tipLocal), rot, HandPose.FlickReady, config.approachSec, Ease.InOut);
            if (!Valid(unit, gen)) yield break;
            yield return MoveTo(() => Contact() - Off(rot, tipLocal), rot, HandPose.FlickReady, 0.2f, Ease.Out);
            if (!Valid(unit, gen)) yield break;

            // Wind-up: tiny tremble while the finger is loaded.
            float t = 0f;
            var basePos = transform.position;
            while (t < config.flickWindupSec)
            {
                t += Time.deltaTime;
                transform.position = basePos + Random.insideUnitSphere * 0.012f;
                yield return null;
            }
            transform.position = basePos;
            if (!Valid(unit, gen)) yield break;

            // Snap!
            bool super = Random.value < config.superFlickChance;
            float power = super ? config.superFlickMultiplier : Random.Range(config.flickPowerRange.x, config.flickPowerRange.y);
            LastFlickSuper = super;
            var vel = dir * (config.flickSpeed * power) + Vector3.up * (config.flickUpSpeed * Mathf.Lerp(1f, power, 0.6f));
            var spin = new Vector3(Random.Range(-1f, 1f), Random.Range(-1f, 1f), Random.Range(-1f, 1f)).normalized * config.flickSpinDeg;
            yield return PoseTo(HandPose.FlickRelease, 0.035f);
            ReleaseTarget();
            // Flick hurts a little and sends it flying: it loses time (dazed or climbing back) too.
            units.Impact(unit, config.flick.For(unit.MaxHp), vel, spin, showName: true);
            ActionImpact?.Invoke(HandAction.Flick, unit, 1);
            UnitHit?.Invoke(HandAction.Flick, unit);
            cameraShake?.Shake(0.04f, 0.12f);
            yield return PoseTo(HandPose.FlickRelease, 0.035f);
            yield return Wait(0.3f);
        }

        /// <summary>Reach down, pinch the soldier by the head and lift it (sets held on success).</summary>
        IEnumerator GrabRoutine(Unit unit, Quaternion rot)
        {
            int gen = unit.Generation;
            var pinchOpen = rig.LocalPoint(HandPose.PinchOpen, HandPoint.Pinch);
            var pinchClosed = rig.LocalPoint(HandPose.PinchClosed, HandPoint.Pinch);
            Vector3 Grip() => unit.transform.position + Vector3.up * 0.55f;

            yield return MoveTo(() => Grip() + Vector3.up * 1.2f - Off(rot, pinchOpen), rot, HandPose.PinchOpen, config.approachSec, Ease.InOut);
            if (!Valid(unit, gen)) yield break;
            yield return MoveTo(() => Grip() - Off(rot, pinchClosed), rot, HandPose.PinchOpen, 0.22f, Ease.Out);
            if (!Valid(unit, gen)) yield break;
            yield return PoseTo(HandPose.PinchClosed, 0.1f);
            if (!Valid(unit, gen)) yield break;

            target = null;
            if (!units.Hold(unit)) yield break;
            held = unit;
        }

        IEnumerator PinchRoutine(Unit unit)
        {
            var rot = ArmRotation(unit.transform.position, 50f);
            yield return GrabRoutine(unit, rot);
            if (held == null) yield break;
            ActionImpact?.Invoke(HandAction.Pinch, unit, 1);
            UnitHit?.Invoke(HandAction.Pinch, unit);

            // Lift up and bring it toward the camera.
            var liftTo = transform.position + Vector3.up * config.pinchLiftHeight - AwayFromShoulder(transform.position) * 0.8f;
            yield return MoveTo(() => liftTo, rot, HandPose.PinchClosed, 0.45f, Ease.Out);

            // Shake it ("Mày hả bưởi?").
            float t = 0f;
            var baseRot = transform.rotation;
            while (t < config.pinchHoldSec)
            {
                t += Time.deltaTime;
                transform.rotation = baseRot * Quaternion.Euler(0f, 0f, Mathf.Sin(t * 22f) * config.pinchShakeDeg);
                yield return null;
            }
            transform.rotation = baseRot;

            // Toss it away (forward and to one side), off the table.
            var tossAway = AwayFromShoulder(transform.position);
            var side = Vector3.Cross(Vector3.up, tossAway) * (Random.value < 0.5f ? -1f : 1f);
            var tossDir = (tossAway + side * Random.Range(0.3f, 0.9f)).normalized;
            var start = transform.position;
            yield return MoveTo(() => start + tossDir * 0.8f + Vector3.up * 0.3f, rot, HandPose.PinchClosed, 0.12f, Ease.In);
            var thrown = held;
            held = null;
            // The squeeze hurts: weak soldiers die, tough ones are tossed away and come back.
            units.Impact(thrown, config.pinch.For(thrown.MaxHp), tossDir * config.pinchThrowSpeed + Vector3.up * 4f,
                Random.insideUnitSphere * 720f, showName: true);
            yield return PoseTo(HandPose.PinchOpen, 0.08f);
            yield return Wait(0.25f);
        }

        /// <summary>Pinch a soldier, give it a shake, carry it to a watchtower and set it down there.</summary>
        IEnumerator CaptureRoutine(Unit unit, int slot)
        {
            var rot = ArmRotation(unit.transform.position, 50f);
            yield return GrabRoutine(unit, rot);
            if (held == null) yield break;
            ActionImpact?.Invoke(HandAction.Capture, unit, 1);
            UnitHit?.Invoke(HandAction.Capture, unit);

            // Lift and shake ("Bắt được mày rồi!").
            var liftTo = transform.position + Vector3.up * config.pinchLiftHeight * 0.7f;
            yield return MoveTo(() => liftTo, rot, HandPose.PinchClosed, 0.35f, Ease.Out);
            float t = 0f;
            var baseRot = transform.rotation;
            while (t < config.captureShakeSec)
            {
                t += Time.deltaTime;
                transform.rotation = baseRot * Quaternion.Euler(0f, 0f, Mathf.Sin(t * 22f) * config.pinchShakeDeg);
                yield return null;
            }

            // Carry it over the tower, then lower it onto the platform.
            var pinchClosed = rig.LocalPoint(HandPose.PinchClosed, HandPoint.Pinch);
            var feet = prisoners.SlotPosition(slot);
            var carryRot = ArmRotation(feet, 50f);
            var grip = feet + Vector3.up * 0.55f; // held units dangle 0.55 below the pinch
            yield return MoveTo(() => grip + Vector3.up * config.captureHoverHeight - Off(carryRot, pinchClosed), carryRot,
                HandPose.PinchClosed, config.captureCarrySec, Ease.InOut);
            yield return MoveTo(() => grip - Off(carryRot, pinchClosed), carryRot, HandPose.PinchClosed, 0.25f, Ease.Out);

            var placed = held;
            held = null;
            reservedSlot = -1;
            if (!prisoners.Place(slot, placed))
            {
                units.Impact(placed, 0, Vector3.zero, Random.insideUnitSphere * 200f);
                yield break;
            }
            yield return PoseTo(HandPose.PinchOpen, 0.1f);
            // Back off upward so the hand doesn't sit on the tower.
            var up = transform.position + Vector3.up * 1.2f;
            yield return MoveTo(() => up, carryRot, HandPose.PinchOpen, 0.25f, Ease.Out);
        }

        IEnumerator SlamRoutine(Vector3 point)
        {
            // Never slam on top of the castle.
            var fromCastle = Flat(point - castle.Center);
            float minDist = castle.FootprintRadius + config.slamCastleClearance;
            if (fromCastle.magnitude < minDist)
                point = castle.Center + (fromCastle.sqrMagnitude > 0.001f ? fromCastle.normalized : Vector3.back) * minDist;
            point.y = 0f;

            var rot = ArmRotation(point, 4f);
            var palm = rig.LocalPoint(HandPose.Flat, HandPoint.PalmCenter);

            yield return MoveTo(() => point + Vector3.up * config.slamRaiseHeight - Off(rot, palm), rot, HandPose.Flat, config.approachSec, Ease.InOut);
            // Anticipation: rise a little more.
            yield return MoveTo(() => point + Vector3.up * (config.slamRaiseHeight + 0.5f) - Off(rot, palm), rot, HandPose.Flat, config.slamHoldSec, Ease.Out);
            // Drop!
            yield return MoveTo(() => point + Vector3.up * 0.2f - Off(rot, palm), rot, HandPose.Flat, config.slamDropSec, Ease.In);

            units.UnitsInRadius(point, config.slamRadius, hits);
            foreach (var u in hits)
            {
                var away = Flat(u.transform.position - point);
                away = away.sqrMagnitude > 0.0001f ? away.normalized : Random.insideUnitSphere;
                var vel = away * config.slamOutSpeed * Random.Range(0.6f, 1.2f) + Vector3.up * config.slamUpSpeed * Random.Range(0.6f, 1.2f);
                // Full damage under the palm, less toward the fingertips' reach.
                float dist = Flat(u.transform.position - point).magnitude;
                float falloff = Mathf.Lerp(1f, config.slamEdgeDamageFactor, Mathf.Clamp01(dist / config.slamRadius));
                units.Impact(u, config.slam.For(u.MaxHp, falloff), vel, Random.insideUnitSphere * 600f);
                UnitHit?.Invoke(HandAction.Slam, u);
            }
            ActionImpact?.Invoke(HandAction.Slam, null, hits.Count);
            cameraShake?.Shake(config.slamShake, 0.3f);
            yield return Wait(0.4f);
        }

        // ------------------------------------------------------------------ gestures

        Camera Cam => Camera.main;

        /// <summary>Hover near the target and point at it (or wag a finger at the camera).</summary>
        IEnumerator PointRoutine(Unit unit)
        {
            Vector3 aim;
            Vector3 pos;
            if (unit != null)
            {
                aim = unit.transform.position + Vector3.up * 0.4f;
                pos = aim - AwayFromShoulder(aim) * 2.4f + Vector3.up * 2.4f;
            }
            else
            {
                pos = config.presentPosition;
                aim = Cam != null ? Cam.transform.position : pos + Vector3.back;
            }
            var rot = Quaternion.LookRotation((aim - pos).normalized, Vector3.up);
            yield return MoveTo(() => pos, rot, HandPose.Point, config.approachSec, Ease.InOut);
            // Accusing jabs (or a wag when pointing at the viewers).
            float t = 0f;
            var dir = (aim - pos).normalized;
            while (t < config.gestureHoldSec)
            {
                t += Time.deltaTime;
                if (unit != null) transform.position = pos + dir * (Mathf.Abs(Mathf.Sin(t * 9f)) * 0.25f);
                else transform.rotation = rot * Quaternion.Euler(0f, Mathf.Sin(t * 10f) * 18f, 0f);
                yield return null;
            }
        }

        /// <summary>Palm to the camera, waving side to side.</summary>
        IEnumerator WaveRoutine()
        {
            var pos = config.presentPosition;
            var away = Cam != null ? Flat(pos - Cam.transform.position).normalized : Vector3.forward;
            var rot = Quaternion.LookRotation(Vector3.up, away); // fingers up, palm (-Y) facing the camera
            yield return MoveTo(() => pos, rot, HandPose.Wave, config.approachSec, Ease.InOut);
            float t = 0f;
            while (t < config.gestureHoldSec)
            {
                t += Time.deltaTime;
                transform.rotation = rot * Quaternion.Euler(0f, Mathf.Sin(t * 9f) * 25f, 0f);
                yield return null;
            }
        }

        /// <summary>Fist with the thumb up, facing the camera, with a little bounce.</summary>
        IEnumerator ThumbsUpRoutine()
        {
            var pos = config.presentPosition;
            var camRight = Cam != null ? Flat(Cam.transform.right).normalized : Vector3.right;
            var camFwd = Cam != null ? Flat(Cam.transform.forward).normalized : Vector3.forward;
            // Thumb is on the hand's -X: point it up; knuckles face away from the camera.
            var rot = Quaternion.LookRotation(-camRight, camFwd);
            yield return MoveTo(() => pos, rot, HandPose.ThumbsUp, config.approachSec, Ease.InOut);
            float t = 0f;
            while (t < config.gestureHoldSec)
            {
                t += Time.deltaTime;
                transform.position = pos + Vector3.up * (Mathf.Abs(Mathf.Sin(t * 6f)) * 0.2f);
                yield return null;
            }
        }

        IEnumerator ReturnToRest()
        {
            returning = true;
            yield return MoveTo(() => config.restPosition, RestRotation, HandPose.Relaxed, config.returnSec, Ease.InOut);
            returning = false;
        }

        // ------------------------------------------------------------------ helpers

        static class Ease
        {
            public static float InOut(float k) => k * k * (3f - 2f * k);
            public static float Out(float k) => 1f - (1f - k) * (1f - k);
            public static float In(float k) => k * k * k;
        }

        IEnumerator MoveTo(Func<Vector3> position, Quaternion rotation, HandPose pose, float duration, Func<float, float> ease)
        {
            var p0 = transform.position;
            var r0 = transform.rotation;
            var pose0 = rig.Current;
            float t = 0f;
            while (t < duration)
            {
                t += Time.deltaTime;
                float k = ease(Mathf.Clamp01(t / duration));
                transform.position = Vector3.LerpUnclamped(p0, position(), k);
                transform.rotation = Quaternion.Slerp(r0, rotation, k);
                rig.Apply(HandPose.Lerp(pose0, pose, k));
                yield return null;
            }
            transform.SetPositionAndRotation(position(), rotation);
            rig.Apply(pose);
        }

        IEnumerator PoseTo(HandPose pose, float duration)
        {
            var pose0 = rig.Current;
            float t = 0f;
            while (t < duration)
            {
                t += Time.deltaTime;
                rig.Apply(HandPose.Lerp(pose0, pose, Mathf.Clamp01(t / duration)));
                yield return null;
            }
            rig.Apply(pose);
        }

        static IEnumerator Wait(float sec)
        {
            float t = 0f;
            while (t < sec) { t += Time.deltaTime; yield return null; }
        }

        static Vector3 Flat(Vector3 v) => new(v.x, 0f, v.z);

        /// <summary>World offset of a hand-space point for a given orientation (respects hand scale).</summary>
        Vector3 Off(Quaternion rot, Vector3 local) => rot * (local * transform.localScale.x);

        static bool CanGrab(Unit u) => u.Type == null || u.Type.handCanGrab;

        static bool Valid(Unit u, int generation) =>
            u != null && u.Generation == generation && u.IsAlive;

        void CancelReservation()
        {
            if (reservedSlot >= 0 && prisoners != null) prisoners.CancelReservation(reservedSlot);
            reservedSlot = -1;
        }

        void ReleaseTarget()
        {
            if (target != null && target.IsAlive) target.Frozen = false;
            target = null;
        }
    }
}
