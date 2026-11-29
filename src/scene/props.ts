import * as THREE from 'three';
import { DrinkType, RackThemeId, Tile, VenueId } from '../core/types';
import { ProceduralTextureBank } from './textures';

export interface TeaSetHandle {
  group: THREE.Group;
  glassGroup: THREE.Group;
  teaLiquid: THREE.Mesh;
  hitProxy: THREE.Mesh;
  setLevel: (pct: number) => void;
  setDrinkType: (type: DrinkType) => void;
  getDrinkType: () => DrinkType;
}

export interface TespihHandle {
  group: THREE.Group;
  beadsGroup: THREE.Group;
  beads: THREE.Mesh[];
  hitProxy: THREE.Mesh;
  jostle: () => void;
}

export interface SamovarHandle {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  pourStream: THREE.Mesh;
  hitProxy: THREE.Mesh;
}

// Shared tile geometry (3.2 x 4.4 x 1.25 scale in cm-like scene units: 0.36 x 0.50 x 0.14)
let sharedTileGeo: THREE.BufferGeometry | null = null;

export function getSharedTileGeometry(): THREE.BufferGeometry {
  if (sharedTileGeo) return sharedTileGeo;
  const w = 0.34;
  const h = 0.48;
  const r = 0.035;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h / 2);
  shape.lineTo(w / 2 - r, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.015,
    bevelThickness: 0.015,
  });
  geo.center();
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = (x + w / 2 + 0.015) / (w + 0.03);
    const v = (y + h / 2 + 0.015) / (h + 0.03);
    uv.setXY(i, THREE.MathUtils.clamp(u, 0, 1), THREE.MathUtils.clamp(v, 0, 1));
  }
  uv.needsUpdate = true;
  sharedTileGeo = geo;
  return geo;
}

const ivorySideMat = new THREE.MeshStandardMaterial({
  color: 0xf1e7d2,
  roughness: 0.34,
  metalness: 0.02,
});

