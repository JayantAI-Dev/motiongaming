// Loose things obey real physics: Jolt Physics (MIT, github.com/jrouwe/JoltPhysics.js) knocks the stumps and bails about.
// The ball itself keeps its own simple flight in match.js, so both devices of an online match always agree.
import * as THREE from 'three';
const STILL = 0, MOVES = 1; let W = null, wait = null;
export const loadPhysics = () => wait = wait || (async () => {
  const J = await (await import('../vendor/jolt-physics.wasm.js')).default(), s = new J.JoltSettings(), pair = new J.ObjectLayerPairFilterTable(2), bp = new J.BroadPhaseLayerInterfaceTable(2, 2), b0 = new J.BroadPhaseLayer(0), b1 = new J.BroadPhaseLayer(1);
  pair.EnableCollision(STILL, MOVES); pair.EnableCollision(MOVES, MOVES); bp.MapObjectToBroadPhaseLayer(STILL, b0); bp.MapObjectToBroadPhaseLayer(MOVES, b1); s.mObjectLayerPairFilter = pair; s.mBroadPhaseLayerInterface = bp; s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pair, 2); s.mMaxBodies = 64; s.mMaxBodyPairs = 256; s.mMaxContactConstraints = 256; s.mMaxWorkerThreads = 0;
  const jolt = new J.JoltInterface(s); J.destroy(s); const sys = jolt.GetPhysicsSystem(), B = sys.GetBodyInterface(), ps = sys.GetPhysicsSettings(); ps.mPenetrationSlop = .002; ps.mSpeculativeContactDistance = .006; sys.SetPhysicsSettings(ps); sys.SetGravity(new J.Vec3(0, -9.8, 0));
  const v = new J.Vec3(), p = new J.RVec3(), q = new J.Quat(), wall = (x, y, z, hx, hy, hz) => { const c = new J.BodyCreationSettings(new J.BoxShape(new J.Vec3(hx, hy, hz), .01), new J.RVec3(x, y, z), new J.Quat(0, 0, 0, 1), J.EMotionType_Static, STILL); c.mFriction = .75; c.mRestitution = .28; B.CreateAndAddBody(c, J.EActivation_DontActivate); J.destroy(c) };
  wall(0, -.5, -10.75, 12, .5, 20); for (const x of [-10, 10]) wall(x, 1, -10.75, .5, 2, 18); for (const z of [-28.5, 7]) wall(0, 1, z, 11, 2, .5);
  const rod = (half, r, m) => { const c = new J.BodyCreationSettings(new J.CylinderShape(half, r, .003), new J.RVec3(0, -9, 0), new J.Quat(0, 0, 0, 1), J.EMotionType_Dynamic, MOVES); c.mFriction = .55; c.mRestitution = .34; c.mAngularDamping = .25; c.mMotionQuality = J.EMotionQuality_LinearCast; c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; c.mMassPropertiesOverride.mMass = m; const id = B.CreateBody(c).GetID(); B.AddBody(id, J.EActivation_DontActivate); B.SetMotionType(id, J.EMotionType_Static, J.EActivation_DontActivate); J.destroy(c); return id };
  return W = { J, B, jolt, v, p, q, sets: [0, 1].map(() => [0, 1, 2, 3, 4].map(i => i < 3 ? rod(.35, .018, .36) : rod(.052, .0105, .05))) };
})().catch(() => null);
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4(), I = new THREE.Matrix4();
// gives a set of stumps (props.js) real bodies. n = 0 for the batter's end, 1 for the bowler's
export function loosen(st, n) {
  if (!W || !st) return; const { J, B, jolt, v, p, q } = W, ids = W.sets[n], ON = J.EActivation_Activate, OFF = J.EActivation_DontActivate; let awake = 0, acc = 0;
  const stand = () => { st.updateMatrixWorld(true); st.parts.forEach((o, i) => { M.multiplyMatrices(st.matrixWorld, I.compose(o.userData.p, Q.setFromEuler(o.userData.r), S)).decompose(P, Q, new THREE.Vector3()); B.SetMotionType(ids[i], J.EMotionType_Static, OFF); p.Set(P.x, P.y, P.z); q.Set(Q.x, Q.y, Q.z, Q.w); B.SetPositionAndRotation(ids[i], p, q, OFF) }); awake = 0; acc = 0 };
  st.phys = {
    reset: stand,
    // the ball arrives at height y, dx from the middle, with strength k; what it does not touch is knocked over by its neighbours or left standing
    hit(dx, k, y = .52) {
      stand(); const back = st.rotation.y ? -1 : 1; ids.forEach(id => B.SetMotionType(id, J.EMotionType_Dynamic, ON)); st.parts.forEach((o, i) => { if (i > 2) { v.Set((Math.random() - .5) * 1.6, 2.2 + Math.random() * 1.4 * k, back * (.8 + Math.random() * 1.6) * k); B.SetLinearVelocity(ids[i], v); v.Set(Math.random() * 14 - 7, Math.random() * 20 - 10, Math.random() * 14 - 7); B.SetAngularVelocity(ids[i], v); return }
        const d = o.userData.p.x - dx, near = Math.exp(-((d / .085) ** 2)), f = .36 * (1.1 + 6.2 * near) * k; v.Set(back * Math.sign(d || .01) * f * .22 + (Math.random() - .5) * .12, f * .10, back * f); o.getWorldPosition(P); p.Set(P.x, y, P.z); B.AddImpulse(ids[i], v, p) }); awake = 2.4;
    },
    update(dt) {
      if (awake <= 0) return; awake -= dt; acc = Math.min(acc + dt, .1); while (acc >= 1 / 120) { acc -= 1 / 120; jolt.Step(1 / 120, 1) } I.copy(st.matrixWorld).invert();
      st.parts.forEach((o, i) => { const a = B.GetPosition(ids[i]); P.set(a.GetX(), a.GetY(), a.GetZ()); const b = B.GetRotation(ids[i]); Q.set(b.GetX(), b.GetY(), b.GetZ(), b.GetW()); M.compose(P, Q, S).premultiply(I).decompose(o.position, o.quaternion, P) });
    },
  }; stand();
}
