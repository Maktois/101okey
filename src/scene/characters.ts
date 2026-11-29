import * as THREE from 'three';

export type OpponentActionAnim = 'none' | 'draw' | 'discard' | 'open';

export interface OpponentCharacterHandle {
  group: THREE.Group;
  head: THREE.Group;
  mouth: THREE.Mesh;
  torso: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  newspaper: THREE.Mesh;
  openNewspaper: THREE.Group;
  teaSipTimer: number;
  teaSipPhase: number;
  actionType: OpponentActionAnim;
  actionPhase: number;
  caughtSlamTimer: number;
  talkTimer: number;
  talkElapsed: number;
  idleSeed: number;
}

export interface PlayerBodyHandle {
  group: THREE.Group;
  chest: THREE.Mesh;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHand: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftHand: THREE.Group;
  handTespihAnchor: THREE.Group;
  handMoneyMesh: THREE.Mesh;
  handKeyGroup: THREE.Group;
  kickLegGroup: THREE.Group;
  kickKneeGroup: THREE.Group;
}

export interface NeighborhoodKidHandle {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  mouth: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  kidMoneyMesh: THREE.Mesh;
}

export interface PeddlerHandle {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  mouth: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  trayGroup: THREE.Group;
  traySweetsGroup: THREE.Group;
}

export interface DriverHandle {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  mouth: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  rightHand: THREE.Group;
  caughtKeyGroup: THREE.Group;
}

export interface ZabitaHandle {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  mouth: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

function makeSkinMat(tone = 0xdcb392) {
  return new THREE.MeshStandardMaterial({ color: tone, roughness: 0.58, metalness: 0.02 });
}

function makeClothMat(color: number, roughness = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04 });
}

/**
 * Builds an expressive, articulated seated Turkish kahvehane patron
 * with shoulder/elbow joints for drawing, discarding, opening melds, and sipping tea.
 */