export function createTileMesh(
  tile: Tile | null,
  faceUp: boolean,
  isOkey: boolean,
  textures: ProceduralTextureBank
): THREE.Mesh {
  const geo = getSharedTileGeometry();

  let frontMat: THREE.MeshStandardMaterial;
  if (faceUp && tile) {
    const tex = textures.getTileTexture(tile.number, tile.color, tile.isFakeJoker, isOkey);
    frontMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.25,
      metalness: 0.04,
      emissive: isOkey ? new THREE.Color(0x9a5b13) : new THREE.Color(0x000000),
      emissiveIntensity: isOkey ? 0.14 : 0,
    });
  } else {
    frontMat = new THREE.MeshStandardMaterial({
      color: 0xefe3c8,
      roughness: 0.36,
      metalness: 0.02,
    });
  }

  const mesh = new THREE.Mesh(geo, [frontMat, ivorySideMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Composite Drink Set supporting 4 distinct Turkish Kahvehane drink models:
 * - 'tea': Tavşan Kanı Çay (İnce belli cam bardak + 2 kesme şeker + çay kaşığı)
 * - 'turkish_coffee': Türk Kahvesi (Porselen kulplu fincan + köpük + mini su bardağı & lokum)
 * - 'oralet': Portakallı Oralet (Uzun cam bardak + canlı turuncu oralet + portakal dilimi)
 * - 'nescafe': Nescafe (Geniş seramik kupa + sütlü kahve köpüğü)
 */
export function createTeaSet(isSoftwareGl: boolean, interactive = true): TeaSetHandle {
  const group = new THREE.Group();

  // 1. Porcelain Saucer (stays on table)
  const saucerPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.34, 0.045),
    new THREE.Vector2(0.35, 0.065),
    new THREE.Vector2(0.31, 0.06),
    new THREE.Vector2(0.18, 0.018),
    new THREE.Vector2(0, 0.018),
  ];
  const saucerGeo = new THREE.LatheGeometry(saucerPts, 28);
  const saucerMat = new THREE.MeshStandardMaterial({
    color: 0xf8f4ec,
    roughness: 0.22,
    metalness: 0.04,
  });
  const saucer = new THREE.Mesh(saucerGeo, saucerMat);
  saucer.castShadow = true;
  saucer.receiveShadow = true;
  group.add(saucer);

  const ringGeo = new THREE.RingGeometry(0.25, 0.275, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x991b1b, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.036;
  group.add(ring);

  // Extras for Tea / Oralet / Nescafe (Sugar cubes + spoon)
  const teaExtras = new THREE.Group();
  const sugarGeo = new THREE.BoxGeometry(0.06, 0.045, 0.06);
  const sugarMat = new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.85 });
  const sugar1 = new THREE.Mesh(sugarGeo, sugarMat);
  sugar1.position.set(0.22, 0.055, 0.06);
  sugar1.rotation.y = 0.3;
  sugar1.castShadow = true;
  const sugar2 = new THREE.Mesh(sugarGeo, sugarMat);
  sugar2.position.set(0.2, 0.055, -0.05);
  sugar2.rotation.y = -0.5;
  sugar2.castShadow = true;
  const spoonMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.22 });
  const spoonHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.008, 0.28, 8), spoonMat);
  spoonHandle.rotation.z = Math.PI / 2;
  spoonHandle.rotation.y = -0.45;
  spoonHandle.position.set(-0.18, 0.05, 0.16);
  teaExtras.add(sugar1, sugar2, spoonHandle);
  group.add(teaExtras);

  // Extras for Turkish Coffee (Small side water glass + brass lokum)
  const coffeeExtras = new THREE.Group();
  coffeeExtras.visible = false;
  const waterGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    transparent: true,
    opacity: 0.45,
  });
  const miniWaterGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.24, 16), waterGlassMat);
  miniWaterGlass.position.set(-0.38, 0.12, -0.18);
  const waterFill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.066, 0.052, 0.18, 14),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.5 })
  );
  waterFill.position.set(-0.38, 0.1, -0.18);
  const lokumCube = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.065, 0.085),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.65 })
  );
  lokumCube.position.set(0.22, 0.065, 0.05);
  lokumCube.rotation.y = 0.4;
  coffeeExtras.add(miniWaterGlass, waterFill, lokumCube);
  group.add(coffeeExtras);

  // Shared clear glass material
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0.0,
    transmission: isSoftwareGl ? 0 : 0.88,
    transparent: true,
    opacity: isSoftwareGl ? 0.36 : 1,
    ior: 1.5,
    thickness: 0.15,
    depthWrite: false,
  });

  // 2. Liftable Glass/Cup Group
  const glassGroup = new THREE.Group();

  // --- Model A: Tavşan Kanı Çay (İnce Belli) ---
  const teaSubGroup = new THREE.Group();
  const glassPts = [
    new THREE.Vector2(0.12, 0.02),
    new THREE.Vector2(0.165, 0.14),
    new THREE.Vector2(0.11, 0.28),
    new THREE.Vector2(0.16, 0.44),
    new THREE.Vector2(0.152, 0.44),
    new THREE.Vector2(0.102, 0.28),
    new THREE.Vector2(0.154, 0.14),
    new THREE.Vector2(0.11, 0.035),
    new THREE.Vector2(0, 0.035),
  ];
  const glass = new THREE.Mesh(new THREE.LatheGeometry(glassPts, 28), glassMat);
  glass.renderOrder = 3;
  teaSubGroup.add(glass);

  const teaPts = [
    new THREE.Vector2(0, 0.038),
    new THREE.Vector2(0.105, 0.038),
    new THREE.Vector2(0.148, 0.14),
    new THREE.Vector2(0.098, 0.28),
    new THREE.Vector2(0.142, 0.4),
    new THREE.Vector2(0, 0.4),
  ];
  const teaLiquid = new THREE.Mesh(
    new THREE.LatheGeometry(teaPts, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0x7c150c,
      emissive: 0x3b0803,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      transparent: true,
      opacity: 0.9,
    })
  );
  teaLiquid.renderOrder = 2;
  teaSubGroup.add(teaLiquid);
  glassGroup.add(teaSubGroup);

  // --- Model B: Türk Kahvesi (Porselen Fincan + Kulp + Köpük) ---
  const coffeeSubGroup = new THREE.Group();
  coffeeSubGroup.visible = false;
  const fincanPts = [
    new THREE.Vector2(0, 0.02),
    new THREE.Vector2(0.085, 0.02),
    new THREE.Vector2(0.13, 0.16),
    new THREE.Vector2(0.155, 0.27),
    new THREE.Vector2(0.14, 0.27),
    new THREE.Vector2(0.115, 0.16),
    new THREE.Vector2(0.075, 0.035),
    new THREE.Vector2(0, 0.035),
  ];
  const fincanMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.18, metalness: 0.05 });
  const fincan = new THREE.Mesh(new THREE.LatheGeometry(fincanPts, 24), fincanMat);
  fincan.castShadow = true;
  const fincanGoldRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.148, 0.01, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.2 })
  );
  fincanGoldRim.rotation.x = Math.PI / 2;
  fincanGoldRim.position.y = 0.27;
  const fincanHandle = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 10, 16, Math.PI * 1.15), fincanMat);
  fincanHandle.rotation.z = -Math.PI / 2;
  fincanHandle.position.set(0.14, 0.165, 0);
  const coffeeLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.075, 0.2, 20),
    new THREE.MeshStandardMaterial({ color: 0x26140c, roughness: 0.2 })
  );
  coffeeLiquid.position.y = 0.13;
  const coffeeFoam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.133, 0.133, 0.025, 20),
    new THREE.MeshStandardMaterial({ color: 0x9a6b42, roughness: 0.85 })
  );
  coffeeFoam.position.y = 0.235;
  coffeeSubGroup.add(fincan, fincanGoldRim, fincanHandle, coffeeLiquid, coffeeFoam);
  glassGroup.add(coffeeSubGroup);

  // --- Model C: Portakallı Oralet (Uzun Bardak + Canlı Turuncu Sıvı + Portakal Dilimi) ---
  const oraletSubGroup = new THREE.Group();
  oraletSubGroup.visible = false;
  const oraletGlassPts = [
    new THREE.Vector2(0, 0.02),
    new THREE.Vector2(0.11, 0.02),
    new THREE.Vector2(0.145, 0.48),
    new THREE.Vector2(0.137, 0.48),
    new THREE.Vector2(0.102, 0.04),
    new THREE.Vector2(0, 0.04),
  ];
  const oraletGlass = new THREE.Mesh(new THREE.LatheGeometry(oraletGlassPts, 24), glassMat);
  oraletGlass.renderOrder = 3;
  const oraletLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.101, 0.39, 22),
    new THREE.MeshPhysicalMaterial({
      color: 0xf97316,
      emissive: 0xc2410c,
      emissiveIntensity: 0.4,
      roughness: 0.15,
      transparent: true,
      opacity: 0.92,
    })
  );
  oraletLiquid.position.y = 0.24;
  oraletLiquid.renderOrder = 2;
  const orangeSlice = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.022, 14),
    new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.5 })
  );
  orangeSlice.rotation.z = Math.PI / 2 - 0.3;
  orangeSlice.position.set(0.135, 0.47, 0);
  const longSpoon = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.48, 8), spoonMat);
  longSpoon.rotation.z = -0.22;
  longSpoon.position.set(-0.04, 0.29, 0);
  oraletSubGroup.add(oraletGlass, oraletLiquid, orangeSlice, longSpoon);
  glassGroup.add(oraletSubGroup);

  // --- Model D: Nescafe (Geniş Seramik Kupa + Sütlü Kahve Köpüğü) ---
  const nescafeSubGroup = new THREE.Group();
  nescafeSubGroup.visible = false;
  const mugMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.24, metalness: 0.05 });
  const mugInnerMat = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.22 });
  const mugPts = [
    new THREE.Vector2(0, 0.02),
    new THREE.Vector2(0.165, 0.02),
    new THREE.Vector2(0.175, 0.38),
    new THREE.Vector2(0.155, 0.38),
    new THREE.Vector2(0.145, 0.045),
    new THREE.Vector2(0, 0.045),
  ];
  const mug = new THREE.Mesh(new THREE.LatheGeometry(mugPts, 24), mugMat);
  mug.castShadow = true;
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.026, 10, 18, Math.PI * 1.1), mugMat);
  mugHandle.rotation.z = -Math.PI / 2;
  mugHandle.position.set(0.17, 0.21, 0);
  const nescafeLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.142, 0.3, 20),
    new THREE.MeshStandardMaterial({ color: 0x8c5a37, roughness: 0.35 })
  );
  nescafeLiquid.position.y = 0.2;
  const nescafeFoam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.148, 0.022, 20),
    mugInnerMat
  );
  nescafeFoam.position.y = 0.345;
  nescafeSubGroup.add(mug, mugHandle, nescafeLiquid, nescafeFoam);
  glassGroup.add(nescafeSubGroup);

  group.add(glassGroup);

  const hitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.62, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = 0.28;
  if (interactive) {
    hitProxy.layers.enable(1);
  }
  group.add(hitProxy);

  let activeDrink: DrinkType = 'tea';
  let currentLevelPct = 100;

  const setLevel = (pct: number) => {
    currentLevelPct = pct;
    const clamped = THREE.MathUtils.clamp(pct / 100, 0, 1);
    const show = clamped > 0.03;

    teaLiquid.visible = show;
    teaLiquid.scale.y = Math.max(0.05, clamped);
    teaLiquid.position.y = 0.038 * (1 - teaLiquid.scale.y);

    oraletLiquid.visible = show;
    oraletLiquid.scale.y = Math.max(0.05, clamped);
    oraletLiquid.position.y = 0.04 + 0.195 * oraletLiquid.scale.y;

    coffeeLiquid.visible = show;
    coffeeFoam.visible = show;
    coffeeLiquid.scale.y = Math.max(0.08, clamped);
    coffeeLiquid.position.y = 0.035 + 0.095 * coffeeLiquid.scale.y;
    coffeeFoam.position.y = 0.04 + 0.195 * coffeeLiquid.scale.y;

    nescafeLiquid.visible = show;
    nescafeFoam.visible = show;
    nescafeLiquid.scale.y = Math.max(0.08, clamped);
    nescafeLiquid.position.y = 0.045 + 0.15 * nescafeLiquid.scale.y;
    nescafeFoam.position.y = 0.055 + 0.29 * nescafeLiquid.scale.y;
  };

  const setDrinkType = (type: DrinkType) => {
    activeDrink = type;
    teaSubGroup.visible = activeDrink === 'tea';
    coffeeSubGroup.visible = activeDrink === 'turkish_coffee';
    oraletSubGroup.visible = activeDrink === 'oralet';
    nescafeSubGroup.visible = activeDrink === 'nescafe';

    teaExtras.visible = activeDrink !== 'turkish_coffee';
    coffeeExtras.visible = activeDrink === 'turkish_coffee';
    setLevel(currentLevelPct);
  };

  return { group, glassGroup, teaLiquid, hitProxy, setLevel, setDrinkType, getDrinkType: () => activeDrink };
}

