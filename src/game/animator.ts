import * as THREE from 'three';
import type { CharacterAnimState, EmoteId } from './types';

export interface AnimatableRig {
  body: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  head: THREE.Group;
}

export interface AnimContext {
  state: CharacterAnimState;
  phase: number; // locomotion stride phase (radians)
  time: number; // global clock (seconds)
  dt: number;
  weight?: number; // <0.9 nimble/kid, >1.05 heavy/elder
  isElder?: boolean;
  attackProgress?: number; // 0..1 across Anticipation -> Execution -> Contact -> Recovery
  dodgeProgress?: number; // 0..1 forward roll
  emote?: EmoteId | null;
}

/**
 * State-driven physical character animation system covering:
 * - Idle breathing, weight shift, micro head glance
 * - 4-phase walk cycle (Contact -> Down -> Passing -> Up) with hip/shoulder counter-rotation & knee bend
 * - Distinct Jog & Sprint cycles with forward torso lean, high knee lift & flight-phase bob
 * - Crouch/sneak low stance
 * - Jump takeoff, mid-air tuck, soft/hard landing squash
 * - Dodge roll with tucked rotation
 * - Melee attack Anticipation -> Execution -> Contact -> Recovery
 * - Talk gestures, Phone-checking pose, Panic flee
 */