export function createSeatedOpponent(personaId: string): OpponentCharacterHandle {
  const group = new THREE.Group();
  const skinMat = makeSkinMat(personaId === 'semra' ? 0xe5bfa0 : 0xd6aa88);

  const shirtHex =
    personaId === 'necati' ? 0x3b495e : personaId === 'semra' ? 0x265955 : 0x9a4a1a;
  const vestHex =
    personaId === 'necati' ? 0x242a33 : personaId === 'semra' ? 0x4b2e39 : 0x2b211a;

  const shirtMat = makeClothMat(shirtHex, 0.82);
  const vestMat = makeClothMat(vestHex, 0.88);

  // Seated lap / waist
  const waist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.72, 0.55, 16),
    makeClothMat(0x1f2937, 0.9)
  );
  waist.position.set(0, -1.02, 0);
  group.add(waist);

  // Articulated upper torso group (pivots from waist for leaning forward/breathing)
  const torso = new THREE.Group();
  torso.position.set(0, -0.75, 0.02);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.56, 1.32, 16), vestMat);
  chest.position.set(0, 0.62, 0.04);
  chest.rotation.x = 0.08;
  chest.castShadow = true;
  torso.add(chest);

  const shouldersBar = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.24, 0.42), vestMat);
  shouldersBar.position.set(0, 1.15, 0.06);
  torso.add(shouldersBar);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.22, 12), shirtMat);
  collar.position.set(0, 1.28, 0.1);
  torso.add(collar);

  // Neck + Head group
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0.14);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 12), skinMat);
  neck.position.set(0, -0.26, -0.02);
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 16), skinMat);
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.castShadow = true;
  head.add(cranium);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.1), skinMat);
  nose.position.set(0, -0.02, 0.34);
  head.add(nose);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.3 });
  [-0.11, 0.11].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(ex, 0.05, 0.31);
    head.add(eye);
  });

  // Articulated mouth that opens & closes while speaking
  const mouthMat = new THREE.MeshStandardMaterial({
    color: 0x3b1313,
    roughness: 0.75,
  });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.065, 0.05), mouthMat);
  mouth.scale.set(1, 0.35, 1);

  if (personaId === 'necati') {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.37, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      makeClothMat(0xbdbdbd, 0.9)
    );
    hair.position.y = 0.04;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.16, 16), makeClothMat(0x3f3f46, 0.9));
    cap.position.set(0, 0.26, 0.02);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.26), makeClothMat(0x27272a, 0.85));
    brim.position.set(0, 0.18, 0.34);
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.06), makeClothMat(0xa8a29e, 0.9));
    mustache.position.set(0, -0.1, 0.34);
    mouth.position.set(0, -0.165, 0.33);
    head.add(hair, cap, brim, mustache, mouth);
  } else if (personaId === 'semra') {
    const scarf = new THREE.Mesh(
      new THREE.SphereGeometry(0.39, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
      makeClothMat(0x0f766e, 0.86)
    );
    scarf.position.set(0, 0.03, -0.04);
    scarf.rotation.x = -0.25;
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.7, roughness: 0.25 });
    [-0.11, 0.11].forEach((gx) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.01, 8, 16), frameMat);
      rim.position.set(gx, 0.05, 0.34);
      head.add(rim);
    });
    mouth.position.set(0, -0.145, 0.325);
    head.add(scarf, mouth);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.37, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      makeClothMat(0x1c1917, 0.85)
    );
    hair.position.set(0, 0.06, -0.02);
    const beard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.19, 0.2, 14),
      makeClothMat(0x292524, 0.9)
    );
    beard.position.set(0, -0.23, 0.13);
    mouth.position.set(0, -0.135, 0.335);
    head.add(hair, beard, mouth);
  }

  torso.add(head);

  // Articulated Right & Left Arms attached to torso
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.66, 1.12, 0.08);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.115, 0.72, 12), shirtMat);
    upper.position.set(0, -0.34, 0.08);
    upper.rotation.x = -0.3;
    upper.castShadow = true;
    shoulder.add(upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.62, 0.22);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.68, 12), shirtMat);
    lower.rotation.x = Math.PI / 2 - 0.16;
    lower.position.set(0, 0.06, 0.34);
    lower.castShadow = true;
    forearm.add(lower);

    const hand = new THREE.Group();
    hand.position.set(0, 0.11, 0.68);
    const handPalm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.22), skinMat);
    hand.add(handPalm);
    forearm.add(hand);

    shoulder.add(forearm);
    torso.add(shoulder);
    return { shoulder, forearm, hand };
  };

  const right = buildArm(-1);
  const left = buildArm(1);

  // Rolled-up newspaper ("gazete") held in right hand when catching player peeking
  const newspaper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.068, 0.78, 12),
    makeClothMat(0xe7e5e4, 0.88)
  );
  newspaper.rotation.x = Math.PI / 2;
  newspaper.position.set(0, 0.02, 0.32);
  newspaper.castShadow = true;
  newspaper.visible = false;
  right.hand.add(newspaper);

  // Open wide Turkish newspaper held in front when hiding game from Zabıta
  const openNewspaper = new THREE.Group();
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.9 });
  const inkMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.9 });
  const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.02), paperMat);
  pageL.position.set(-0.22, 0, 0);
  pageL.rotation.y = 0.28;
  const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.02), paperMat);
  pageR.position.set(0.22, 0, 0);
  pageR.rotation.y = -0.28;
  const headline = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.026), inkMat);
  headline.position.set(-0.22, 0.17, 0);
  headline.rotation.y = 0.28;
  openNewspaper.add(pageL, pageR, headline);
  openNewspaper.position.set(0, 1.05, 0.68);
  openNewspaper.rotation.x = -0.18;
  openNewspaper.visible = false;
  torso.add(openNewspaper);

  group.add(torso);

  return {
    group,
    head,
    mouth,
    torso,
    rightArm: right.shoulder,
    rightForearm: right.forearm,
    rightHand: right.hand,
    leftArm: left.shoulder,
    leftForearm: left.forearm,
    newspaper,
    openNewspaper,
    teaSipTimer: 4 + Math.random() * 5,
    teaSipPhase: 0,
    actionType: 'none',
    actionPhase: 0,
    caughtSlamTimer: 0,
    talkTimer: 0,
    talkElapsed: 0,
    idleSeed: Math.random() * 10,
  };
}

