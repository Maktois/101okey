import * as THREE from 'three';
import { RACK_THEMES } from '../core/personas';
import { RackThemeId, VenueId } from '../core/types';
import { ProceduralTextureBank } from './textures';
import { createTeaSet, TeaSetHandle } from './props';

export interface BgPlayerAnimHandle {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  rightArm: THREE.Group;
  openNewspaper: THREE.Group;
  seed: number;
}

export interface CayciAnimHandle {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  rightFingers: THREE.Group;
  rightThumb: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  leftHand: THREE.Group;
  trayGroup: THREE.Group;
  trayNewSet: TeaSetHandle;
  trayOldSet: TeaSetHandle;
  homePos: THREE.Vector3;
  homeRotY: number;
  waveTimer: number;
}

export interface BuiltVenue {
  root: THREE.Group;
  tableTopY: number;
  tableHitPlane: THREE.Mesh;
  emberLight?: THREE.PointLight;
  tvWorldPos: THREE.Vector3;
  tvBall?: THREE.Mesh;
  tvGoalFlash?: THREE.Mesh;
  tvScreenLight?: THREE.PointLight;
  cayci?: CayciAnimHandle;
  bgPlayers: BgPlayerAnimHandle[];
  dispose: () => void;
}

export function buildVenueEnvironment(
  scene: THREE.Scene,
  venueId: VenueId,
  rackThemeId: RackThemeId,
  textures: ProceduralTextureBank,
  isSoftwareGl: boolean
): BuiltVenue {
  const root = new THREE.Group();
  const rackTheme = RACK_THEMES[rackThemeId];

  // Configure Atmosphere & Fog per venue
  const fogConfig: Record<VenueId, { bg: number; fog: number; density: number }> = {
    cinaralti: { bg: 0x261c14, fog: 0x261c14, density: 0.032 },
    hanici: { bg: 0x1d1610, fog: 0x1d1610, density: 0.036 },
    sahil: { bg: 0x1d2b3a, fog: 0x1e2c3c, density: 0.024 },
    kislik: { bg: 0x1b120d, fog: 0x1b120d, density: 0.038 },
  };
  const atm = fogConfig[venueId];
  scene.background = new THREE.Color(atm.bg);
  scene.fog = new THREE.FogExp2(atm.fog, atm.density);

  // Lighting Rig (<= 2 shadow casters, Warm Key + Cool Hemisphere Fill + Pendant)
  const hemiColors: Record<VenueId, [number, number, number]> = {
    cinaralti: [0xffedd5, 0x3b2c1e, 0.72],
    hanici: [0xfde68a, 0x2c221a, 0.6],
    sahil: [0xbae6fd, 0x293548, 0.85],
    kislik: [0xfdba74, 0x271912, 0.55],
  };
  const [skyC, groundC, hemiInt] = hemiColors[venueId];
  const hemi = new THREE.HemisphereLight(skyC, groundC, hemiInt);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight(
    venueId === 'sahil' ? 0xffdfb8 : 0xffe4bd,
    venueId === 'sahil' ? 1.5 : 1.35
  );
  keyLight.position.set(5.5, 9.5, 4.5);
  keyLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    const d = 6.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  root.add(keyLight);

  // Warm overhead pendant bulb light above the okey table
  const pendantLight = new THREE.PointLight(
    venueId === 'sahil' ? 0xfef08a : 0xffc875,
    venueId === 'sahil' ? 2.2 : 3.2,
    18,
    1.5
  );
  pendantLight.position.set(0, 4.4, 0);
  root.add(pendantLight);

  // Hanging brass/enamel pendant shade (3-part)
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 })
  );
  cord.position.set(0, 6.2, 0);
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.7, 0.35, 24, 1, true),
    new THREE.MeshStandardMaterial({
      color: venueId === 'hanici' ? 0xb45309 : 0x1e3a2f,
      metalness: venueId === 'hanici' ? 0.7 : 0.25,
      roughness: 0.35,
      side: THREE.DoubleSide,
    })
  );
  shade.position.set(0, 4.65, 0);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
  );
  bulb.position.set(0, 4.48, 0);
  root.add(cord, shade, bulb);

  // === CENTRAL OKEY TABLE (9.4 x 9.4 square) ===
  const tableTopY = 0;
  const tableWidth = 9.6;
  const woodTex = textures.createWoodTexture(
    venueId === 'sahil' ? '#cbd5e1' : '#4a2b16',
    venueId === 'sahil' ? '#94a3b8' : '#241206'
  );
  const frameMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: venueId === 'sahil' ? 0.32 : 0.48,
    metalness: venueId === 'sahil' ? 0.1 : 0.04,
  });

  // Table wooden base + legs
  const tableRim = new THREE.Mesh(new THREE.BoxGeometry(tableWidth, 0.32, tableWidth), frameMat);
  tableRim.position.set(0, -0.18, 0);
  tableRim.receiveShadow = true;
  tableRim.castShadow = true;
  root.add(tableRim);

  const legGeo = new THREE.BoxGeometry(0.35, 3.2, 0.35);
  [
    [-4.2, -1.8, -4.2],
    [4.2, -1.8, -4.2],
    [-4.2, -1.8, 4.2],
    [4.2, -1.8, 4.2],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, frameMat);
    leg.position.set(lx, ly, lz);
    root.add(leg);
  });

  // Playing surface (yeşil çuha felt or sahil formica)
  const feltHex = venueId === 'sahil' ? '#2c7a7b' : rackTheme.feltHex;
  const feltTex = textures.createFeltTexture(feltHex);
  const feltMat = new THREE.MeshStandardMaterial({
    map: feltTex,
    roughness: venueId === 'sahil' ? 0.38 : 0.88,
    metalness: 0.02,
  });
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(tableWidth - 0.56, 0.04, tableWidth - 0.56), feltMat);
  tableTop.position.set(0, -0.02, 0);
  tableTop.receiveShadow = true;
  root.add(tableTop);

  // Invisible table hit plane for interaction & wood knock
  const tableHitPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(tableWidth, tableWidth),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  tableHitPlane.rotation.x = -Math.PI / 2;
  tableHitPlane.position.y = 0.005;
  tableHitPlane.layers.enable(1);
  root.add(tableHitPlane);

  // 4 Surrounding Kahvehane Chairs (seats 1, 2, 3 visible; seat 0 behind camera)
  const chairMat = new THREE.MeshStandardMaterial({
    color: venueId === 'sahil' ? 0xf1f5f9 : 0x3b2213,
    roughness: 0.55,
  });
  const buildChair = (x: number, z: number, rotY: number) => {
    const ch = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 1.6), chairMat);
    seat.position.y = -1.02;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.05, 0.16), chairMat);
    back.position.set(0, 0.05, 0.78);
    ch.add(seat, back);
    ch.position.set(x, 0, z);
    ch.rotation.y = rotY;
    root.add(ch);
  };
  buildChair(6.05, 0, Math.PI / 2);
  buildChair(0, -6.05, Math.PI);
  buildChair(-6.05, 0, -Math.PI / 2);

  // Floor
  const floorMat = new THREE.MeshStandardMaterial({
    color: venueId === 'sahil' ? 0x475569 : venueId === 'hanici' ? 0x3f3730 : 0x2c221b,
    roughness: 0.82,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.4;
  floor.receiveShadow = true;
  root.add(floor);

  let emberLight: THREE.PointLight | undefined;

  // === VENUE-SPECIFIC ARCHITECTURAL STORYTELLING ===
  if (venueId === 'cinaralti') {
    // Warm plaster walls behind opponents
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x5c4b3b, roughness: 0.9 });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: 0x332014, roughness: 0.6 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 0.4), wallMat);
    backWall.position.set(0, 2.5, -10.5);
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(28, 4.2, 0.45), wainscotMat);
    wainscot.position.set(0, -1.4, -10.45);
    root.add(backWall, wainscot);

    // Left wall with glowing afternoon window and open kahvehane entrance doorway (z = 2.2..6.6)
    const sideWallRear = new THREE.Mesh(new THREE.BoxGeometry(0.4, 12, 14.2), wallMat);
    sideWallRear.position.set(-12, 2.5, -4.9);
    const sideWallFront = new THREE.Mesh(new THREE.BoxGeometry(0.4, 12, 5.4), wallMat);
    sideWallFront.position.set(-12, 2.5, 9.3);
    const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.3, 4.4), wallMat);
    doorLintel.position.set(-12, 5.35, 4.4);

    const doorJambA = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.6, 0.24), wainscotMat);
    doorJambA.position.set(-12, -0.6, 2.2);
    const doorJambB = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.6, 0.24), wainscotMat);
    doorJambB.position.set(-12, -0.6, 6.6);
    const doorTopFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 4.64), wainscotMat);
    doorTopFrame.position.set(-12, 2.2, 4.4);

    const windowGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 4.2),
      new THREE.MeshBasicMaterial({ color: 0xfde68a })
    );
    windowGlow.rotation.y = Math.PI / 2;
    windowGlow.position.set(-11.75, 2.2, -2);
    root.add(sideWallRear, sideWallFront, doorLintel, doorJambA, doorJambB, doorTopFrame, windowGlow);

    // Saatli Maarif Takvimi on back wall
    const calTex = textures.createCalendarTexture();
    const calMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.65, 0.08),
      new THREE.MeshStandardMaterial({ map: calTex, roughness: 0.5 })
    );
    calMesh.position.set(-3.4, 2.6, -10.22);
    root.add(calMesh);

    // "Veresiye Teklif Etmeyiniz" sign
    const signTex = textures.createVeresiyeSignTexture();
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.3, 0.08),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 })
    );
    signMesh.position.set(2.9, 2.8, -10.22);
    root.add(signMesh);

    // Nazar Boncuğu medallion
    const nazarTex = textures.createNazarTexture();
    const nazarMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 28),
      new THREE.MeshStandardMaterial({ map: nazarTex, roughness: 0.15, metalness: 0.1 })
    );
    nazarMesh.position.set(0, 3.6, -10.24);
    root.add(nazarMesh);
  } else if (venueId === 'hanici') {
    // Stone archways & copper samovar (Bakır Semaver)
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x574c41, roughness: 0.92 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 0.6), stoneMat);
    backWall.position.set(0, 2.5, -10.8);
    root.add(backWall);

    // Stone pillars framing arches (kept behind Çaycı's walking corridor)
    [-9.6, -2.6, 3.6, 9.6].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 10, 1.2), stoneMat);
      pillar.position.set(px, 1.5, -10.35);
      root.add(pillar);
    });

    // Bakır Semaver (Copper Samovar) atop left end of the counter
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xc86d3b, metalness: 0.88, roughness: 0.22 });
    const samovarPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.45, 0),
      new THREE.Vector2(0.32, 0.25),
      new THREE.Vector2(0.58, 0.75),
      new THREE.Vector2(0.52, 1.25),
      new THREE.Vector2(0.28, 1.55),
      new THREE.Vector2(0.34, 1.72),
      new THREE.Vector2(0, 1.75),
    ];
    const samovar = new THREE.Mesh(new THREE.LatheGeometry(samovarPts, 24), copperMat);
    samovar.position.set(-8.1, -0.22, -8.35);
    root.add(samovar);

    // Hanging warm brass lantern glow
    const hanLamp = new THREE.PointLight(0xffb74d, 2.5, 16, 1.5);
    hanLamp.position.set(-5.5, 3.2, -7.5);
    root.add(hanLamp);
  } else if (venueId === 'sahil') {
    // Open coastal terrace overlooking Marmara / Ege sea at dusk
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x0f3b57,
      roughness: 0.18,
      metalness: 0.4,
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -3.6, -34);
    root.add(sea);

    // Sunset horizon glow strip
    const horizon = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 14),
      new THREE.MeshBasicMaterial({ color: 0xea9a5a, transparent: true, opacity: 0.35 })
    );
    horizon.position.set(0, 2.5, -36);
    root.add(horizon);

    // Wrought-iron balustrade railing along the terrace edge (behind tea counter)
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.4 });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(24, 0.12, 0.14), railMat);
    topRail.position.set(0, -0.7, -10.55);
    root.add(topRail);
    for (let x = -10; x <= 10; x += 1.25) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.7, 8), railMat);
      post.position.set(x, -2.05, -10.55);
      root.add(post);
    }

    // Warm festoon string bulbs overhead
    [-4.5, -2.2, 0, 2.2, 4.5].forEach((bx) => {
      const festoonBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      festoonBulb.position.set(bx, 3.8 - Math.abs(bx) * 0.05, -9.2);
      root.add(festoonBulb);
    });
  } else if (venueId === 'kislik') {
    // Warm winter walls + frosted misty window + Cast-iron Kuzine Stove (Döküm Soba)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x452d20, roughness: 0.88 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 0.4), wallMat);
    backWall.position.set(0, 2.5, -10.5);
    root.add(backWall);

    // Frosted winter window
    const frostedWin = new THREE.Mesh(
      new THREE.PlaneGeometry(4.5, 3.6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, emissive: 0x1e293b, emissiveIntensity: 0.4 })
    );
    frostedWin.position.set(2.5, 2.5, -10.22);
    root.add(frostedWin);

    // Döküm Kuzine Soba (Cast-iron stove) placed along mid-right wall clear of background tables
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, metalness: 0.6, roughness: 0.55 });
    const sobaBody = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.0, 1.3), ironMat);
    sobaBody.position.set(9.4, -2.1, -1.6);
    const fireboxGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.4),
      new THREE.MeshBasicMaterial({ color: 0xff6b1a })
    );
    fireboxGlow.rotation.y = -Math.PI / 2;
    fireboxGlow.position.set(8.44, -2.2, -1.6);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6.5, 12), ironMat);
    chimney.position.set(9.6, 2.1, -1.8);
    const kettle = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.2 })
    );
    kettle.scale.set(1, 0.85, 1);
    kettle.position.set(9.2, -0.85, -1.5);

    emberLight = new THREE.PointLight(0xff6a1a, 3.4, 12, 1.5);
    emberLight.position.set(7.8, -1.6, -1.6);
    root.add(sobaBody, fireboxGlow, chimney, kettle, emberLight);
  }

  // === SHARED LIVING KAHVEHANE BACKGROUND: CRT TV, ÇAY TEZGAHI + ÇAYCI, & OTHER OKEY TABLES ===
  const tvRig = addKahvehaneTV(root, venueId);
  const cayci = addTeaCounterAndCayci(root, isSoftwareGl);
  const bgPlayers = [
    ...addBackgroundOkeyTable(root, 10.2, -6.4, venueId),
    ...addBackgroundOkeyTable(root, -9.8, -4.0, venueId),
  ];

  scene.add(root);

  return {
    root,
    tableTopY,
    tableHitPlane,
    emberLight,
    tvWorldPos: tvRig.worldPos,
    tvBall: tvRig.tvBall,
    tvGoalFlash: tvRig.tvGoalFlash,
    tvScreenLight: tvRig.tvScreenLight,
    cayci,
    bgPlayers,
    dispose: () => {
      scene.remove(root);
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}

function addKahvehaneTV(
  root: THREE.Group,
  venueId: VenueId
): {
  worldPos: THREE.Vector3;
  tvBall: THREE.Mesh;
  tvGoalFlash: THREE.Mesh;
  tvScreenLight: THREE.PointLight;
} {
  const tvGroup = new THREE.Group();
  const isOutdoor = venueId === 'sahil';
  const worldPos = new THREE.Vector3(6.7, 3.15, isOutdoor ? -9.1 : -9.65);
  tvGroup.position.copy(worldPos);
  tvGroup.rotation.y = -0.34;
  tvGroup.rotation.x = 0.08;

  const casingMat = new THREE.MeshStandardMaterial({ color: 0x2a2725, roughness: 0.55, metalness: 0.18 });
  const walnutTrimMat = new THREE.MeshStandardMaterial({ color: 0x452613, roughness: 0.62 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.55 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.85 });

  // Wall shelf bracket or outdoor pole mount holding the heavy CRT TV
  if (isOutdoor) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 6.8, 10), darkMetalMat);
    post.position.set(0.25, -3.2, -0.35);
    tvGroup.add(post);
  } else {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 1.35), darkMetalMat);
    shelf.position.set(0, -0.88, -0.25);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), darkMetalMat);
    armL.position.set(-0.95, -1.22, -0.58);
    armL.rotation.x = 0.48;
    const armR = armL.clone();
    armR.position.x = 0.95;
    tvGroup.add(shelf, armL, armR);
  }

  // Deep Tüplü (CRT) front cabinet + tapered cathode-ray rear tube housing
  const frontCabinet = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.68, 0.72), casingMat);
  frontCabinet.castShadow = true;
  const trimBezel = new THREE.Mesh(new THREE.BoxGeometry(2.62, 1.74, 0.12), walnutTrimMat);
  trimBezel.position.z = 0.31;
  const rearHump = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.12, 0.76), casingMat);
  rearHump.position.set(0, 0.04, -0.68);
  const tubeNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.38, 12), darkMetalMat);
  tubeNeck.rotation.x = Math.PI / 2;
  tubeNeck.position.set(0, 0.04, -1.16);
  tvGroup.add(frontCabinet, trimBezel, rearHump, tubeNeck);

  // V-Shaped Telescopic Rabbit-Ear Antennas on top
  const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.08, 10), darkMetalMat);
  antBase.position.set(0, 0.88, 0.05);
  const antL = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 1.05, 8), silverMat);
  antL.position.set(-0.28, 1.32, 0.05);
  antL.rotation.z = 0.45;
  const antR = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 1.05, 8), silverMat);
  antR.position.set(0.28, 1.32, 0.05);
  antR.rotation.z = -0.45;
  tvGroup.add(antBase, antL, antR);

  // Right-side Control Strip (speaker grille + rotary knobs + power LED)
  const ctrlPanel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.44, 0.04), darkMetalMat);
  ctrlPanel.position.set(1.04, 0, 0.37);
  tvGroup.add(ctrlPanel);
  for (let s = 0; s < 5; s++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.05), casingMat);
    slot.position.set(1.04, 0.46 - s * 0.09, 0.375);
    tvGroup.add(slot);
  }
  [-0.14, -0.34].forEach((ky) => {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.08, 12), silverMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(1.04, ky, 0.4);
    tvGroup.add(knob);
  });

  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e })
  );
  led.position.set(1.04, -0.58, 0.39);
  tvGroup.add(led);

  // Recessed CRT Glass Football Screen (shifted slightly left of control panel)
  const screenX = -0.22;
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(1.94, 1.34),
    new THREE.MeshBasicMaterial({ color: 0x15803d })
  );
  pitch.position.set(screenX, 0, 0.382);
  tvGroup.add(pitch);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xecfdf5 });
  const midLine = new THREE.Mesh(new THREE.PlaneGeometry(0.028, 1.24), lineMat);
  midLine.position.set(screenX, -0.02, 0.385);
  const scoreStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.15),
    new THREE.MeshBasicMaterial({ color: 0x0f172a })
  );
  scoreStrip.position.set(screenX - 0.52, 0.52, 0.386);
  const ticker = new THREE.Mesh(
    new THREE.PlaneGeometry(1.88, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xb91c1c })
  );
  ticker.position.set(screenX, -0.56, 0.386);

  const pRed = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.13, 0.02), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  pRed.position.set(screenX - 0.35, 0.05, 0.388);
  const pBlue = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.13, 0.02), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  pBlue.position.set(screenX + 0.3, -0.1, 0.388);
  const tvBall = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), lineMat);
  tvBall.position.set(screenX, 0, 0.392);

  // Goal Celebration Flash Overlay
  const tvGoalFlash = new THREE.Mesh(
    new THREE.PlaneGeometry(1.96, 1.36),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
    })
  );
  tvGoalFlash.position.set(screenX, 0, 0.396);

  const tvScreenLight = new THREE.PointLight(0x86efac, 0.35, 7.5, 1.8);
  tvScreenLight.position.set(screenX, 0, 0.85);

  tvGroup.add(midLine, scoreStrip, ticker, pRed, pBlue, tvBall, tvGoalFlash, tvScreenLight);
  root.add(tvGroup);
  return { worldPos, tvBall, tvGoalFlash, tvScreenLight };
}