export function applyCharacterAnimation(rig: AnimatableRig, ctx: AnimContext): void {
  const { state, phase, time, dt } = ctx;
  const w = ctx.weight ?? 1.0;
  const blend = Math.min(1, dt * 13);

  let bodyY = 0;
  let bodyRotX = 0;
  let bodyRotZ = 0;
  let torsoRotX = 0;
  let torsoRotY = 0;
  let torsoRotZ = 0;
  let headRotX = 0;
  let headRotY = 0;
  let lLegX = 0;
  let rLegX = 0;
  let lKneeX = 0;
  let rKneeX = 0;
  let lArmX = 0;
  let rArmX = 0;
  let lArmZ = 0;
  let rArmZ = 0;
  let lElbowX = -0.15;
  let rElbowX = -0.15;

  if (state === 'idle') {
    const breath = Math.sin(time * 2.2);
    const shift = Math.sin(time * 0.85);
    bodyY = breath * 0.015;
    torsoRotX = breath * 0.02 + (ctx.isElder ? 0.14 : 0);
    torsoRotZ = shift * 0.025;
    bodyRotZ = -shift * 0.02;
    headRotY = Math.sin(time * 0.65) * 0.16;
    headRotX = Math.sin(time * 0.45) * 0.05;
    lArmZ = 0.08 + breath * 0.02;
    rArmZ = -0.08 - breath * 0.02;
    lElbowX = -0.18;
    rElbowX = -0.22;
    lLegX = shift * 0.03;
    rLegX = -shift * 0.03;
    lKneeX = Math.max(0, shift * 0.05);
    rKneeX = Math.max(0, -shift * 0.05);
  } else if (state === 'phone') {
    const breath = Math.sin(time * 2.0);
    bodyY = breath * 0.012;
    torsoRotX = 0.06;
    headRotX = 0.24 + Math.sin(time * 1.4) * 0.04;
    headRotY = -0.12;
    rArmX = -1.25;
    rArmZ = -0.25;
    rElbowX = -1.1;
    lArmX = -0.15;
    lElbowX = -0.35;
  } else if (state === 'talk') {
    const g = Math.sin(time * 5.2);
    const g2 = Math.cos(time * 3.7);
    bodyY = Math.abs(g) * 0.018;
    torsoRotY = g2 * 0.1;
    headRotX = Math.sin(time * 4.1) * 0.09;
    headRotY = g * 0.14;
    lArmX = -0.55 + g * 0.35;
    lArmZ = 0.22;
    lElbowX = -0.85 - g2 * 0.25;
    rArmX = -0.65 - g * 0.4;
    rArmZ = -0.2;
    rElbowX = -0.9 + g2 * 0.3;
  } else if (state === 'walk') {
    // 4-pose walk cycle (Contact, Down, Passing, Up)
    const stride = ctx.isElder ? 0.34 : 0.5 / Math.max(0.82, w * 0.92);
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    bodyY = -Math.abs(Math.sin(phase)) * 0.032 + Math.abs(Math.cos(phase)) * 0.045;
    torsoRotX = ctx.isElder ? 0.22 : 0.05;
    torsoRotY = -s * 0.12; // Hip/shoulder counter-rotation
    torsoRotZ = c * 0.035;
    headRotY = s * 0.06;

    lLegX = s * stride;
    rLegX = -s * stride;
    // Knee bends sharply during swing passing phase
    lKneeX = Math.max(0, -c * 0.52) + (s < 0 ? 0.08 : 0.02);
    rKneeX = Math.max(0, c * 0.52) + (s > 0 ? 0.08 : 0.02);

    lArmX = -s * stride * 0.85;
    rArmX = s * stride * 0.85;
    lElbowX = -0.28 - Math.max(0, -s * 0.25);
    rElbowX = -0.28 - Math.max(0, s * 0.25);
    lArmZ = 0.08;
    rArmZ = -0.08;
  } else if (state === 'crouch') {
    const s = Math.sin(phase);
    bodyY = -0.26 + Math.abs(s) * 0.025;
    torsoRotX = 0.34;
    lLegX = s * 0.32 - 0.32;
    rLegX = -s * 0.32 - 0.32;
    lKneeX = 0.72 + Math.max(0, -s * 0.2);
    rKneeX = 0.72 + Math.max(0, s * 0.2);
    lArmX = -0.45 - s * 0.18;
    rArmX = -0.45 + s * 0.18;
    lElbowX = -0.75;
    rElbowX = -0.75;
    headRotX = -0.2;
  } else if (state === 'jog' || state === 'sprint' || state === 'panic') {
    const isSprint = state === 'sprint';
    const isPanic = state === 'panic';
    const stride = isSprint ? 0.96 : isPanic ? 0.88 : 0.72;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    // Flight-phase bounce: higher when both feet clear ground
    bodyY = Math.abs(Math.sin(phase)) * (isSprint ? 0.13 : 0.085) - 0.03;
    torsoRotX = isSprint ? 0.26 : isPanic ? 0.12 : 0.16;
    torsoRotY = -s * (isSprint ? 0.22 : 0.15);
    torsoRotZ = c * 0.05;
    headRotX = isSprint ? -0.14 : isPanic ? -0.08 : -0.06;

    lLegX = s * stride;
    rLegX = -s * stride;
    lKneeX = Math.max(0.08, -c * (isSprint ? 1.15 : 0.88) + 0.18);
    rKneeX = Math.max(0.08, c * (isSprint ? 1.15 : 0.88) + 0.18);

    if (isPanic) {
      // Arms raised nervously while fleeing
      lArmX = -1.65 + s * 0.4;
      rArmX = -1.65 - s * 0.4;
      lArmZ = 0.32;
      rArmZ = -0.32;
      lElbowX = -0.95;
      rElbowX = -0.95;
    } else {
      lArmX = -s * (isSprint ? 1.1 : 0.8);
      rArmX = s * (isSprint ? 1.1 : 0.8);
      lElbowX = -1.15 - Math.max(0, -s * 0.25);
      rElbowX = -1.15 - Math.max(0, s * 0.25);
    }
  } else if (state === 'jump_takeoff') {
    bodyY = 0.06;
    torsoRotX = 0.18;
    lLegX = -0.42;
    rLegX = 0.3;
    lKneeX = 0.65;
    rKneeX = 0.35;
    lArmX = -0.85;
    rArmX = -0.85;
    lElbowX = -0.6;
    rElbowX = -0.6;
  } else if (state === 'fall') {
    bodyY = 0.02;
    torsoRotX = -0.08;
    lLegX = -0.25;
    rLegX = 0.18;
    lKneeX = 0.45;
    rKneeX = 0.25;
    lArmX = -0.65;
    rArmX = -0.65;
    lArmZ = 0.38;
    rArmZ = -0.38;
    lElbowX = -0.45;
    rElbowX = -0.45;
  } else if (state === 'land_soft' || state === 'land_hard') {
    const hard = state === 'land_hard';
    bodyY = hard ? -0.32 : -0.14;
    torsoRotX = hard ? 0.42 : 0.18;
    lLegX = hard ? -0.52 : -0.22;
    rLegX = hard ? -0.48 : -0.22;
    lKneeX = hard ? 0.95 : 0.45;
    rKneeX = hard ? 0.95 : 0.45;
    lArmX = hard ? -0.55 : -0.2;
    rArmX = hard ? -0.55 : -0.2;
    lArmZ = 0.28;
    rArmZ = -0.28;
  } else if (state === 'dodge') {
    const p = THREE.MathUtils.clamp(ctx.dodgeProgress ?? 0, 0, 1);
    bodyRotX = p * Math.PI * 2;
    bodyY = Math.sin(p * Math.PI) * 0.22 - 0.15;
    lLegX = -0.9;
    rLegX = -0.9;
    lKneeX = 1.45;
    rKneeX = 1.45;
    lArmX = -1.1;
    rArmX = -1.1;
    lElbowX = -1.2;
    rElbowX = -1.2;
  } else if (state === 'melee_attack') {
    // Anticipation (0-0.25) -> Execution (0.25-0.5) -> Contact (0.5-0.65) -> Recovery (0.65-1)
    const p = THREE.MathUtils.clamp(ctx.attackProgress ?? 0.5, 0, 1);
    if (p < 0.25) {
      const t = p / 0.25;
      torsoRotY = -0.52 * t;
      rArmX = -0.6 * t;
      rArmZ = -0.8 * t;
      rElbowX = -1.1 * t;
      lArmX = -0.5 * t;
    } else if (p < 0.55) {
      const t = (p - 0.25) / 0.3;
      torsoRotY = -0.52 + 1.15 * t;
      torsoRotX = 0.2 * t;
      rArmX = -0.6 - 0.95 * t;
      rArmZ = -0.8 + 1.2 * t;
      rElbowX = -1.1 + 0.85 * t;
      lArmX = 0.25 * t;
    } else {
      const t = (p - 0.55) / 0.45;
      torsoRotY = 0.63 * (1 - t);
      torsoRotX = 0.2 * (1 - t);
      rArmX = -1.55 * (1 - t);
      rArmZ = 0.4 * (1 - t);
      rElbowX = -0.25;
    }
    lLegX = -0.24;
    rLegX = 0.28;
    lKneeX = 0.28;
  } else if (state === 'aim') {
    torsoRotX = 0.08;
    torsoRotY = -0.22;
    rArmX = -1.5;
    rElbowX = -0.1;
    lArmX = -1.35;
    lArmZ = 0.28;
    lElbowX = -0.55;
    headRotY = 0.18;
    lLegX = -0.16;
    rLegX = 0.16;
  } else if (state === 'climb') {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    bodyY = c * 0.04;
    torsoRotX = 0.16;
    torsoRotZ = s * 0.08;
    headRotX = -0.35;
    lArmX = -2.25 + s * 0.55;
    rArmX = -2.25 - s * 0.55;
    lArmZ = 0.18;
    rArmZ = -0.18;
    lElbowX = -0.65 - Math.max(0, -s * 0.4);
    rElbowX = -0.65 - Math.max(0, s * 0.4);
    lLegX = -0.55 - s * 0.48;
    rLegX = -0.55 + s * 0.48;
    lKneeX = 0.85 + Math.max(0, s * 0.35);
    rKneeX = 0.85 + Math.max(0, -s * 0.35);
  } else if (state === 'emote') {
    const e = ctx.emote ?? 'wave';
    const b = Math.sin(time * 7.2);
    const b2 = Math.cos(time * 7.2);
    const slow = Math.sin(time * 3.0);
    if (e === 'bhangra') {
      bodyY = Math.abs(b) * 0.14;
      torsoRotZ = b * 0.14;
      torsoRotY = b2 * 0.18;
      lArmX = -2.35 + b * 0.25;
      rArmX = -2.35 - b * 0.25;
      lArmZ = 0.55;
      rArmZ = -0.55;
      lElbowX = -0.9;
      rElbowX = -0.9;
      lLegX = b * 0.42;
      rLegX = -b * 0.42;
      lKneeX = Math.max(0, -b * 0.75);
      rKneeX = Math.max(0, b * 0.75);
    } else if (e === 'hiphop') {
      bodyY = Math.abs(b) * 0.09 - 0.08;
      torsoRotX = 0.22 + b2 * 0.08;
      torsoRotY = b * 0.26;
      lArmX = -0.9 + b * 0.4;
      rArmX = -0.6 - b * 0.4;
      lElbowX = -1.2;
      rElbowX = -1.0;
      lLegX = -0.25 + b * 0.28;
      rLegX = -0.25 - b * 0.28;
      lKneeX = 0.42;
      rKneeX = 0.42;
    } else if (e === 'club') {
      bodyY = Math.abs(b) * 0.08;
      torsoRotZ = slow * 0.18;
      torsoRotY = Math.sin(time * 3.8) * 0.35;
      rArmX = -2.2 + b * 0.25;
      lArmX = -0.6 - b * 0.2;
      lArmZ = 0.35;
      rArmZ = -0.35;
      lElbowX = -0.8;
      rElbowX = -0.45;
      headRotY = Math.sin(time * 4.5) * 0.24;
    } else if (e === 'namaste') {
      torsoRotX = 0.22;
      headRotX = 0.18;
      lArmX = -1.15;
      rArmX = -1.15;
      lArmZ = -0.32;
      rArmZ = 0.32;
      lElbowX = -1.35;
      rElbowX = -1.35;
    } else if (e === 'salute') {
      torsoRotX = -0.04;
      rArmX = -2.05;
      rArmZ = -0.25;
      rElbowX = -1.45;
      lArmZ = 0.12;
      headRotX = -0.06;
    } else if (e === 'wave') {
      rArmX = -2.2;
      rArmZ = -0.55 + Math.sin(time * 9.5) * 0.28;
      rElbowX = -0.35;
      lArmZ = 0.12;
      headRotY = 0.12;
    } else if (e === 'taunt') {
      torsoRotY = Math.sin(time * 5.0) * 0.25;
      lArmX = -1.1;
      rArmX = -1.1;
      lArmZ = 0.72 + Math.sin(time * 6.5) * 0.2;
      rArmZ = -0.72 - Math.sin(time * 6.5) * 0.2;
      lElbowX = -0.5;
      rElbowX = -0.5;
    } else if (e === 'laugh') {
      bodyY = Math.abs(Math.sin(time * 10)) * 0.04;
      torsoRotX = -0.22 + Math.sin(time * 10) * 0.08;
      headRotX = -0.28;
      lArmX = -0.85;
      rArmX = -0.85;
      lElbowX = -1.25;
      rElbowX = -1.25;
    } else if (e === 'angry') {
      torsoRotX = 0.14;
      torsoRotY = Math.sin(time * 8) * 0.08;
      lArmX = -1.3 + b * 0.22;
      rArmX = -1.3 - b * 0.22;
      lArmZ = 0.35;
      rArmZ = -0.35;
      lElbowX = -1.0;
      rElbowX = -1.0;
    } else if (e === 'sit') {
      bodyY = -0.46;
      torsoRotX = -0.05;
      lLegX = -1.45;
      rLegX = -1.45;
      lKneeX = 1.48;
      rKneeX = 1.48;
      lArmX = -0.55;
      rArmX = -0.55;
      lElbowX = -0.45;
      rElbowX = -0.45;
    } else if (e === 'smoke') {
      rArmX = -1.32 + Math.sin(time * 2.1) * 0.18;
      rArmZ = -0.18;
      rElbowX = -1.15;
      lArmX = -0.4;
      lElbowX = -0.9;
      headRotX = -0.06;
    } else if (e === 'drink') {
      rArmX = -1.65 + Math.sin(time * 2.4) * 0.18;
      rElbowX = -1.25;
      headRotX = -0.22;
      lArmZ = 0.16;
    } else if (e === 'phone') {
      torsoRotX = 0.08;
      headRotX = 0.26;
      rArmX = -1.25;
      rArmZ = -0.22;
      rElbowX = -1.15;
    } else if (e === 'flex') {
      torsoRotX = -0.08;
      lArmX = -1.25;
      rArmX = -1.25;
      lArmZ = 0.95;
      rArmZ = -0.95;
      lElbowX = -1.65;
      rElbowX = -1.65;
      bodyY = Math.sin(time * 3) * 0.02;
    } else if (e === 'point') {
      rArmX = -1.55;
      rElbowX = -0.06;
      lArmZ = 0.16;
      torsoRotY = -0.22;
      headRotY = 0.18;
    } else if (e === 'clap') {
      const c = Math.abs(Math.sin(time * 11));
      lArmX = -1.05;
      rArmX = -1.05;
      lArmZ = -0.35 + c * 0.26;
      rArmZ = 0.35 - c * 0.26;
      lElbowX = -0.95;
      rElbowX = -0.95;
    } else if (e === 'facepalm') {
      torsoRotX = 0.18;
      headRotX = 0.32;
      rArmX = -1.78;
      rArmZ = -0.18;
      rElbowX = -1.42;
      lArmZ = 0.1;
    } else if (e === 'cheer') {
      bodyY = Math.abs(Math.sin(time * 8.5)) * 0.16;
      lArmX = -2.75;
      rArmX = -2.75;
      lArmZ = 0.32;
      rArmZ = -0.32;
      lElbowX = -0.2;
      rElbowX = -0.2;
    } else if (e === 'lean') {
      bodyRotZ = 0.16;
      torsoRotZ = -0.08;
      lLegX = 0.12;
      rLegX = -0.18;
      rKneeX = 0.35;
      lArmX = -0.45;
      rArmX = -0.45;
      lElbowX = -1.1;
      rElbowX = -1.1;
    } else {
      // photo pose
      torsoRotY = 0.28;
      headRotY = -0.22;
      rArmX = -1.4;
      rArmZ = -0.45;
      rElbowX = -1.1;
      lArmX = -0.35;
      lArmZ = 0.42;
      lElbowX = -0.9;
      lLegX = -0.18;
    }
  }

  // Smooth spring-damped joint blending (zero snapping)
  const damp = (cur: number, target: number) => THREE.MathUtils.damp(cur, target, 14, dt || 0.016);
  if (state === 'dodge') {
    rig.body.rotation.x = bodyRotX;
    rig.body.position.y = bodyY;
  } else {
    rig.body.rotation.x = THREE.MathUtils.damp(rig.body.rotation.x, bodyRotX, 16, dt || 0.016);
    rig.body.position.y = damp(rig.body.position.y, bodyY);
  }
  rig.body.rotation.z = damp(rig.body.rotation.z, bodyRotZ);
  rig.torso.rotation.x = damp(rig.torso.rotation.x, torsoRotX);
  rig.torso.rotation.y = damp(rig.torso.rotation.y, torsoRotY);
  rig.torso.rotation.z = damp(rig.torso.rotation.z, torsoRotZ);
  rig.head.rotation.x = damp(rig.head.rotation.x, headRotX);
  rig.head.rotation.y = damp(rig.head.rotation.y, headRotY);

  rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, lLegX, blend);
  rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, rLegX, blend);
  rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, lKneeX, blend);
  rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, rKneeX, blend);

  rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, lArmX, blend);
  rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, rArmX, blend);
  rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, lArmZ, blend);
  rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, rArmZ, blend);
  rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, lElbowX, blend);
  rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, rElbowX, blend);
}