/**
 * First-person Player Body & Articulated Left/Right Arms + Hands
 * anchored directly below the fixed head-level camera at (0, 2.95, 5.30).
 */
export function createPlayerBodyAndHands(fiftyLiraTex?: THREE.CanvasTexture): PlayerBodyHandle {
  const group = new THREE.Group();
  const skinMat = makeSkinMat(0xdab08c);
  const sleeveMat = makeClothMat(0x2d3748, 0.84);
  const trouserMat = makeClothMat(0x1f2937, 0.88);
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42, metalness: 0.08 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9 });

  // Torso directly under head camera (z ~ 6.6)
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.88, 1.4, 18),
    trouserMat
  );
  chest.position.set(0, -0.8, 6.65);
  group.add(chest);

  const buildPlayerArm = (side: -1 | 1) => {
    // Shoulder sits below & out of direct view until reaching onto the table
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 1.02, 0.42, 6.35);

    // Upper arm cylinder points along local -Z from 0 to -1.25
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.098, 1.25, 12), sleeveMat);
    upperArm.rotation.x = Math.PI / 2;
    upperArm.position.set(0, 0, -0.625);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    // Elbow at end of upper arm
    const elbow = new THREE.Group();
    elbow.position.set(0, 0, -1.25);

    // Forearm points along local -Z from 0 to -1.25
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 1.25, 12), sleeveMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(0, 0, -0.625);
    forearm.castShadow = true;
    elbow.add(forearm);

    // Hand at end of forearm
    const hand = new THREE.Group();
    hand.position.set(0, 0, -1.26);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.2), skinMat);
    palm.castShadow = true;
    hand.add(palm);

    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.16, 8), skinMat);
      finger.rotation.x = Math.PI / 2 + 0.35;
      finger.position.set(-0.06 + f * 0.04, -0.015, -0.13);
      hand.add(finger);
    }
    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.018, 0.13, 8), skinMat);
    thumb.rotation.z = side * 0.55;
    thumb.rotation.x = Math.PI / 2;
    thumb.position.set(-side * 0.1, -0.01, -0.04);
    hand.add(thumb);

    elbow.add(hand);
    shoulder.add(elbow);
    group.add(shoulder);

    return { shoulder, elbow, hand };
  };

  const right = buildPlayerArm(1);
  const left = buildPlayerArm(-1);

  const handTespihAnchor = new THREE.Group();
  handTespihAnchor.position.set(0.02, -0.08, -0.14);
  left.hand.add(handTespihAnchor);

  // 50 TL Banknote held in player's left hand when pulled from pocket
  const moneyMat = new THREE.MeshStandardMaterial({
    map: fiftyLiraTex || null,
    color: fiftyLiraTex ? 0xffffff : 0xe0893d,
    roughness: 0.72,
    metalness: 0.02,
  });
  const handMoneyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.012, 0.19), moneyMat);
  handMoneyMesh.position.set(0, 0.04, -0.16);
  handMoneyMesh.rotation.y = 0.25;
  handMoneyMesh.visible = false;
  left.hand.add(handMoneyMesh);

  // Car Key Fob + Blade held in player's left hand when throwing keys to the truck driver
  const handKeyGroup = createCarKeyMesh();
  handKeyGroup.position.set(0, 0.04, -0.16);
  handKeyGroup.visible = false;
  left.hand.add(handKeyGroup);

  // Player Kicking Leg Rig (hidden until standing up to kick the kid)
  const kickLegGroup = new THREE.Group();
  kickLegGroup.position.set(0.25, 0.15, 6.45);
  kickLegGroup.visible = false;

  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 1.35, 14), trouserMat);
  thigh.position.set(0, -0.68, 0);
  thigh.castShadow = true;
  kickLegGroup.add(thigh);

  const kickKneeGroup = new THREE.Group();
  kickKneeGroup.position.set(0, -1.35, 0);

  const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.13, 1.32, 14), trouserMat);
  shin.position.set(0, -0.66, 0);
  shin.castShadow = true;
  kickKneeGroup.add(shin);

  const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.19, 0.56), shoeMat);
  shoeUpper.position.set(0, -1.35, -0.14);
  shoeUpper.castShadow = true;
  const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.055, 0.59), soleMat);
  shoeSole.position.set(0, -1.46, -0.14);
  kickKneeGroup.add(shoeUpper, shoeSole);

  kickLegGroup.add(kickKneeGroup);
  group.add(kickLegGroup);

  return {
    group,
    chest,
    rightShoulder: right.shoulder,
    rightElbow: right.elbow,
    rightHand: right.hand,
    leftShoulder: left.shoulder,
    leftElbow: left.elbow,
    leftHand: left.hand,
    handTespihAnchor,
    handMoneyMesh,
    handKeyGroup,
    kickLegGroup,
    kickKneeGroup,
  };
}