/**
 * Composite Kehribar Tespih (Amber Prayer Beads) that can rest on table OR be picked up into player's hand.
 */
export function createTespihGroup(): TespihHandle {
  const group = new THREE.Group();
  const beadsGroup = new THREE.Group();
  const beads: THREE.Mesh[] = [];
  const beadGeo = new THREE.SphereGeometry(0.038, 12, 10);
  const beadMat = new THREE.MeshPhysicalMaterial({
    color: 0xd97706,
    emissive: 0x78350f,
    emissiveIntensity: 0.18,
    roughness: 0.16,
    metalness: 0.05,
    clearcoat: 0.9,
  });

  const count = 19;
  const rx = 0.34;
  const rz = 0.22;
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const bead = new THREE.Mesh(beadGeo, beadMat);
    bead.position.set(Math.cos(theta) * rx, 0.038, Math.sin(theta) * rz);
    bead.userData.baseX = bead.position.x;
    bead.userData.baseZ = bead.position.z;
    bead.castShadow = true;
    beads.push(bead);
    beadsGroup.add(bead);
  }

  const imame = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.16, 10), beadMat);
  imame.rotation.z = Math.PI / 2;
  imame.position.set(rx + 0.09, 0.036, 0);
  beadsGroup.add(imame);

  const tasselMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 10), tasselMat);
  tassel.rotation.z = -Math.PI / 2;
  tassel.position.set(rx + 0.22, 0.036, 0);
  beadsGroup.add(tassel);

  group.add(beadsGroup);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.24, 0.65),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0.08, 0.08, 0);
  hitProxy.layers.enable(1);
  group.add(hitProxy);

  const jostle = () => {
    beads.forEach((b, idx) => {
      const jitter = (Math.random() - 0.5) * 0.045;
      b.position.x = (b.userData.baseX as number) + jitter;
      b.position.z = (b.userData.baseZ as number) + (Math.random() - 0.5) * 0.045;
      b.position.y = 0.038 + (idx % 2 === 0 ? 0.012 : 0);
    });
  };

  return { group, beadsGroup, beads, hitProxy, jostle };
}