function addTeaCounterAndCayci(root: THREE.Group, isSoftwareGl: boolean): CayciAnimHandle {
  const counterGroup = new THREE.Group();
  counterGroup.position.set(-6.4, -3.4, -8.35);
  counterGroup.rotation.y = 0.25;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x422614, roughness: 0.6 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a345, metalness: 0.85, roughness: 0.22 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc86d3b, metalness: 0.86, roughness: 0.24 });

  // Waist-high Counter body + top (3.15 units tall from floor -3.4 -> world top -0.25)
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.1, 3.05, 1.45), woodMat);
  base.position.y = 1.525;
  const top = new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.14, 1.6), steelMat);
  top.position.y = 3.12;
  counterGroup.add(base, top);

  // Brass Çay Kazanı (Tea Boiler) + Demlikler
  const boiler = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 0.88), copperMat);
  boiler.position.set(-1.0, 3.76, 0.05);
  const boilerLid = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.09, 0.92), brassMat);
  boilerLid.position.set(-1.0, 4.38, 0.05);
  const demlik = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), steelMat);
  demlik.scale.set(1, 0.85, 1);
  demlik.position.set(-1.0, 4.66, 0.05);
  const spigot1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), brassMat);
  spigot1.rotation.x = Math.PI / 2;
  spigot1.position.set(-1.24, 3.62, 0.54);
  const spigot2 = spigot1.clone();
  spigot2.position.x = -0.76;

  // Countertop tray & stacked glasses
  const counterTray = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.46, 0.04, 18), steelMat);
  counterTray.position.set(0.85, 3.21, 0.18);
  const gMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.65, roughness: 0.15 });
  [-0.18, 0.06, 0.24].forEach((gx) => {
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.28, 10), gMat);
    gl.position.set(0.85 + gx, 3.37, 0.18);
    counterGroup.add(gl);
  });

  counterGroup.add(boiler, boilerLid, demlik, spigot1, spigot2, counterTray);
  root.add(counterGroup);

  // Full-height Standing Çaycı Usta (~5.75 units tall from floor -3.4 up to head top +2.35)
  const homePos = new THREE.Vector3(-5.85, -3.4, -9.4);
  const homeRotY = 0.25;
  const cayciRoot = new THREE.Group();
  cayciRoot.position.copy(homePos);
  cayciRoot.rotation.y = homeRotY;

  const apronMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9ad8a, roughness: 0.6 });

  // Walking Legs (hip pivot at y = 2.75)
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.24, 2.75, 0);
    const trouser = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 2.55, 12), pantsMat);
    trouser.position.y = -1.28;
    trouser.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.44), shoeMat);
    shoe.position.set(0, -2.65, 0.1);
    leg.add(trouser, shoe);
    cayciRoot.add(leg);
    return leg;
  };
  const rightLeg = makeLeg(-1);
  const leftLeg = makeLeg(1);

  const torso = new THREE.Group();
  torso.position.set(0, 2.75, 0);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 1.62, 14), shirtMat);
  chest.position.y = 0.81;
  chest.castShadow = true;
  const shouldersBar = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.26, 0.44), shirtMat);
  shouldersBar.position.set(0, 1.48, 0);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.45, 0.12), apronMat);
  apron.position.set(0, 0.68, 0.48);
  torso.add(chest, shouldersBar, apron);

  const head = new THREE.Group();
  head.position.set(0, 2.02, 0.05);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.26, 10), skinMat);
  neck.position.y = -0.28;
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), skinMat);
  cranium.scale.set(0.94, 1.06, 0.98);
  cranium.castShadow = true;
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.3 });
  [-0.11, 0.11].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(ex, 0.04, 0.31);
    head.add(eye);
  });
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.37, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.85 })
  );
  hair.position.y = 0.04;
  const mustache = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.055, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 })
  );
  mustache.position.set(0, -0.09, 0.33);
  head.add(neck, cranium, hair, mustache);
  torso.add(head);

  // Articulated Shoulder -> Forearm -> Hand (arms hang down along -Y)
  const makeCayciArm = (side: -1 | 1, withThumbsUpRig: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.72, 1.46, 0.02);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.115, 0.88, 12), shirtMat);
    upper.position.set(0, -0.44, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.86, 0);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.84, 12), shirtMat);
    lower.position.set(0, -0.42, 0);
    lower.castShadow = true;
    forearm.add(lower);

    const hand = new THREE.Group();
    hand.position.set(0, -0.84, 0);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.18), skinMat);
    hand.add(palm);

    let fingers = new THREE.Group();
    let thumb = new THREE.Group();
    if (withThumbsUpRig) {
      fingers.position.set(0, -0.06, 0.04);
      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.14, 8), skinMat);
        finger.position.set(-0.048 + f * 0.032, -0.06, 0);
        fingers.add(finger);
      }
      hand.add(fingers);

      // Thumb extends along local +Z so when forearm points toward camera (rotX = -PI/2), +Z points straight UP!
      thumb.position.set(-side * 0.085, 0.01, 0.04);
      const thumbMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.19, 10), skinMat);
      thumbMesh.rotation.x = Math.PI / 2;
      thumbMesh.position.set(0, 0, 0.09);
      thumb.add(thumbMesh);
      hand.add(thumb);
    }

    forearm.add(hand);
    shoulder.add(forearm);
    torso.add(shoulder);
    return { shoulder, forearm, hand, fingers, thumb };
  };

  const right = makeCayciArm(-1, true);
  const left = makeCayciArm(1, false);

  // Serving Tray attached to Çaycı's Left Hand (kept horizontal when walking)
  const trayGroup = new THREE.Group();
  trayGroup.position.set(-0.08, 0.08, 0.28);
  trayGroup.visible = false;

  const trayDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.48, 0.035, 24), steelMat);
  trayDisc.castShadow = true;
  trayDisc.receiveShadow = true;
  const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.022, 8, 28), steelMat);
  trayRim.rotation.x = Math.PI / 2;
  trayRim.position.y = 0.025;
  trayGroup.add(trayDisc, trayRim);

  const trayNewSet = createTeaSet(isSoftwareGl, false);
  trayNewSet.group.scale.setScalar(0.84);
  trayNewSet.group.position.set(-0.18, 0.02, 0.05);
  trayGroup.add(trayNewSet.group);

  const trayOldSet = createTeaSet(isSoftwareGl, false);
  trayOldSet.group.scale.setScalar(0.84);
  trayOldSet.group.position.set(0.18, 0.02, -0.05);
  trayOldSet.group.visible = false;
  trayGroup.add(trayOldSet.group);

  left.hand.add(trayGroup);

  cayciRoot.add(torso);
  root.add(cayciRoot);

  return {
    root: cayciRoot,
    torso,
    head,
    leftLeg,
    rightLeg,
    rightArm: right.shoulder,
    rightForearm: right.forearm,
    rightHand: right.hand,
    rightFingers: right.fingers,
    rightThumb: right.thumb,
    leftArm: left.shoulder,
    leftForearm: left.forearm,
    leftHand: left.hand,
    trayGroup,
    trayNewSet,
    trayOldSet,
    homePos,
    homeRotY,
    waveTimer: 0,
  };
}