/**
 * Composite 3D Neighborhood Kid ("Mahalle Çocuğu") grounded at bottom-center (y = 0 at floor level).
 * Walks in through the kahvehane doorway, pokes player on the left, asks for 50 TL for chips,
 * or gets kicked soaring out of the venue.
 */
export function createNeighborhoodKid(fiftyLiraTex?: THREE.CanvasTexture): NeighborhoodKidHandle {
  const group = new THREE.Group();
  const skinMat = makeSkinMat(0xe7bfa0);
  const shirtMat = makeClothMat(0xf59e0b, 0.84);
  const stripeMat = makeClothMat(0x9a3412, 0.88);
  const shortsMat = makeClothMat(0x1d4ed8, 0.86);
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.05 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
  const capMat = makeClothMat(0xb91c1c, 0.78);
  const hairMat = makeClothMat(0x1c1917, 0.9);

  // Legs pivoted at hip height (y = 1.62 above floor)
  const buildKidLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.2, 1.62, 0);

    const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.135, 0.68, 12), shortsMat);
    shortLeg.position.y = -0.34;
    shortLeg.castShadow = true;

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.82, 12), skinMat);
    calf.position.y = -1.04;
    calf.castShadow = true;

    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.4), shoeMat);
    sneaker.position.set(0, -1.48, 0.07);
    sneaker.castShadow = true;

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.42), soleMat);
    sole.position.set(0, -1.58, 0.07);

    leg.add(shortLeg, calf, sneaker, sole);
    group.add(leg);
    return leg;
  };

  const leftLeg = buildKidLeg(-1);
  const rightLeg = buildKidLeg(1);

  // Torso group pivoted at waist (y = 1.62)
  const torso = new THREE.Group();
  torso.position.set(0, 1.62, 0);

  const hipShorts = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.34, 14), shortsMat);
  hipShorts.position.y = 0.06;

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.33, 0.98, 14), shirtMat);
  chest.position.y = 0.68;
  chest.castShadow = true;

  const chestStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.365, 0.355, 0.22, 14), stripeMat);
  chestStripe.position.y = 0.68;

  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.2, 0.34), shirtMat);
  shoulders.position.set(0, 1.08, 0);

  torso.add(hipShorts, chest, chestStripe, shoulders);

  // Head with backwards baseball cap & animated mouth
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0.04);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.2, 10), skinMat);
  neck.position.y = -0.24;

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), skinMat);
  cranium.scale.set(0.95, 1.04, 0.98);
  cranium.castShadow = true;

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.25 });
  [-0.1, 0.1].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    eye.position.set(ex, 0.04, 0.28);
    head.add(eye);
  });

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
  nose.position.set(0, -0.02, 0.31);

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.06, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.7 })
  );
  mouth.scale.set(1, 0.32, 1);
  mouth.position.set(0, -0.14, 0.29);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.33, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.position.set(0, 0.04, -0.01);

  const capCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    capMat
  );
  capCrown.position.set(0, 0.07, -0.02);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.26), capMat);
  capBrim.position.set(0, 0.08, -0.32); // Backwards street cap!
  capBrim.rotation.x = 0.14;

  head.add(neck, cranium, nose, mouth, hair, capCrown, capBrim);
  torso.add(head);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(0.46, 1.06, 0);
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.84, 10), shirtMat);
  lUpper.position.y = -0.38;
  lUpper.castShadow = true;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skinMat);
  lHand.position.y = -0.84;
  leftArm.add(lUpper, lHand);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(-0.46, 1.06, 0);
  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.48, 10), shirtMat);
  rUpper.position.y = -0.24;
  rUpper.castShadow = true;
  rightArm.add(rUpper);

  const rightForearm = new THREE.Group();
  rightForearm.position.set(0, -0.46, 0);
  const rLower = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.062, 0.46, 10), skinMat);
  rLower.position.y = -0.22;
  rLower.castShadow = true;
  rightForearm.add(rLower);

  const rightHand = new THREE.Group();
  rightHand.position.set(0, -0.46, 0);
  const rPalm = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), skinMat);
  rightHand.add(rPalm);

  const kidMoneyMat = new THREE.MeshStandardMaterial({
    map: fiftyLiraTex || null,
    color: fiftyLiraTex ? 0xffffff : 0xe0893d,
    roughness: 0.72,
  });
  const kidMoneyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.17), kidMoneyMat);
  kidMoneyMesh.position.set(0, -0.02, 0.12);
  kidMoneyMesh.visible = false;
  rightHand.add(kidMoneyMesh);

  rightForearm.add(rightHand);
  rightArm.add(rightForearm);
  torso.add(rightArm);

  group.add(torso);

  return {
    group,
    torso,
    head,
    mouth,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    rightForearm,
    rightHand,
    kidMoneyMesh,
  };
}