/**
 * Interactive Tabletop Bakır Semaver (Copper Samovar) placed in the center of the table.
 * Can be dragged to a tea glass to pour fresh hot tea!
 */
export function createTabletopSamovar(): SamovarHandle {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc96e39,
    metalness: 0.86,
    roughness: 0.24,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a345,
    metalness: 0.88,
    roughness: 0.22,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x261d18,
    metalness: 0.5,
    roughness: 0.6,
  });

  // 1. Main Lathe body
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.19, 0.24),
    new THREE.Vector2(0.38, 0.55),
    new THREE.Vector2(0.42, 0.78),
    new THREE.Vector2(0.34, 0.98),
    new THREE.Vector2(0.24, 1.06),
    new THREE.Vector2(0.28, 1.13),
    new THREE.Vector2(0.14, 1.2),
    new THREE.Vector2(0, 1.22),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), copperMat);
  body.castShadow = true;
  body.receiveShadow = true;
  bodyGroup.add(body);

  // 2. Brass lid finial
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 12), brassMat);
  finial.position.y = 1.26;
  bodyGroup.add(finial);

  // 3. Top teapot (Demlik) sitting atop samovar
  const demlik = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.25, metalness: 0.05 })
  );
  demlik.scale.set(1, 0.82, 1);
  demlik.position.y = 1.38;
  demlik.castShadow = true;
  const demlikLid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.06, 12), brassMat);
  demlikLid.position.y = 1.56;
  bodyGroup.add(demlik, demlikLid);

  // 4. Side Brass Handles
  [-1, 1].forEach((side) => {
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.025, 10, 18, Math.PI),
      brassMat
    );
    handle.rotation.z = side * (Math.PI / 2);
    handle.position.set(side * 0.4, 0.78, 0);
    bodyGroup.add(handle);
  });

  // 5. Front Brass Spigot (Musluk)
  const spigotBase = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.22, 10), brassMat);
  spigotBase.rotation.x = Math.PI / 2;
  spigotBase.position.set(0, 0.46, 0.42);
  const spigotTip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.1, 10), brassMat);
  spigotTip.position.set(0, 0.42, 0.51);
  const spigotKey = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.024), darkIronMat);
  spigotKey.position.set(0, 0.53, 0.48);
  bodyGroup.add(spigotBase, spigotTip, spigotKey);

  // 6. Pouring Tea Stream (hidden unless pouring onto glass)
  const pourStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.018, 0.55, 8),
    new THREE.MeshBasicMaterial({ color: 0x9a1b0f, transparent: true, opacity: 0.88 })
  );
  pourStream.position.set(0, 0.16, 0.52);
  pourStream.visible = false;
  bodyGroup.add(pourStream);

  group.add(bodyGroup);

  // Hit proxy for picking up / dragging the samovar
  const hitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 1.55, 14),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = 0.78;
  hitProxy.layers.enable(1);
  group.add(hitProxy);

  return { group, bodyGroup, pourStream, hitProxy };
}

