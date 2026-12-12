// The snowboarder: a jointed figure on a board. Board points down the run (local -z); the rider stands
// sideways facing +x. Pose comes from edge (carve lean), crouch (tuck), spin (in the air), grab, arms.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const UP = new THREE.Vector3(0, 1, 0);

export const OUTFITS = [
  { id: 'crimson', jacket: 0xb4233a, stripe: 0xf3efe6, pants: 0x232c44, board: 0x1d3f8a, boardTop: 0xe9e4d8, helmet: 0xf4f4f2 },
  { id: 'glacier', jacket: 0x2a7f8f, stripe: 0xe8f6f4, pants: 0x2b2b33, board: 0x2b2b33, boardTop: 0x6fe3d4, helmet: 0x1f2228 },
  { id: 'saffron', jacket: 0xe0a21a, stripe: 0x3a2a1a, pants: 0x3a3f52, board: 0x7a1f2a, boardTop: 0xf2c230, helmet: 0xf4f4f2 },
  { id: 'night', jacket: 0x2f3a6e, stripe: 0xc9d2ff, pants: 0x161a26, board: 0xe9e6de, boardTop: 0x2f6fe0, helmet: 0xc9d2ff },
];

export function makeRider(outfit = OUTFITS[0]) {
  const root = new THREE.Group();     // at the board, follows the ground
  const yaw = new THREE.Group();      // heading + air spin
  const edge = new THREE.Group();     // lean onto an edge
  root.add(yaw); yaw.add(edge);
  const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.62, metalness: 0 }, o));
  const M = { jacket: std(outfit.jacket, { roughness: 0.55 }), stripe: std(outfit.stripe), pants: std(outfit.pants, { roughness: 0.8 }), board: std(outfit.board, { roughness: 0.35 }), top: std(outfit.boardTop, { roughness: 0.45 }), helmet: std(outfit.helmet, { roughness: 0.3 }), goggle: std(0xffc46a, { roughness: 0.08, metalness: 0.9, emissive: 0x402000, emissiveIntensity: 0.3 }), skin: std(0xa8714f), glove: std(0x1a1c22), boot: std(0x26262a) };

  // board: rounded at both ends, a little rocker
  const shape = new THREE.Shape(); const L = 0.78, Wd = 0.15;
  shape.moveTo(-Wd, -L + 0.12); shape.quadraticCurveTo(-Wd, -L, 0, -L); shape.quadraticCurveTo(Wd, -L, Wd, -L + 0.12);
  shape.lineTo(Wd * 0.9, 0); shape.lineTo(Wd, L - 0.12); shape.quadraticCurveTo(Wd, L, 0, L); shape.quadraticCurveTo(-Wd, L, -Wd, L - 0.12); shape.lineTo(-Wd * 0.9, 0); shape.closePath();
  const bg = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 8 });
  bg.rotateX(-Math.PI / 2); // shape y -> -z
  const bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const z = bp.getZ(i); bp.setY(i, bp.getY(i) + Math.pow(Math.max(0, Math.abs(z) - 0.55) / 0.23, 2) * 0.06) }
  bg.computeVertexNormals();
  const board = new THREE.Mesh(bg, [M.top, M.board]); board.position.y = 0.02; edge.add(board);
  const binds = [];
  for (const z of [-0.26, 0.26]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.13), M.boot); b.position.set(0.0, 0.09, z); edge.add(b); binds.push(b) }

  const body = new THREE.Group(); edge.add(body);
  const limbGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1); limbGeo.translate(0, 0.5, 0);
  const ball = new THREE.SphereGeometry(1, 10, 8);
  function limb(mat, r) { const m = new THREE.Mesh(limbGeo, mat); m.userData.r = r; body.add(m); return m }
  function joint(mat, r) { const m = new THREE.Mesh(ball, mat); m.scale.setScalar(r); body.add(m); return m }
  const parts = {
    thighL: limb(M.pants, 0.085), shinL: limb(M.pants, 0.07), thighR: limb(M.pants, 0.085), shinR: limb(M.pants, 0.07),
    kneeL: joint(M.pants, 0.08), kneeR: joint(M.pants, 0.08),
    upL: limb(M.jacket, 0.065), foreL: limb(M.jacket, 0.055), upR: limb(M.jacket, 0.065), foreR: limb(M.jacket, 0.055),
    elbL: joint(M.jacket, 0.06), elbR: joint(M.jacket, 0.06), handL: joint(M.glove, 0.06), handR: joint(M.glove, 0.06),
  };
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 4, 10), M.jacket); torso.scale.set(0.85, 1, 1.1); body.add(torso);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.27, 1, 2, 1), std(0x2b3444, { roughness: 0.7 })); pack.position.set(-0.2, 0.02, 0); torso.add(pack);
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.045, 6, 14), M.jacket); hood.rotation.x = Math.PI / 2; hood.position.y = 0.33; torso.add(hood);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.05, 12), M.stripe); stripe.scale.set(0.86, 1, 1.12); torso.add(stripe); stripe.position.y = 0.05;
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), M.pants); hips.scale.set(0.9, 0.7, 1.15); body.add(hips);
  const head = new THREE.Group(); body.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), M.skin); head.add(face);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), M.helmet); helm.position.y = 0.02; head.add(helm);
  const gog = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.06, 16, 1, true, -1.2, 2.4), M.goggle); gog.position.y = 0.01; gog.rotation.y = Math.PI / 2; head.add(gog);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 4, 20), M.boot); strap.rotation.x = Math.PI / 2; strap.position.y = 0.01; head.add(strap);
  root.traverse(o => { if (o.isMesh) o.castShadow = true });

  const a = new THREE.Vector3(), b = new THREE.Vector3(), tmp = new THREE.Vector3();
  function place(m, p, q) { m.position.copy(p); tmp.subVectors(q, p); const l = tmp.length(); m.quaternion.setFromUnitVectors(UP, tmp.divideScalar(l || 1)); const r = m.userData.r; m.scale.set(r, l, r) }
  // two-bone solve: joint pushed toward `bend`
  function ik(p0, p2, l1, l2, bend, out) {
    tmp.subVectors(p2, p0); const d = clamp(tmp.length(), 0.01, l1 + l2 - 0.001); tmp.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const side = bend.clone().addScaledVector(tmp, -bend.dot(tmp)).normalize();
    return out.copy(p0).addScaledVector(tmp, x).addScaledVector(side, h);
  }
  const P = { hipC: new THREE.Vector3(), knee: new THREE.Vector3(), elb: new THREE.Vector3() };
  const pose = { edge: 0, crouch: 0.25, spin: 0, grab: 0, armsL: 0.6, armsR: 0.6, twist: 0, tumble: 0, wob: 0 };

  function apply(t = 0) {
    const c = clamp(pose.crouch, 0, 1);
    edge.rotation.z = -pose.edge;
    const hipH = 0.92 - 0.34 * c - pose.grab * 0.12, lean = 0.06 + c * 0.1 + Math.max(0, pose.edge) * 0.25 - Math.max(0, -pose.edge) * 0.12;
    P.hipC.set(lean * 0.3, hipH, 0.02);
    hips.position.copy(P.hipC);
    // legs
    for (const [sd, th, sh, kn] of [[-1, parts.thighL, parts.shinL, parts.kneeL], [1, parts.thighR, parts.shinR, parts.kneeR]]) {
      a.set(P.hipC.x, P.hipC.y, P.hipC.z + sd * 0.12); b.set(0, 0.12, sd * 0.26);
      ik(a, b, 0.46, 0.44, new THREE.Vector3(1, 0.1, sd * 0.25), P.knee);
      place(th, a, P.knee); place(sh, P.knee, b); kn.position.copy(P.knee);
    }
    // torso leans with the edge and folds in a tuck
    const tilt = -0.2 - c * 0.55 - pose.grab * 0.4;
    const chest = new THREE.Vector3(P.hipC.x + Math.sin(-tilt) * 0.45 + pose.edge * 0.12, P.hipC.y + Math.cos(tilt) * 0.45, P.hipC.z - 0.03 + pose.twist * 0.1);
    torso.position.lerpVectors(P.hipC, chest, 0.5); torso.quaternion.setFromUnitVectors(UP, tmp.subVectors(chest, P.hipC).normalize()); torso.rotateY(pose.twist * 0.4);
    head.position.copy(chest).add(new THREE.Vector3(0.05, 0.24, 0)); head.rotation.set(0, -0.2 + pose.twist * 0.3, 0);
    // arms: out for balance, or one hand down to the board for a grab
    for (const [sd, up, fo, el, hd, raise] of [[-1, parts.upL, parts.foreL, parts.elbL, parts.handL, pose.armsL], [1, parts.upR, parts.foreR, parts.elbR, parts.handR, pose.armsR]]) {
      a.copy(chest).add(new THREE.Vector3(-0.02, -0.05, sd * 0.2));
      const sw = Math.sin(t * 2.1 + sd) * 0.04 * (1 - pose.grab);
      b.set(a.x + 0.1 + c * 0.15, a.y - 0.55 + raise * 0.62 + sw, a.z + sd * (0.18 + raise * 0.32));
      if (pose.grab > 0 && sd > 0) b.lerp(new THREE.Vector3(0.14, 0.12, 0.33), pose.grab);
      ik(a, b, 0.29, 0.28, new THREE.Vector3(-0.3, -0.6, sd), P.elb);
      place(up, a, P.elb); place(fo, P.elb, b); el.position.copy(P.elb); hd.position.copy(b);
    }
  }
  apply();
  return {
    root, yaw, edge, pose, apply,
    setOutfit(o) { M.jacket.color.set(o.jacket); M.stripe.color.set(o.stripe); M.pants.color.set(o.pants); M.board.color.set(o.board); M.top.color.set(o.boardTop); M.helmet.color.set(o.helmet) },
    // tail and nose of the board in world space (for spray)
    tail(out) { return out.set(0, 0.02, 0.6).applyMatrix4(edge.matrixWorld) },
    nose(out) { return out.set(0, 0.02, -0.6).applyMatrix4(edge.matrixWorld) },
  };
}