/**
 * Low-poly Street Peddler ("Seyyar Satıcı") grounded at bottom-center (y = 0 at floor level),
 * carrying a wooden neck-strapped tray stocked with sesame simits, halka tatlısı, and sock packs.
 */
export function createStreetPeddler(): PeddlerHandle {
  const group = new THREE.Group();
  const skinMat = makeSkinMat(0xd4a37f);
  const shirtMat = makeClothMat(0xe7e5e4, 0.82);
  const vestMat = makeClothMat(0x7c2d12, 0.86);
  const pantsMat = makeClothMat(0x27272a, 0.88);
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.55 });
  const capMat = makeClothMat(0x3f3f46, 0.88);
  const hairMat = makeClothMat(0x292524, 0.9);
  const strapMat = makeClothMat(0xd6d3d1, 0.85);

  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.28, 2.55, 0);

    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.145, 2.38, 10), pantsMat);
    cyl.position.y = -1.19;
    cyl.castShadow = true;

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.52), shoeMat);
    shoe.position.set(0, -2.45, 0.1);
    shoe.castShadow = true;

    leg.add(cyl, shoe);
    group.add(leg);
    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const torso = new THREE.Group();
  torso.position.set(0, 2.55, 0);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.5, 1.54, 12), vestMat);
  chest.position.y = 0.77;
  chest.castShadow = true;

  const shirtCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.22, 10), shirtMat);
  shirtCollar.position.y = 1.56;

  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.24, 0.42), vestMat);
  shoulders.position.set(0, 1.42, 0);

  torso.add(chest, shirtCollar, shoulders);

  // Head with mustache & flat kasket cap
  const head = new THREE.Group();
  head.position.set(0, 1.92, 0.05);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 10), skinMat);
  neck.position.y = -0.26;
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), skinMat);
  cranium.scale.set(0.94, 1.05, 0.98);
  cranium.castShadow = true;

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3 });
  [-0.11, 0.11].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(ex, 0.04, 0.31);
    head.add(eye);
  });

  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.06), hairMat);
  mustache.position.set(0, -0.09, 0.33);

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.055, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.7 })
  );
  mouth.scale.set(1, 0.3, 1);
  mouth.position.set(0, -0.16, 0.32);

  const kasket = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.39, 0.15, 12), capMat);
  kasket.position.set(0, 0.24, 0.02);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.24), capMat);
  brim.position.set(0, 0.17, 0.31);

  head.add(neck, cranium, mustache, mouth, kasket, brim);
  torso.add(head);

  // Arms angled forward holding the tray sides
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.65, 1.32, 0.04);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.85, 8), shirtMat);
    upper.position.set(0, -0.35, 0.22);
    upper.rotation.x = -0.62;
    upper.castShadow = true;

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.18), skinMat);
    hand.position.set(0, -0.68, 0.52);

    arm.add(upper, hand);
    torso.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Wooden Peddler Tray ("Seyyar Tepsi") suspended in front of torso
  const trayGroup = new THREE.Group();
  trayGroup.position.set(0, 0.56, 0.72);

  const trayWoodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.28 });

  const trayBase = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.74), trayWoodMat);
  trayBase.castShadow = true;
  const trayPaper = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.015, 0.64), paperMat);
  trayPaper.position.y = 0.034;
  const rimFront = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.04), brassMat);
  rimFront.position.set(0, 0.05, 0.36);
  const rimBack = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.04), brassMat);
  rimBack.position.set(0, 0.05, -0.36);

  // Neck straps from tray back corners toward shoulders
  [-0.52, 0.52].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 6), strapMat);
    strap.position.set(sx, 0.45, -0.32);
    strap.rotation.x = -0.52;
    trayGroup.add(strap);
  });

  // Sesame Simit stack (Left side of tray)
  const simitMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
  for (let i = 0; i < 3; i++) {
    const simit = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.042, 7, 14), simitMat);
    simit.rotation.x = Math.PI / 2;
    simit.position.set(-0.36, 0.07 + i * 0.068, 0.06);
    simit.castShadow = true;
    trayGroup.add(simit);
  }

  // Halka Tatlısı golden stack (Center of tray — hidden/served when treating table)
  const traySweetsGroup = new THREE.Group();
  const sweetMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.15,
    roughness: 0.24,
  });
  for (let i = 0; i < 4; i++) {
    const halka = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.034, 7, 14), sweetMat);
    halka.rotation.x = Math.PI / 2;
    halka.position.set((i % 2 === 0 ? -0.04 : 0.04), 0.065 + Math.floor(i / 2) * 0.06, -0.05 + (i % 2) * 0.12);
    halka.castShadow = true;
    traySweetsGroup.add(halka);
  }
  trayGroup.add(traySweetsGroup);

  // 3 Folded Sock Bundles ("3 çift çorap 50 lira!") on Right side of tray
  const sockColors = [0x1e3a8a, 0x4b5563, 0xfafaf9];
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
  sockColors.forEach((col, idx) => {
    const sock = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.075, 0.14),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })
    );
    sock.position.set(0.36, 0.072 + idx * 0.072, 0.04);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.082, 0.146), bandMat);
    band.position.copy(sock.position);
    trayGroup.add(sock, band);
  });

  // Small white paper bag ("poşet") tucked on tray corner
  const bag = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.22, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 })
  );
  bag.position.set(0.38, 0.14, -0.18);
  bag.rotation.y = 0.25;

  trayGroup.add(trayBase, trayPaper, rimFront, rimBack, bag);
  torso.add(trayGroup);
  group.add(torso);

  return {
    group,
    torso,
    head,
    mouth,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    trayGroup,
    traySweetsGroup,
  };
}