/**
 * Venue-specific table corner props (Lokum / Çekirdek / Çakmak / Kolonya)
 */
export function createVenueCornerProps(venueId: VenueId): THREE.Group {
  const g = new THREE.Group();

  // Vintage brass lighter (Çakmak)
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a345, metalness: 0.82, roughness: 0.28 });
  const lighterBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.28), brassMat);
  lighterBody.position.set(0, 0.03, 0);
  lighterBody.rotation.y = 0.4;
  lighterBody.castShadow = true;
  g.add(lighterBody);

  if (venueId === 'sahil') {
    // Çekirdek Tabağı (sunflower seed bowl)
    const bowlPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.18, 0),
      new THREE.Vector2(0.32, 0.14),
      new THREE.Vector2(0.30, 0.15),
      new THREE.Vector2(0.16, 0.025),
      new THREE.Vector2(0, 0.025),
    ];
    const bowl = new THREE.Mesh(
      new THREE.LatheGeometry(bowlPts, 20),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
    );
    bowl.position.set(0.55, 0, -0.2);
    bowl.castShadow = true;
    const seeds = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.4),
      new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.9 })
    );
    seeds.scale.set(1, 0.35, 1);
    seeds.position.set(0.55, 0.08, -0.2);
    g.add(bowl, seeds);
  } else {
    // Small porcelain Lokum / Kurabiye plate
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.20, 0.04, 20),
      new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.25 })
    );
    plate.position.set(0.52, 0.02, -0.15);
    plate.castShadow = true;
    g.add(plate);

    const lokumMat1 = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.65 });
    const lokumMat2 = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.65 });
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.11), lokumMat1);
    l1.position.set(0.47, 0.08, -0.12);
    l1.rotation.y = 0.2;
    const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.11), lokumMat2);
    l2.position.set(0.59, 0.08, -0.18);
    l2.rotation.y = -0.35;
    g.add(l1, l2);
  }

  return g;
}