function addBackgroundOkeyTable(
  root: THREE.Group,
  tx: number,
  tz: number,
  venueId: VenueId
): BgPlayerAnimHandle[] {
  const g = new THREE.Group();
  g.position.set(tx, -3.4, tz);

  const woodMat = new THREE.MeshStandardMaterial({
    color: venueId === 'sahil' ? 0xcbd5e1 : 0x452815,
    roughness: 0.6,
  });
  const feltMat = new THREE.MeshStandardMaterial({
    color: venueId === 'sahil' ? 0x0f766e : 0x194d33,
    roughness: 0.85,
  });

  // Table top & 4 legs at full human table height (3.0 units tall -> world top -0.4)
  const tableBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 3.8), woodMat);
  tableBase.position.y = 2.95;
  const felt = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.05, 3.45), feltMat);
  felt.position.y = 3.07;
  g.add(tableBase, felt);

  [
    [-1.65, 1.45, -1.65],
    [1.65, 1.45, -1.65],
    [-1.65, 1.45, 1.65],
    [1.65, 1.45, 1.65],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 0.22), woodMat);
    leg.position.set(lx, ly, lz);
    g.add(leg);
  });

  // Tile stacks in center of background table
  const tileMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.4 });
  const stack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.28), tileMat);
  stack.position.set(-0.26, 3.21, 0.08);
  const stack2 = stack.clone();
  stack2.position.set(0.3, 3.16, -0.15);
  g.add(stack, stack2);

  // 3 seated background patrons matched to main table opponent proportions
  const seats: { x: number; z: number; rotY: number; shirt: number }[] = [
    { x: 0, z: -2.45, rotY: 0, shirt: 0x3f6212 },
    { x: 2.45, z: 0, rotY: -Math.PI / 2, shirt: 0x1e40af },
    { x: -2.45, z: 0, rotY: Math.PI / 2, shirt: 0x92400e },
  ];

  const handles: BgPlayerAnimHandle[] = [];
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a886, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.9 });

  seats.forEach((s, idx) => {
    // Wooden rack on table in front of each bg player
    const rack = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.28, 0.3), woodMat);
    rack.position.set(s.x * 0.56, 3.22, s.z * 0.56);
    rack.rotation.y = s.rotY;
    g.add(rack);

    // Chair + Full-size Seated Person
    const pGroup = new THREE.Group();
    pGroup.position.set(s.x, 2.4, s.z);
    pGroup.rotation.y = s.rotY;

    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 1.25), woodMat);
    chairSeat.position.y = -0.48;
    const chairBack = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.75, 0.14), woodMat);
    chairBack.position.set(0, 0.35, -0.58);
    pGroup.add(chairSeat, chairBack);

    const torso = new THREE.Group();
    const sMat = new THREE.MeshStandardMaterial({ color: s.shirt, roughness: 0.82 });
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 1.42, 12), sMat);
    chest.position.y = 0.5;
    torso.add(chest);

    const head = new THREE.Group();
    head.position.set(0, 1.58, 0.08);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), skinMat);
    cranium.scale.set(0.92, 1.06, 0.98);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.37, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hair.position.y = 0.04;
    head.add(cranium, hair);
    torso.add(head);

    const rightArm = new THREE.Group();
    rightArm.position.set(-0.62, 1.05, 0.08);
    const rCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.95, 8), sMat);
    rCyl.rotation.x = Math.PI / 2 - 0.38;
    rCyl.position.set(0, -0.22, 0.38);
    rightArm.add(rCyl);
    torso.add(rightArm);

    const openNewspaper = new THREE.Group();
    const bgPaperMat = new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.9 });
    const bgPageL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.02), bgPaperMat);
    bgPageL.position.set(-0.2, 0, 0);
    bgPageL.rotation.y = 0.25;
    const bgPageR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.02), bgPaperMat);
    bgPageR.position.set(0.2, 0, 0);
    bgPageR.rotation.y = -0.25;
    openNewspaper.add(bgPageL, bgPageR);
    openNewspaper.position.set(0, 1.05, 0.65);
    openNewspaper.rotation.x = -0.15;
    openNewspaper.visible = false;
    torso.add(openNewspaper);

    pGroup.add(torso);
    g.add(pGroup);
    handles.push({ root: pGroup, torso, head, rightArm, openNewspaper, seed: idx * 2.1 + tx * 0.3 });
  });

  root.add(g);
  return handles;
}