/**
 * Small 3D black car key fob + metallic key blade + key ring
 */
export function createCarKeyMesh(): THREE.Group {
  const g = new THREE.Group();
  const fobMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.2 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 });
  const fob = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.18), fobMat);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.018, 0.19), silverMat);
  blade.position.set(0, 0, 0.17);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 12), silverMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0, -0.11);
  g.add(fob, blade, ring);
  return g;
}

/**
 * Low-poly Truck/Car Driver ("Şoför") rushing in from the doorway about a double-parked 34 plate car
 */
export function createTruckDriver(): DriverHandle {
  const group = new THREE.Group();
  const skinMat = makeSkinMat(0xd5a480);
  const jacketMat = makeClothMat(0x1e3a5f, 0.82);
  const shirtMat = makeClothMat(0x94a3b8, 0.86);
  const pantsMat = makeClothMat(0x1e293b, 0.9);
  const shoeMat = makeClothMat(0x18181b, 0.58);
  const capMat = makeClothMat(0x991b1b, 0.82);
  const hairMat = makeClothMat(0x27272a, 0.9);

  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.23, 2.7, 0);
    const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.14, 2.48, 8), pantsMat);
    pant.position.y = -1.24;
    pant.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.19, 0.44), shoeMat);
    boot.position.set(0, -2.58, 0.09);
    leg.add(pant, boot);
    group.add(leg);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const torso = new THREE.Group();
  torso.position.set(0, 2.7, 0);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.53, 1.56, 10), jacketMat);
  chest.position.y = 0.78;
  chest.castShadow = true;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.46), shirtMat);
  collar.position.set(0, 1.52, 0.06);
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.24, 0.44), jacketMat);
  shoulders.position.set(0, 1.44, 0);
  torso.add(chest, collar, shoulders);

  const head = new THREE.Group();
  head.position.set(0, 1.98, 0.04);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 8), skinMat);
  neck.position.y = -0.26;
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), skinMat);
  cranium.scale.set(0.95, 1.06, 0.98);
  cranium.castShadow = true;
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.35 });
  [-0.11, 0.11].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(ex, 0.04, 0.31);
    head.add(eye);
  });
  const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.18, 10), hairMat);
  beard.position.set(0, -0.22, 0.12);
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.06, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.7 })
  );
  mouth.scale.set(1, 0.35, 1);
  mouth.position.set(0, -0.14, 0.32);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54), capMat);
  cap.position.y = 0.05;
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.24), capMat);
  brim.position.set(0, 0.14, 0.32);

  head.add(neck, cranium, beard, mouth, cap, brim);
  torso.add(head);

  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.7, 1.38, 0);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 1.25, 8), jacketMat);
    cyl.position.y = -0.62;
    cyl.castShadow = true;
    const hand = new THREE.Group();
    hand.position.set(0, -1.28, 0);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.18), skinMat);
    hand.add(palm);
    arm.add(cyl, hand);
    torso.add(arm);
    return { arm, hand };
  };
  const left = buildArm(-1);
  const right = buildArm(1);

  const caughtKeyGroup = createCarKeyMesh();
  caughtKeyGroup.position.set(0, -0.05, 0.1);
  caughtKeyGroup.visible = false;
  right.hand.add(caughtKeyGroup);

  group.add(torso);

  return {
    group,
    torso,
    head,
    mouth,
    leftLeg,
    rightLeg,
    leftArm: left.arm,
    rightArm: right.arm,
    rightHand: right.hand,
    caughtKeyGroup,
  };
}