/**
 * Composite 5-part Wooden Istaka (Okey Rack) with 2 tiers and brass corner brackets
 */
export function createWoodenRack(themeWoodHex: string, textures: ProceduralTextureBank, isPlayer: boolean): THREE.Group {
  const group = new THREE.Group();
  const woodTex = textures.createWoodTexture(themeWoodHex, '#1c1008');
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.42,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc59b38,
    metalness: 0.85,
    roughness: 0.25,
  });

  const width = isPlayer ? 5.95 : 5.2;
  const depth = 0.82;

  // 1. Base tray
  const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, depth), woodMat);
  base.position.set(0, 0.06, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // 2. Angled backrest
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, 0.82, 0.1), woodMat);
  back.position.set(0, 0.44, -depth / 2 + 0.05);
  back.rotation.x = -0.16;
  back.castShadow = true;
  back.receiveShadow = true;
  group.add(back);

  // 3. Upper tier shelf (for 2nd row of tiles)
  const upperShelf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.08, 0.36), woodMat);
  upperShelf.position.set(0, 0.42, -0.15);
  upperShelf.castShadow = true;
  upperShelf.receiveShadow = true;
  group.add(upperShelf);

  // 4. Lower front lip
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, 0.07), woodMat);
  frontLip.position.set(0, 0.12, depth / 2 - 0.035);
  frontLip.castShadow = true;
  group.add(frontLip);

  // 5. Brass side brackets
  const leftBracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, depth + 0.02), brassMat);
  leftBracket.position.set(-width / 2 + 0.04, 0.10, 0);
  const rightBracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, depth + 0.02), brassMat);
  rightBracket.position.set(width / 2 - 0.04, 0.10, 0);
  group.add(leftBracket, rightBracket);

  // Optional player theme accent if sedef
  if (themeWoodHex === '#3f2719') {
    const inlay = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.5, 0.02, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.25 })
    );
    inlay.position.set(0, 0.16, depth / 2 + 0.002);
    group.add(inlay);
  }

  return group;
}

/**
 * Small porcelain plate with syrup-glazed Halka Tatlısı rings & crushed pistachio garnish
 */
export function createDessertPlate(): THREE.Group {
  const group = new THREE.Group();

  const plateMat = new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.16, metalness: 0.04 });
  const platePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.22, 0),
    new THREE.Vector2(0.34, 0.045),
    new THREE.Vector2(0.32, 0.055),
    new THREE.Vector2(0.2, 0.02),
    new THREE.Vector2(0, 0.02),
  ];
  const plate = new THREE.Mesh(new THREE.LatheGeometry(platePts, 20), plateMat);
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.33, 0.008, 6, 20),
    new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.75, roughness: 0.25 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.052;
  group.add(rim);

  const syrupMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.18,
    roughness: 0.22,
    metalness: 0.05,
  });
  const halkaGeo = new THREE.TorusGeometry(0.115, 0.036, 8, 16);
  const offsets: [number, number, number, number][] = [
    [-0.06, 0.056, 0.04, 0.08],
    [0.07, 0.062, -0.04, -0.1],
    [0, 0.098, 0.01, 0.14],
  ];
  offsets.forEach(([ox, oy, oz, tilt]) => {
    const halka = new THREE.Mesh(halkaGeo, syrupMat);
    halka.rotation.x = Math.PI / 2 + tilt;
    halka.position.set(ox, oy, oz);
    halka.castShadow = true;
    group.add(halka);
  });

  // Crushed pistachio garnish specks
  const pistMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.8 });
  const speckGeo = new THREE.BoxGeometry(0.025, 0.014, 0.025);
  [
    [0.04, 0.132, 0.05],
    [-0.05, 0.132, -0.02],
    [0.01, 0.134, -0.06],
  ].forEach(([sx, sy, sz]) => {
    const speck = new THREE.Mesh(speckGeo, pistMat);
    speck.position.set(sx, sy, sz);
    group.add(speck);
  });

  return group;
}