/**
 * Low-poly Municipal Zabıta Inspector ("Zabıta Memuru")
 */
export function createZabitaInspector(): ZabitaHandle {
  const group = new THREE.Group();
  const skinMat = makeSkinMat(0xdcb392);
  const uniformMat = makeClothMat(0x1d3557, 0.78);
  const pantsMat = makeClothMat(0x0f172a, 0.85);
  const shoeMat = makeClothMat(0x09090b, 0.45);
  const badgeMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.25 });
  const hairMat = makeClothMat(0x27272a, 0.9);

  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.22, 2.75, 0);
    const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.14, 2.52, 8), pantsMat);
    pant.position.y = -1.26;
    pant.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.44), shoeMat);
    shoe.position.set(0, -2.62, 0.1);
    leg.add(pant, shoe);
    group.add(leg);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const torso = new THREE.Group();
  torso.position.set(0, 2.75, 0);
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 1.62, 10), uniformMat);
  coat.position.y = 0.81;
  coat.castShadow = true;
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.24, 0.42), uniformMat);
  shoulders.position.set(0, 1.48, 0);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.04), badgeMat);
  badge.position.set(-0.24, 1.15, 0.52);
  torso.add(coat, shoulders, badge);

  const head = new THREE.Group();
  head.position.set(0, 2.02, 0.04);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 8), skinMat);
  neck.position.y = -0.26;
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), skinMat);
  cranium.scale.set(0.95, 1.06, 0.98);
  cranium.castShadow = true;
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.3 });
  [-0.11, 0.11].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(ex, 0.04, 0.31);
    head.add(eye);
  });
  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.05), hairMat);
  mustache.position.set(0, -0.09, 0.33);
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.05, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.7 })
  );
  mouth.scale.set(1, 0.35, 1);
  mouth.position.set(0, -0.15, 0.32);

  // Peaked municipal cap with gold crest
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.18, 12), uniformMat);
  capCrown.position.set(0, 0.28, 0);
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.08, 12), badgeMat);
  capBand.position.set(0, 0.18, 0);
  const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.24), shoeMat);
  capVisor.position.set(0, 0.14, 0.32);

  head.add(neck, cranium, mustache, mouth, capCrown, capBand, capVisor);
  torso.add(head);

  const buildArm = (side: -1 | 1, withClipboard: boolean) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.7, 1.44, 0);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.1, 1.28, 8), uniformMat);
    cyl.position.y = -0.64;
    cyl.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.18), skinMat);
    hand.position.y = -1.3;
    arm.add(cyl, hand);
    if (withClipboard) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.04), makeClothMat(0x78350f, 0.7));
      board.position.set(0, -1.32, 0.14);
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.045), makeClothMat(0xf8fafc, 0.9));
      sheet.position.set(0, -1.32, 0.148);
      arm.add(board, sheet);
    }
    torso.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1, true);
  const rightArm = buildArm(1, false);

  group.add(torso);

  return {
    group,
    torso,
    head,
    mouth,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
  };
}

const _dir = new THREE.Vector3();
const _dirNorm = new THREE.Vector3();
const _elbowWorld = new THREE.Vector3();
const _shoulderBase = new THREE.Vector3();
const _flipTmp = new THREE.Vector3();
const _elbowWorldPos = new THREE.Vector3();

/**
 * Two-bone analytic arm solver: aims shoulder -> elbow -> hand directly at `handTargetWorld`
 * so the player's 3D hand visibly holds and follows any dragged tile, samovar, or tea glass!
 */
export function solvePlayerArmToTarget(
  shoulder: THREE.Group,
  elbow: THREE.Group,
  hand: THREE.Group,
  shoulderOrigin: THREE.Vector3,
  handTargetWorld: THREE.Vector3
) {
  const upperLen = 1.25;
  const foreLen = 1.26;

  _dir.copy(handTargetWorld).sub(shoulderOrigin);
  const dist = _dir.length();
  const maxReach = upperLen + foreLen - 0.05;

  if (dist > maxReach && dist > 0.001) {
    const leanAmount = dist - maxReach;
    _dirNorm.copy(_dir).divideScalar(dist);
    _shoulderBase.copy(shoulderOrigin).addScaledVector(_dirNorm, leanAmount);
    shoulder.position.copy(_shoulderBase);
  } else {
    shoulder.position.copy(shoulderOrigin);
  }

  _dir.copy(handTargetWorld).sub(shoulder.position);
  const d = Math.max(0.25, Math.min(maxReach, _dir.length()));
  _dir.normalize();

  const bendHeight = Math.sqrt(Math.max(0.02, upperLen * upperLen - (d * 0.5) * (d * 0.5)));
  _elbowWorld
    .copy(shoulder.position)
    .addScaledVector(_dir, d * 0.5);
  _elbowWorld.x += 0.08;
  _elbowWorld.y -= bendHeight * 0.55;
  _elbowWorld.z += 0.12;

  _flipTmp.copy(shoulder.position).multiplyScalar(2).sub(_elbowWorld);
  shoulder.lookAt(_flipTmp);
  shoulder.updateMatrixWorld(true);

  elbow.getWorldPosition(_elbowWorldPos);
  _flipTmp.copy(_elbowWorldPos).multiplyScalar(2).sub(handTargetWorld);
  elbow.lookAt(_flipTmp);

  hand.rotation.set(-0.15, 0, 0);
}
