import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RACK_THEMES } from '../core/personas';
import { isOkeyTile } from '../core/tiles';
import { CameraPreset, DrinkType, GameState, PlayerSeat, RackThemeId, Tile, VenueId } from '../core/types';
import {
  createCarKeyMesh,
  createNeighborhoodKid,
  createPlayerBodyAndHands,
  createSeatedOpponent,
  createStreetPeddler,
  createTruckDriver,
  createZabitaInspector,
  DriverHandle,
  NeighborhoodKidHandle,
  OpponentActionAnim,
  OpponentCharacterHandle,
  PeddlerHandle,
  PlayerBodyHandle,
  solvePlayerArmToTarget,
  ZabitaHandle,
} from './characters';
import {
  createDessertPlate,
  createTabletopSamovar,
  createTeaSet,
  createTespihGroup,
  createTileMesh,
  createVenueCornerProps,
  createWoodenRack,
  SamovarHandle,
  TeaSetHandle,
  TespihHandle,
} from './props';
import { ProceduralTextureBank } from './textures';
import { buildVenueEnvironment, BuiltVenue } from './venues';

export interface StageCallbacks {
  onSelectTile: (tileId: string | null) => void;
  onMoveRackTile: (fromSlot: number, toSlot: number) => void;
  onDiscardTile: (tileId: string) => void;
  onDrawCenter: () => void;
  onDrawSide: () => void;
  onExtendMeld: (meldId: string) => void;
  onDrinkTea: () => void;
  onRefillTea: (seat: PlayerSeat) => void;
  onToggleTespih: (inHand: boolean) => void;
  onPlayTespih: () => void;
  onKnockTable: () => void;
  onTouchTile?: (tileId: string) => void;
  onHeadPositions?: (positions: Record<Exclude<PlayerSeat, 0>, { x: number; y: number }>) => void;
  onDrawnTilePos?: (pos: { x: number; y: number } | null) => void;
  onPlayerCallout?: (text: string | null) => void;
  onDrinkDelivered?: (drink: DrinkType) => void;
  onOpponentDrinkTea?: (seat: Exclude<PlayerSeat, 0>) => void;
  onOpponentAskTea?: (askerSeat: Exclude<PlayerSeat, 0>, pourerSeat: Exclude<PlayerSeat, 0>) => void;
  onOpponentThankTea?: (seat: Exclude<PlayerSeat, 0>) => void;
  onKidAskingChange?: (asking: boolean) => void;
  onKidBubble?: (bubble: { text: string; x: number; y: number } | null) => void;
  onKidSound?: (kind: 'nudge' | 'pocket' | 'give' | 'kick') => void;
  onKidResolved?: (outcome: 'paid' | 'kicked') => void;
  onPeddlerBusyChange?: (busy: boolean) => void;
  onPeddlerAskingChange?: (asking: boolean) => void;
  onPeddlerBubble?: (bubble: { text: string; x: number; y: number } | null) => void;
  onPeddlerNecatiReact?: () => void;
  onPeddlerSound?: (kind: 'pocket' | 'give' | 'plates') => void;
  onPeddlerResolved?: (outcome: 'treated' | 'declined') => void;
  onTvGoalEvent?: () => void;
  onBgHeadPositions?: (positions: { idx: number; x: number; y: number }[]) => void;
  onPeekBusyChange?: (busy: boolean) => void;
  onPeekResult?: (outcome: 'success' | 'caught', culpritSeat: Exclude<PlayerSeat, 0>) => void;
  onCarBusyChange?: (busy: boolean) => void;
  onCarAskingChange?: (asking: boolean) => void;
  onCarDriverBubble?: (bubble: { text: string; x: number; y: number } | null) => void;
  onCarNecatiReact?: () => void;
  onCarSound?: (kind: 'horn' | 'pocket' | 'key') => void;
  onCarFadeOverlay?: (overlay: { visible: boolean; text?: string }) => void;
  onCarResolved?: (outcome: 'thrown' | 'parked') => void;
  onZabitaBusyChange?: (busy: boolean) => void;
  onZabitaStateChange?: (state: {
    active: boolean;
    countdownSec: number;
    cleared: boolean;
    sealedFlash: boolean;
  }) => void;
  onZabitaBubble?: (bubble: { text: string; x: number; y: number } | null) => void;
  onCayciAlertBubble?: (bubble: { text: string; x: number; y: number } | null) => void;
  onZabitaSound?: (kind: 'whoosh' | 'whistle') => void;
  onZabitaResolved?: (outcome: 'escaped' | 'caught') => void;
  onContextLost?: () => void;
}

// Camera sits at natural seated head height proportional to opponents and background patrons
const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  masa: { pos: [0, 4.15, 8.15], target: [0, 0.25, 0.9] },
  istaka: { pos: [0, 3.55, 6.85], target: [0, 0.45, 2.75] },
  kusbakisi: { pos: [0, 5.85, 6.25], target: [0, 0.05, 0.1] },
  kahvehane: { pos: [0.45, 4.15, 8.15], target: [-0.35, 0.75, -1.6] },
};

const SAMOVAR_HOME = new THREE.Vector3(0, 0, -0.45);
const PLAYER_TEA_POS = new THREE.Vector3(3.95, 0, 3.65);
const TESPIH_HOME = new THREE.Vector3(-3.75, 0, 3.85);

const RIGHT_SHOULDER_HOME = new THREE.Vector3(1.02, 0.42, 6.35);
const LEFT_SHOULDER_HOME = new THREE.Vector3(-1.02, 0.42, 6.35);
// Idle hands stay completely out of view below the camera/table edge until actively used
const RIGHT_HAND_REST = new THREE.Vector3(1.35, -1.85, 6.85);
const LEFT_HAND_REST = new THREE.Vector3(-1.35, -1.85, 6.85);

const CAYCI_WALK_WAYPOINTS: [number, number][] = [
  [-3.95, -9.15],
  [-3.35, -8.1],
  [1.2, -8.1],
  [5.5, -7.6],
  [6.45, -5.2],
  [7.45, -2.2],
  [7.55, 0.2],
  [7.1, 2.2],
  [5.15, 2.85],
];

const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _handGoal = new THREE.Vector3();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
const _samovarPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.35);

export class OkeyStage {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureBank;
  private callbacks: StageCallbacks;

  private venue: BuiltVenue | null = null;
  private activeVenueId: VenueId | null = null;
  private activeRackTheme: RackThemeId | null = null;

  private dynamicRoot = new THREE.Group();
  private rackGroup = new THREE.Group();
  private tilesGroup = new THREE.Group();
  private tableMeldsGroup = new THREE.Group();
  private discardsGroup = new THREE.Group();
  private centerStackGroup = new THREE.Group();
  private slotMarkersGroup = new THREE.Group();

  private playerRackMeshes = new Map<string, { mesh: THREE.Mesh; slot: number; tile: Tile }>();
  private rackSlotHitBoxes: THREE.Mesh[] = [];
  private centerDrawHitBox: THREE.Mesh | null = null;
  private sideDrawHitBox: THREE.Mesh | null = null;
  private discardZoneHitBox: THREE.Mesh | null = null;
  private meldHitBoxes: { mesh: THREE.Mesh; meldId: string }[] = [];

  // Visual felt zone rings so player clearly sees where to draw, take side tile, and discard
  private centerZoneRing: THREE.Mesh | null = null;
  private sideZoneRing: THREE.Mesh | null = null;
  private discardZoneRing: THREE.Mesh | null = null;
  private teaTargetRing: THREE.Mesh | null = null;

  private playerTea: TeaSetHandle | null = null;
  private opponentTeas: { seat: Exclude<PlayerSeat, 0>; handle: TeaSetHandle; pos: THREE.Vector3 }[] = [];
  private opponents: { seat: Exclude<PlayerSeat, 0>; handle: OpponentCharacterHandle }[] = [];
  private playerBody: PlayerBodyHandle | null = null;

  private samovar: SamovarHandle | null = null;
  private tespih: TespihHandle | null = null;
  private tespihInHand = false;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private selectedTileId: string | null = null;
  private highlightedDrawnTileId: string | null = null;
  private currentState: GameState | null = null;

  private draggingTile: {
    tile: Tile;
    fromSlot: number;
    mesh: THREE.Mesh;
    startX: number;
    startY: number;
    hasMoved: boolean;
    hoverSlot: number;
  } | null = null;
  private lastClickInfo: { tileId: string; time: number } | null = null;

  private draggingSamovar = false;
  private samovarPourAnim: {
    seat: PlayerSeat;
    targetPos: THREE.Vector3;
    elapsed: number;
    duration: number;
  } | null = null;

  private playerTeaAnim: {
    elapsed: number;
    duration: number;
  } | null = null;

  private handCarryAnim: {
    targetWorld: THREE.Vector3;
    elapsed: number;
    duration: number;
  } | null = null;

  private currentPreset: CameraPreset = 'masa';
  private desiredPreset: CameraPreset | null = 'masa';
  private rightHandPos = RIGHT_HAND_REST.clone();
  private leftHandPos = LEFT_HAND_REST.clone();
  private opponentSipDrained = new Set<Exclude<PlayerSeat, 0>>();
  private npcSamovarChoreo: {
    actorSeat: Exclude<PlayerSeat, 0>;
    queue: Exclude<PlayerSeat, 0>[];
    askedSeats: Set<Exclude<PlayerSeat, 0>>;
    thankedSeats: Set<Exclude<PlayerSeat, 0>>;
    stage: 'reach' | 'move_to_glass' | 'pour' | 'return_home';
    stageElapsed: number;
    pouredCurrent: boolean;
    samovarStartPos: THREE.Vector3;
  } | null = null;
  private cayciOrder: {
    phase:
      | 'player_callout'
      | 'cayci_thumbsup'
      | 'returning'
      | 'waiting_10s'
      | 'walking_to_player'
      | 'take_old'
      | 'place_new'
      | 'walking_back';
    phaseElapsed: number;
    orderedDrink: DrinkType;
    oldDrink: DrinkType;
    drinkName: string;
    waitRemaining: number;
    waypointIdx: number;
    calloutShown: boolean;
    calloutCleared: boolean;
    oldTakenToTray: boolean;
    newPickedFromTray: boolean;
    newDelivered: boolean;
  } | null = null;
  private lastHeadScreenPos: Record<Exclude<PlayerSeat, 0>, { x: number; y: number }> | null = null;
  private lastDrawnScreenPos: { x: number; y: number } | null = null;
  private fiftyLiraTex: THREE.CanvasTexture;
  private kid: NeighborhoodKidHandle | null = null;
  private kidEnabled = false;
  private kidSpawnTimer = 24;
  private cameraShakeTimer = 0;
  private lastKidBubble: { text: string; x: number; y: number } | null = null;
  private kidChoreo: {
    phase: 'approaching' | 'poking' | 'asking' | 'giving_money' | 'leaving_happy' | 'kicking_kid';
    phaseElapsed: number;
    nudgeSoundPlayed: boolean;
    pocketSoundPlayed: boolean;
    moneyGiven: boolean;
    kickImpactDone: boolean;
    calloutCleared: boolean;
    bubbleText: string | null;
    kidPos: THREE.Vector3;
    kidVel: THREE.Vector3;
    waypointIdx: number;
  } | null = null;
  private peddler: PeddlerHandle | null = null;
  private dessertPlatesGroup = new THREE.Group();
  private dessertPlates: THREE.Group[] = [];
  private peddlerEnabled = false;
  private peddlerSpawnTimer = 14;
  private lastPeddlerBubble: { text: string; x: number; y: number } | null = null;
  private peddlerChoreo: {
    phase: 'approaching' | 'asking' | 'treating' | 'declining' | 'leaving';
    phaseElapsed: number;
    pitchText: string;
    bubbleText: string | null;
    necatiReacted: boolean;
    pocketSoundPlayed: boolean;
    moneyGiven: boolean;
    platesPlaced: boolean;
    calloutCleared: boolean;
    peddlerPos: THREE.Vector3;
    waypointIdx: number;
  } | null = null;
  private tvMatchEnabled = false;
  private tvGoalTimer = 60;
  private tvGoalEventTimer = 0;
  private lastBgHeadPos: { idx: number; x: number; y: number }[] | null = null;
  private peekReveal: { seat: 1 | 3; indices: Set<number> } | null = null;
  private peekHighlightMeshes: THREE.Mesh[] = [];
  private peekChoreo: {
    targetSeat: 1 | 3;
    outcome: 'success' | 'caught';
    phase: 'leaning_in' | 'revealing' | 'caught';
    phaseElapsed: number;
    revealIndices: number[];
    resolvedFired: boolean;
  } | null = null;
  private cornerPropsRef: THREE.Group | null = null;
  private dessertPlatesEarned = false;
  private driver: DriverHandle | null = null;
  private thrownKeyMesh: THREE.Group | null = null;
  private carEnabled = false;
  private carSpawnTimer = 38;
  private lastCarDriverBubble: { text: string; x: number; y: number } | null = null;
  private carChoreo: {
    phase: 'approaching' | 'asking' | 'throwing_key' | 'leaving_happy' | 'self_parking';
    phaseElapsed: number;
    bubbleText: string | null;
    necatiReacted: boolean;
    hornPlayed: boolean;
    pocketSoundPlayed: boolean;
    keyLaunched: boolean;
    keyCaught: boolean;
    fadeStarted: boolean;
    fadeCleared: boolean;
    driverPos: THREE.Vector3;
    waypointIdx: number;
  } | null = null;
  private zabita: ZabitaHandle | null = null;
  private zabitaAlertLight: THREE.PointLight | null = null;
  private zabitaEnabled = false;
  private zabitaSpawnTimer = 56;
  private zabitaSealedTimer = 0;
  private tableClutterHidden = false;
  private tableClutterHideAmount = 0;
  private lastZabitaBubble: { text: string; x: number; y: number } | null = null;
  private lastCayciAlertBubble: { text: string; x: number; y: number } | null = null;
  private zabitaChoreo: {
    phase: 'warning' | 'inspecting' | 'leaving';
    phaseElapsed: number;
    countdownRemaining: number;
    lastHudSec: number;
    cleared: boolean;
    whistleBlown: boolean;
    penaltyApplied: boolean;
    propsRestored: boolean;
    zabitaBubbleText: string | null;
    cayciBubbleText: string | null;
    zabitaPos: THREE.Vector3;
    waypointIdx: number;
  } | null = null;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: StageCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.raycaster.layers.set(1);

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.textures = new ProceduralTextureBank();
    this.textures.setMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    this.fiftyLiraTex = this.textures.createFiftyLiraTexture();

    // First-person seated head-level camera with wide natural FOV so rack, hands, samovar, and opponents all fit
    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 120);
    this.camera.position.set(...CAMERA_PRESETS.masa.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    // Keep camera fixed at our seated head height (no drifting/orbiting behind chair)
    this.controls.enableRotate = false;
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.target.set(...CAMERA_PRESETS.masa.target);

    this.scene.add(this.dynamicRoot);
    this.dynamicRoot.add(
      this.rackGroup,
      this.slotMarkersGroup,
      this.tilesGroup,
      this.tableMeldsGroup,
      this.discardsGroup,
      this.centerStackGroup
    );

    this.buildInteractiveStaticTableProps();
    this.buildZoneIndicators();
    this.buildCharactersAndBody();
    this.bindEvents();
    this.startLoop();
  }

  private buildZoneIndicators() {
    const makeRing = (radius: number, color: number) => {
      const geo = new THREE.RingGeometry(radius - 0.05, radius, 28);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.y = 0.012;
      return m;
    };

    this.centerZoneRing = makeRing(0.58, 0xfbbf24);
    this.centerZoneRing.position.set(-1.05, 0.012, 0.35);
    this.dynamicRoot.add(this.centerZoneRing);

    this.sideZoneRing = makeRing(0.54, 0x34d399);
    this.sideZoneRing.position.set(-2.65, 0.012, 2.35);
    this.dynamicRoot.add(this.sideZoneRing);

    // Rectangular frame for Player Discard Corner (Taş Atma Alanı)
    const discardFrameGeo = new THREE.RingGeometry(0.45, 0.52, 4);
    discardFrameGeo.rotateX(-Math.PI / 2);
    discardFrameGeo.rotateY(Math.PI / 4);
    this.discardZoneRing = new THREE.Mesh(
      discardFrameGeo,
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    this.discardZoneRing.position.set(2.65, 0.012, 2.35);
    this.dynamicRoot.add(this.discardZoneRing);

    // Subtle ring around player's tea saucer when dragging samovar
    this.teaTargetRing = makeRing(0.48, 0xfbbf24);
    this.teaTargetRing.position.set(PLAYER_TEA_POS.x, 0.012, PLAYER_TEA_POS.z);
    this.teaTargetRing.visible = false;
    this.dynamicRoot.add(this.teaTargetRing);
  }

  private buildCharactersAndBody() {
    this.playerBody = createPlayerBodyAndHands(this.fiftyLiraTex);
    this.dynamicRoot.add(this.playerBody.group);

    this.kid = createNeighborhoodKid(this.fiftyLiraTex);
    this.kid.group.visible = false;
    this.dynamicRoot.add(this.kid.group);

    this.peddler = createStreetPeddler();
    this.peddler.group.visible = false;
    this.dynamicRoot.add(this.peddler.group);

    this.driver = createTruckDriver();
    this.driver.group.visible = false;
    this.dynamicRoot.add(this.driver.group);

    this.thrownKeyMesh = createCarKeyMesh();
    this.thrownKeyMesh.visible = false;
    this.thrownKeyMesh.scale.setScalar(1.35);
    this.dynamicRoot.add(this.thrownKeyMesh);

    this.zabita = createZabitaInspector();
    this.zabita.group.visible = false;
    this.dynamicRoot.add(this.zabita.group);

    this.zabitaAlertLight = new THREE.PointLight(0xef4444, 0, 28, 1.2);
    this.zabitaAlertLight.position.set(0, 4.2, -1);
    this.dynamicRoot.add(this.zabitaAlertLight);

    // 4 Halka Tatlısı dessert plates placed on table when player treats everyone
    const plateCoords: [number, number][] = [
      [3.45, 3.02],   // Seat 0: Player
      [4.15, -3.95],  // Seat 1: Necati Abi
      [-3.95, -3.45], // Seat 2: Semra Teyze
      [-3.35, 3.08],  // Seat 3: Esnaf Furkan
    ];
    this.dessertPlatesGroup.visible = false;
    plateCoords.forEach(([px, pz]) => {
      const plate = createDessertPlate();
      plate.position.set(px, 0, pz);
      this.dessertPlates.push(plate);
      this.dessertPlatesGroup.add(plate);
    });
    this.dynamicRoot.add(this.dessertPlatesGroup);

    const oppConfigs: { seat: Exclude<PlayerSeat, 0>; personaId: string; pos: [number, number, number]; rotY: number }[] = [
      { seat: 1, personaId: 'necati', pos: [5.55, 0.02, 0], rotY: -Math.PI / 2 },
      { seat: 2, personaId: 'semra', pos: [0, 0.02, -5.55], rotY: 0 },
      { seat: 3, personaId: 'furkan', pos: [-5.55, 0.02, 0], rotY: Math.PI / 2 },
    ];

    oppConfigs.forEach(({ seat, personaId, pos, rotY }) => {
      const char = createSeatedOpponent(personaId);
      char.group.position.set(...pos);
      char.group.rotation.y = rotY;
      char.group.scale.setScalar(1.22);
      this.opponents.push({ seat, handle: char });
      this.dynamicRoot.add(char.group);
    });
  }

  private buildInteractiveStaticTableProps() {
    const hitGeo = new THREE.BoxGeometry(0.39, 0.56, 0.28);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const markerGeo = new THREE.PlaneGeometry(0.34, 0.04);
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.0 });

    for (let i = 0; i < 28; i++) {
      const pos = this.getRackSlotWorldPos(i);
      const box = new THREE.Mesh(hitGeo, hitMat);
      box.position.copy(pos);
      box.userData.rackSlot = i;
      box.layers.enable(1);
      this.rackSlotHitBoxes.push(box);
      this.dynamicRoot.add(box);

      const marker = new THREE.Mesh(markerGeo, markerMat.clone());
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(pos.x, pos.y - 0.19, pos.z + 0.09);
      marker.userData.slotMarker = i;
      this.slotMarkersGroup.add(marker);
    }

    this.discardZoneHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.5, 1.3),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.discardZoneHitBox.position.set(2.65, 0.25, 2.35);
    this.discardZoneHitBox.layers.enable(1);
    this.dynamicRoot.add(this.discardZoneHitBox);

    this.sideDrawHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.6, 1.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.sideDrawHitBox.position.set(-2.65, 0.25, 2.35);
    this.sideDrawHitBox.layers.enable(1);
    this.dynamicRoot.add(this.sideDrawHitBox);

    this.centerDrawHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.9, 1.3),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.centerDrawHitBox.position.set(-1.05, 0.35, 0.35);
    this.centerDrawHitBox.layers.enable(1);
    this.dynamicRoot.add(this.centerDrawHitBox);

    this.samovar = createTabletopSamovar();
    this.samovar.group.position.copy(SAMOVAR_HOME);
    this.dynamicRoot.add(this.samovar.group);

    this.playerTea = createTeaSet(this.isSoftwareGl);
    this.playerTea.group.position.copy(PLAYER_TEA_POS);
    this.dynamicRoot.add(this.playerTea.group);

    const oppTeaConfigs: { seat: Exclude<PlayerSeat, 0>; pos: THREE.Vector3 }[] = [
      { seat: 1, pos: new THREE.Vector3(4.15, 0, -3.15) },
      { seat: 2, pos: new THREE.Vector3(-3.3, 0, -4.1) },
      { seat: 3, pos: new THREE.Vector3(-4.15, 0, 3.05) },
    ];
    oppTeaConfigs.forEach(({ seat, pos }) => {
      const tea = createTeaSet(this.isSoftwareGl);
      tea.group.position.copy(pos);
      this.opponentTeas.push({ seat, handle: tea, pos });
      this.dynamicRoot.add(tea.group);
    });

    this.tespih = createTespihGroup();
    this.tespih.group.position.copy(TESPIH_HOME);
    this.tespih.group.rotation.y = 0.28;
    this.dynamicRoot.add(this.tespih.group);
  }

  private getRackSlotWorldPos(slot: number): THREE.Vector3 {
    const row = Math.floor(slot / 14);
    const col = slot % 14;
    const x = (col - 6.5) * 0.405;
    const y = row === 0 ? 0.67 : 0.35;
    const z = row === 0 ? 3.52 : 3.82;
    return new THREE.Vector3(x, y, z);
  }

  public setCameraPreset(preset: CameraPreset) {
    this.currentPreset = preset;
    if (
      !this.cayciOrder ||
      (this.cayciOrder.phase !== 'player_callout' && this.cayciOrder.phase !== 'cayci_thumbsup')
    ) {
      this.desiredPreset = preset;
    }
  }

  public setSelectedTile(tileId: string | null) {
    this.selectedTileId = tileId;
    this.refreshSelectionVisuals();
  }

  public setHighlightedDrawnTile(tileId: string | null) {
    this.highlightedDrawnTileId = tileId;
    if (!tileId && this.lastDrawnScreenPos !== null) {
      this.lastDrawnScreenPos = null;
      this.callbacks.onDrawnTilePos?.(null);
    }
    this.refreshSelectionVisuals();
  }

  public startCayciOrderSequence(drink: DrinkType, drinkName: string) {
    this.callbacks.onPlayerCallout?.(null);
    const oldDrink = this.playerTea?.getDrinkType() ?? 'tea';
    if (this.venue?.cayci) {
      const c = this.venue.cayci;
      c.root.position.copy(c.homePos);
      c.root.rotation.y = c.homeRotY;
      c.trayGroup.visible = false;
      c.trayOldSet.group.visible = false;
      c.trayNewSet.group.visible = true;
      c.leftLeg.rotation.x = 0;
      c.rightLeg.rotation.x = 0;
    }
    if (this.playerTea) {
      this.playerTea.glassGroup.visible = true;
      this.playerTea.glassGroup.position.set(0, 0, 0);
      this.playerTea.glassGroup.rotation.set(0, 0, 0);
    }
    this.playerTeaAnim = null;
    this.handCarryAnim = null;
    this.desiredPreset = null;
    this.cayciOrder = {
      phase: 'player_callout',
      phaseElapsed: 0,
      orderedDrink: drink,
      oldDrink,
      drinkName,
      waitRemaining: 10.0,
      waypointIdx: 0,
      calloutShown: false,
      calloutCleared: false,
      oldTakenToTray: false,
      newPickedFromTray: false,
      newDelivered: false,
    };
  }

  public setKidEncounterEnabled(enabled: boolean) {
    if (this.kidEnabled === enabled) return;
    this.kidEnabled = enabled;
    if (!enabled) {
      this.kidChoreo = null;
      if (this.kid) {
        this.kid.group.visible = false;
        this.kid.group.rotation.set(0, 0, 0);
        this.kid.kidMoneyMesh.visible = false;
      }
      if (this.playerBody) {
        this.playerBody.handMoneyMesh.visible = false;
        this.playerBody.kickLegGroup.visible = false;
        this.playerBody.chest.position.set(0, -0.8, 6.65);
      }
      if (this.tespih) {
        this.tespih.beadsGroup.visible = true;
      }
      this.lastKidBubble = null;
      this.callbacks.onKidAskingChange?.(false);
      this.callbacks.onKidBubble?.(null);
      this.callbacks.onPlayerCallout?.(null);
    } else {
      this.kidSpawnTimer = 22 + Math.random() * 12;
    }
  }

  public resolveKidEncounter(choice: 'pay' | 'kick') {
    if (!this.kidChoreo || this.kidChoreo.phase !== 'asking') return;
    this.callbacks.onKidAskingChange?.(false);
    this.kidChoreo.phaseElapsed = 0;
    if (choice === 'pay') {
      this.kidChoreo.phase = 'giving_money';
      this.kidChoreo.pocketSoundPlayed = false;
      this.kidChoreo.moneyGiven = false;
      this.kidChoreo.bubbleText = null;
    } else {
      this.kidChoreo.phase = 'kicking_kid';
      this.kidChoreo.kickImpactDone = false;
      this.kidChoreo.calloutCleared = false;
      this.kidChoreo.bubbleText = "N'oluyo abi?!";
      this.callbacks.onPlayerCallout?.('Hadi yaylan bakalım ufaklık!');
    }
  }

  public setPeddlerEncounterEnabled(enabled: boolean) {
    if (this.peddlerEnabled === enabled) return;
    this.peddlerEnabled = enabled;
    if (!enabled) {
      this.peddlerChoreo = null;
      if (this.peddler) {
        this.peddler.group.visible = false;
        this.peddler.traySweetsGroup.visible = true;
      }
      this.dessertPlatesEarned = false;
      this.dessertPlatesGroup.visible = false;
      this.lastPeddlerBubble = null;
      this.callbacks.onPeddlerBusyChange?.(false);
      this.callbacks.onPeddlerAskingChange?.(false);
      this.callbacks.onPeddlerBubble?.(null);
      this.callbacks.onPlayerCallout?.(null);
    } else {
      this.peddlerSpawnTimer = 14 + Math.random() * 10;
    }
  }

  public resolvePeddlerEncounter(choice: 'treat' | 'decline') {
    if (!this.peddlerChoreo || this.peddlerChoreo.phase !== 'asking') return;
    this.callbacks.onPeddlerAskingChange?.(false);
    this.peddlerChoreo.phaseElapsed = 0;
    if (choice === 'treat') {
      this.peddlerChoreo.phase = 'treating';
      this.peddlerChoreo.pocketSoundPlayed = false;
      this.peddlerChoreo.moneyGiven = false;
      this.peddlerChoreo.platesPlaced = false;
      this.peddlerChoreo.bubbleText = null;
    } else {
      this.peddlerChoreo.phase = 'declining';
      this.peddlerChoreo.calloutCleared = false;
      this.peddlerChoreo.bubbleText = 'Eyvallah abi, kolay gelsin.';
      this.callbacks.onPlayerCallout?.('Gerek yok kardeşim, sağ olasın.');
    }
  }

  public setTvMatchEnabled(enabled: boolean) {
    this.tvMatchEnabled = enabled;
    if (!enabled) {
      this.tvGoalEventTimer = 0;
      this.lastBgHeadPos = null;
      this.callbacks.onBgHeadPositions?.([]);
    } else {
      this.tvGoalTimer = 58 + Math.random() * 48;
    }
  }

  public startPeekOpponent(): boolean {
    if (
      this.peekChoreo ||
      this.kidChoreo ||
      this.peddlerChoreo ||
      this.carChoreo ||
      this.zabitaChoreo ||
      this.cayciOrder ||
      !this.currentState ||
      this.currentState.currentTurn === 0 ||
      (this.currentState.phase !== 'DRAW_PHASE' && this.currentState.phase !== 'ACTION_PHASE')
    ) {
      return false;
    }

    const p1Count = this.currentState.players[1].hand.length;
    const p3Count = this.currentState.players[3].hand.length;
    if (p1Count === 0 && p3Count === 0) return false;

    let targetSeat: 1 | 3;
    if (p1Count < 2 && p3Count >= 2) targetSeat = 3;
    else if (p3Count < 2 && p1Count >= 2) targetSeat = 1;
    else targetSeat = Math.random() < 0.5 ? 1 : 3;

    const handLen = Math.min(this.currentState.players[targetSeat].hand.length, 24);
    const poolCount = Math.min(12, handLen);
    const indicesPool = Array.from({ length: poolCount > 1 ? poolCount : handLen }, (_, i) => i);
    const revealIndices: number[] = [];
    while (revealIndices.length < Math.min(2, handLen) && indicesPool.length > 0) {
      const pick = Math.floor(Math.random() * indicesPool.length);
      revealIndices.push(indicesPool.splice(pick, 1)[0]);
    }

    const outcome: 'success' | 'caught' = Math.random() < 0.6 ? 'success' : 'caught';
    this.peekChoreo = {
      targetSeat,
      outcome,
      phase: 'leaning_in',
      phaseElapsed: 0,
      revealIndices,
      resolvedFired: false,
    };
    this.callbacks.onPeekBusyChange?.(true);
    return true;
  }

  public setCarEncounterEnabled(enabled: boolean) {
    if (this.carEnabled === enabled) return;
    this.carEnabled = enabled;
    if (!enabled) {
      this.carChoreo = null;
      if (this.driver) {
        this.driver.group.visible = false;
        this.driver.caughtKeyGroup.visible = false;
      }
      if (this.thrownKeyMesh) this.thrownKeyMesh.visible = false;
      if (this.playerBody) {
        this.playerBody.handKeyGroup.visible = false;
        this.playerBody.chest.position.set(0, -0.8, 6.65);
      }
      this.lastCarDriverBubble = null;
      this.callbacks.onCarBusyChange?.(false);
      this.callbacks.onCarAskingChange?.(false);
      this.callbacks.onCarDriverBubble?.(null);
      this.callbacks.onCarFadeOverlay?.({ visible: false });
    } else {
      this.carSpawnTimer = 34 + Math.random() * 18;
    }
  }

  public resolveCarEncounter(choice: 'throw' | 'park') {
    if (!this.carChoreo || this.carChoreo.phase !== 'asking') return;
    this.callbacks.onCarAskingChange?.(false);
    this.carChoreo.phaseElapsed = 0;
    if (choice === 'throw') {
      this.carChoreo.phase = 'throwing_key';
      this.carChoreo.pocketSoundPlayed = false;
      this.carChoreo.keyLaunched = false;
      this.carChoreo.keyCaught = false;
      this.carChoreo.bubbleText = null;
    } else {
      this.carChoreo.phase = 'self_parking';
      this.carChoreo.fadeStarted = false;
      this.carChoreo.fadeCleared = false;
      this.carChoreo.bubbleText = null;
      if (this.driver) this.driver.group.visible = false;
      this.lastCarDriverBubble = null;
      this.callbacks.onCarDriverBubble?.(null);
      // Allow game turns to keep flowing naturally while player steps outside to park
      this.callbacks.onCarBusyChange?.(false);
    }
  }

  public setZabitaEncounterEnabled(enabled: boolean) {
    if (this.zabitaEnabled === enabled) return;
    this.zabitaEnabled = enabled;
    if (!enabled) {
      this.zabitaChoreo = null;
      this.zabitaSealedTimer = 0;
      this.tableClutterHidden = false;
      this.tableClutterHideAmount = 0;
      this.restoreTableClutterImmediate();
      if (this.zabita) this.zabita.group.visible = false;
      if (this.zabitaAlertLight) this.zabitaAlertLight.intensity = 0;
      this.opponents.forEach(({ handle }) => {
        handle.openNewspaper.visible = false;
      });
      this.venue?.bgPlayers.forEach((bg) => {
        bg.openNewspaper.visible = false;
      });
      this.lastZabitaBubble = null;
      this.lastCayciAlertBubble = null;
      this.callbacks.onZabitaBusyChange?.(false);
      this.callbacks.onZabitaBubble?.(null);
      this.callbacks.onCayciAlertBubble?.(null);
      this.callbacks.onZabitaStateChange?.({
        active: false,
        countdownSec: 0,
        cleared: false,
        sealedFlash: false,
      });
    } else {
      this.zabitaSpawnTimer = 52 + Math.random() * 24;
    }
  }

  public triggerZabitaClearTable() {
    const zc = this.zabitaChoreo;
    if (!zc || zc.phase !== 'warning' || zc.cleared) return;
    zc.cleared = true;
    this.tableClutterHidden = true;
    this.callbacks.onZabitaSound?.('whoosh');
    this.callbacks.onZabitaStateChange?.({
      active: true,
      countdownSec: 0,
      cleared: true,
      sealedFlash: this.zabitaSealedTimer > 0,
    });
  }

  private restoreTableClutterImmediate() {
    if (this.playerTea) {
      this.playerTea.group.position.y = PLAYER_TEA_POS.y;
      this.playerTea.group.visible = true;
    }
    this.opponentTeas.forEach(({ handle, pos }) => {
      handle.group.position.y = pos.y;
      handle.group.visible = true;
    });
    if (this.samovar) {
      this.samovar.group.position.y = SAMOVAR_HOME.y;
      this.samovar.group.visible = true;
    }
    if (this.cornerPropsRef) {
      this.cornerPropsRef.position.y = 0;
      this.cornerPropsRef.visible = true;
    }
    this.dessertPlatesGroup.position.y = 0;
    this.dessertPlatesGroup.visible = this.dessertPlatesEarned;
  }

  public triggerCayciServe() {
    if (this.venue?.cayci) {
      this.venue.cayci.waveTimer = 2.6;
    }
  }

  public triggerPlayerTeaDrink() {
    if (!this.playerTeaAnim) {
      this.playerTeaAnim = { elapsed: 0, duration: 1.9 };
    }
  }

  public triggerOpponentActionAnim(seat: Exclude<PlayerSeat, 0>, actionType: OpponentActionAnim) {
    const found = this.opponents.find((o) => o.seat === seat);
    if (!found) return;
    found.handle.actionType = actionType;
    found.handle.actionPhase = 0.001;
  }

  public triggerOpponentTalk(seat: Exclude<PlayerSeat, 0>, durationSec = 2.8) {
    const found = this.opponents.find((o) => o.seat === seat);
    if (!found) return;
    found.handle.talkTimer = durationSec;
    found.handle.talkElapsed = 0;
  }

  public setTespihInHand(inHand: boolean) {
    this.tespihInHand = inHand;
    if (!this.tespih || !this.playerBody) return;
    if (inHand) {
      this.playerBody.handTespihAnchor.add(this.tespih.beadsGroup);
      this.tespih.beadsGroup.position.set(0, -0.05, 0);
      this.tespih.beadsGroup.rotation.set(Math.PI / 2 - 0.3, 0.2, 0.35);
      this.tespih.beadsGroup.scale.setScalar(0.85);
    } else {
      this.tespih.group.add(this.tespih.beadsGroup);
      this.tespih.beadsGroup.position.set(0, 0, 0);
      this.tespih.beadsGroup.rotation.set(0, 0, 0);
      this.tespih.beadsGroup.scale.setScalar(1);
    }
  }

  public triggerHandMoveToSlot(slot: number) {
    const pos = this.getRackSlotWorldPos(slot);
    this.handCarryAnim = {
      targetWorld: pos.clone(),
      elapsed: 0,
      duration: 0.38,
    };
  }

  public triggerHandMoveToDiscard() {
    this.handCarryAnim = {
      targetWorld: new THREE.Vector3(2.65, 0.35, 2.35),
      elapsed: 0,
      duration: 0.44,
    };
  }

  public syncState(state: GameState) {
    this.currentState = state;

    if (this.activeVenueId !== state.config.venueId || this.activeRackTheme !== state.config.rackThemeId) {
      this.rebuildEnvironment(state.config.venueId, state.config.rackThemeId);
    }

    if (this.playerTea) {
      this.playerTea.setLevel(state.players[0].teaLevel);
    }
    this.opponentTeas.forEach(({ seat, handle }) => {
      handle.setLevel(state.players[seat]?.teaLevel ?? 80);
    });

    this.rebuildCenterStack(state);
    this.rebuildAllRackTiles(state);
    this.rebuildDiscardPiles(state);
    this.rebuildTableMelds(state);
  }

  private rebuildEnvironment(venueId: VenueId, rackThemeId: RackThemeId) {
    if (this.venue) {
      this.venue.dispose();
    }
    this.venue = buildVenueEnvironment(this.scene, venueId, rackThemeId, this.textures, this.isSoftwareGl);
    this.activeVenueId = venueId;
    this.activeRackTheme = rackThemeId;

    while (this.rackGroup.children.length > 0) {
      this.rackGroup.remove(this.rackGroup.children[0]);
    }
    const theme = RACK_THEMES[rackThemeId];

    const pRack = createWoodenRack(theme.woodHex, this.textures, true);
    pRack.position.set(0, 0, 3.68);
    this.rackGroup.add(pRack);

    const rRack = createWoodenRack(theme.woodHex, this.textures, false);
    rRack.position.set(3.85, 0, 0);
    rRack.rotation.y = Math.PI / 2;
    this.rackGroup.add(rRack);

    const nRack = createWoodenRack(theme.woodHex, this.textures, false);
    nRack.position.set(0, 0, -3.85);
    nRack.rotation.y = Math.PI;
    this.rackGroup.add(nRack);

    const lRack = createWoodenRack(theme.woodHex, this.textures, false);
    lRack.position.set(-3.85, 0, 0);
    lRack.rotation.y = -Math.PI / 2;
    this.rackGroup.add(lRack);

    // Place corner props cleanly in open top-right corner clear of all racks & discard zones
    const cornerProps = createVenueCornerProps(venueId);
    cornerProps.position.set(3.35, 0, -4.1);
    this.cornerPropsRef = cornerProps;
    this.rackGroup.add(cornerProps);
  }

  private rebuildCenterStack(state: GameState) {
    while (this.centerStackGroup.children.length > 0) {
      this.centerStackGroup.remove(this.centerStackGroup.children[0]);
    }

    const indMesh = createTileMesh(state.indicatorTile, true, false, this.textures);
    indMesh.rotation.x = -Math.PI / 2;
    indMesh.position.set(1.05, 0.16, 0.35);
    this.centerStackGroup.add(indMesh);

    const count = state.centerDeck.length;
    const stacksToShow = Math.min(5, Math.ceil(count / 5));
    for (let i = 0; i < stacksToShow; i++) {
      const tileMesh = createTileMesh(null, false, false, this.textures);
      tileMesh.rotation.x = -Math.PI / 2;
      tileMesh.position.set(-1.05 + (i % 2) * 0.04, 0.08 + i * 0.125, 0.35);
      this.centerStackGroup.add(tileMesh);
    }
  }

  private rebuildAllRackTiles(state: GameState) {
    while (this.tilesGroup.children.length > 0) {
      this.tilesGroup.remove(this.tilesGroup.children[0]);
    }
    this.playerRackMeshes.clear();

    const p0 = state.players[0];
    p0.rackSlots.forEach((tile, slot) => {
      if (!tile) return;
      const isOkey = isOkeyTile(tile, state.okeyDef);
      const mesh = createTileMesh(tile, true, isOkey, this.textures);
      const pos = this.getRackSlotWorldPos(slot);
      mesh.position.copy(pos);
      mesh.rotation.x = -0.18;
      mesh.userData.tileId = tile.id;
      mesh.userData.rackSlot = slot;
      mesh.layers.enable(1);

      this.playerRackMeshes.set(tile.id, { mesh, slot, tile });
      this.tilesGroup.add(mesh);
    });

    const aiConfigs: { seat: PlayerSeat; origin: [number, number, number]; rotY: number }[] = [
      { seat: 1, origin: [3.85, 0.42, 0], rotY: Math.PI / 2 },
      { seat: 2, origin: [0, 0.42, -3.85], rotY: Math.PI },
      { seat: 3, origin: [-3.85, 0.42, 0], rotY: -Math.PI / 2 },
    ];

    this.peekHighlightMeshes = [];
    aiConfigs.forEach(({ seat, origin, rotY }) => {
      const hand = state.players[seat].hand;
      const handCount = hand.length;
      const group = new THREE.Group();
      group.position.set(...origin);
      group.rotation.y = rotY;
      for (let i = 0; i < Math.min(handCount, 24); i++) {
        const row = i < 12 ? 0 : 1;
        const col = i < 12 ? i : i - 12;
        const isPeeked =
          this.peekReveal !== null &&
          this.peekReveal.seat === seat &&
          this.peekReveal.indices.has(i);
        if (isPeeked) {
          const tile = hand[i];
          const isOkey = isOkeyTile(tile, state.okeyDef);
          const mesh = createTileMesh(tile, true, isOkey, this.textures);
          mesh.position.set((col - 5.5) * 0.38, (row === 0 ? 0.25 : -0.05) + 0.14, row === 0 ? -0.14 : 0.14);
          mesh.rotation.x = -0.18;
          const frontMat = (mesh.material as THREE.MeshStandardMaterial[])[0];
          if (frontMat) {
            frontMat.emissive.setHex(0xfbbf24);
            frontMat.emissiveIntensity = 0.72;
          }
          this.peekHighlightMeshes.push(mesh);
          group.add(mesh);
        } else {
          const mesh = createTileMesh(null, false, false, this.textures);
          mesh.position.set((col - 5.5) * 0.38, row === 0 ? 0.25 : -0.05, row === 0 ? -0.14 : 0.14);
          mesh.rotation.x = -0.18;
          group.add(mesh);
        }
      }
      this.tilesGroup.add(group);
    });

    this.refreshSelectionVisuals();
  }

  private rebuildDiscardPiles(state: GameState) {
    while (this.discardsGroup.children.length > 0) {
      this.discardsGroup.remove(this.discardsGroup.children[0]);
    }

    // Place all 4 discard piles squarely on the open green felt inside the corners (never intersecting any rack)
    const discardCoords: Record<PlayerSeat, [number, number]> = {
      0: [2.65, 2.35],
      1: [2.75, -2.65],
      2: [-2.75, -2.65],
      3: [-2.65, 2.35],
    };

    ([0, 1, 2, 3] as PlayerSeat[]).forEach((seat) => {
      const pile = state.players[seat].discardPile;
      if (pile.length === 0) return;
      const [dx, dz] = discardCoords[seat];
      const showCount = Math.min(3, pile.length);
      const start = pile.length - showCount;

      for (let i = 0; i < showCount; i++) {
        const tile = pile[start + i];
        const isTop = i === showCount - 1;
        const isOkey = isOkeyTile(tile, state.okeyDef);
        const mesh = createTileMesh(tile, true, isOkey, this.textures);
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = isTop
          ? seat === 0
            ? 0
            : seat === 1
              ? Math.PI / 2
              : seat === 2
                ? Math.PI
                : -Math.PI / 2
          : 0.08 * i;
        mesh.position.set(dx + i * 0.015, 0.08 + i * 0.125, dz - i * 0.015);
        this.discardsGroup.add(mesh);
      }
    });
  }

  private rebuildTableMelds(state: GameState) {
    while (this.tableMeldsGroup.children.length > 0) {
      this.tableMeldsGroup.remove(this.tableMeldsGroup.children[0]);
    }
    this.meldHitBoxes = [];

    if (state.tableMelds.length === 0) return;

    let cursorX = -2.35;
    let cursorZ = -2.05;
    const rowStepZ = 0.62;
    const tileStepX = 0.35;

    for (const meld of state.tableMelds) {
      const meldWidth = meld.tiles.length * tileStepX;
      if (cursorX + meldWidth > 2.35) {
        cursorX = -2.35;
        cursorZ += rowStepZ;
      }

      if (cursorZ > -1.05 && cursorZ < 0.78 && cursorX < 1.55 && cursorX + meldWidth > -1.55) {
        cursorX = 1.65;
        if (cursorX + meldWidth > 2.35) {
          cursorX = -2.35;
          cursorZ += rowStepZ;
        }
      }

      const meldGroup = new THREE.Group();
      meldGroup.position.set(cursorX, 0.08, cursorZ);

      meld.tiles.forEach((t, idx) => {
        const isOkey = isOkeyTile(t, state.okeyDef);
        const mesh = createTileMesh(t, true, isOkey, this.textures);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(idx * tileStepX + tileStepX / 2, 0, 0);
        meldGroup.add(mesh);
      });

      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(meldWidth + 0.16, 0.28, 0.54),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.set(meldWidth / 2, 0.05, 0);
      hitBox.userData.meldId = meld.id;
      hitBox.layers.enable(1);
      this.meldHitBoxes.push({ mesh: hitBox, meldId: meld.id });
      meldGroup.add(hitBox);

      this.tableMeldsGroup.add(meldGroup);
      cursorX += meldWidth + 0.28;
    }
  }

  private refreshSelectionVisuals() {
    this.playerRackMeshes.forEach(({ mesh, slot, tile }) => {
      const basePos = this.getRackSlotWorldPos(slot);
      const isSelected = tile.id === this.selectedTileId;
      const isFreshDrawn = tile.id === this.highlightedDrawnTileId;
      if (!this.draggingTile || this.draggingTile.tile.id !== tile.id) {
        mesh.position.set(basePos.x, basePos.y + (isSelected ? 0.16 : 0), basePos.z + (isSelected ? -0.05 : 0));
      }
      const frontMat = (mesh.material as THREE.MeshStandardMaterial[])[0];
      if (frontMat) {
        const isOkey = this.currentState ? isOkeyTile(tile, this.currentState.okeyDef) : false;
        frontMat.emissive.setHex(
          isSelected ? 0xd97706 : isFreshDrawn ? 0x0284c7 : isOkey ? 0x9a5b13 : 0x000000
        );
        frontMat.emissiveIntensity = isSelected ? 0.45 : isFreshDrawn ? 0.28 : isOkey ? 0.14 : 0;
      }
    });
  }

  private updatePointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private bindEvents() {
    const canvas = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      this.updatePointer(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);

      // 1. Player Rack Tiles
      const rackMeshes = Array.from(this.playerRackMeshes.values()).map((v) => v.mesh);
      const tileHits = this.raycaster.intersectObjects(rackMeshes, false);
      if (tileHits.length > 0) {
        const hitMesh = tileHits[0].object as THREE.Mesh;
        const tileId = hitMesh.userData.tileId as string;
        const entry = this.playerRackMeshes.get(tileId);
        if (entry) {
          this.callbacks.onTouchTile?.(tileId);
          this.draggingTile = {
            tile: entry.tile,
            fromSlot: entry.slot,
            mesh: entry.mesh,
            startX: e.clientX,
            startY: e.clientY,
            hasMoved: false,
            hoverSlot: entry.slot,
          };
          return;
        }
      }

      // 2. Central Copper Samovar (Pick up & drag to pour tea!)
      if (this.samovar && !this.samovarPourAnim) {
        const samHits = this.raycaster.intersectObject(this.samovar.hitProxy, false);
        if (samHits.length > 0) {
          this.draggingSamovar = true;
          return;
        }
      }

      // 3. Player Tea Glass
      if (this.playerTea) {
        const teaHits = this.raycaster.intersectObject(this.playerTea.hitProxy, false);
        if (teaHits.length > 0) {
          this.callbacks.onDrinkTea();
          return;
        }
      }

      // 4. Tespih
      if (this.tespih) {
        const tespihHits = this.raycaster.intersectObject(this.tespih.hitProxy, false);
        if (tespihHits.length > 0) {
          if (!this.tespihInHand) {
            this.setTespihInHand(true);
            this.callbacks.onToggleTespih(true);
            this.callbacks.onPlayTespih();
          } else {
            this.setTespihInHand(false);
            this.callbacks.onToggleTespih(false);
          }
          return;
        }
      }

      // 5. Table Melds (İşleme)
      if (this.selectedTileId && this.meldHitBoxes.length > 0) {
        const meldHits = this.raycaster.intersectObjects(
          this.meldHitBoxes.map((m) => m.mesh),
          false
        );
        if (meldHits.length > 0) {
          const meldId = meldHits[0].object.userData.meldId as string;
          this.callbacks.onExtendMeld(meldId);
          return;
        }
      }

      // 6. Center Deck Draw
      if (this.centerDrawHitBox) {
        const centerHits = this.raycaster.intersectObject(this.centerDrawHitBox, false);
        if (centerHits.length > 0) {
          this.callbacks.onDrawCenter();
          return;
        }
      }

      // 7. Side Draw
      if (this.sideDrawHitBox) {
        const sideHits = this.raycaster.intersectObject(this.sideDrawHitBox, false);
        if (sideHits.length > 0) {
          this.callbacks.onDrawSide();
          return;
        }
      }

      // 8. Discard Zone if tile selected
      if (this.selectedTileId && this.discardZoneHitBox) {
        const discHits = this.raycaster.intersectObject(this.discardZoneHitBox, false);
        if (discHits.length > 0) {
          const id = this.selectedTileId;
          this.triggerHandMoveToDiscard();
          this.callbacks.onSelectTile(null);
          this.callbacks.onDiscardTile(id);
          return;
        }
      }

      // 9. Table wood knock when waiting for AI
      if (this.venue && this.currentState && this.currentState.currentTurn !== 0) {
        const tableHits = this.raycaster.intersectObject(this.venue.tableHitPlane, false);
        if (tableHits.length > 0) {
          this.callbacks.onKnockTable();
          return;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.draggingSamovar && this.samovar) {
        this.updatePointer(e);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        if (this.raycaster.ray.intersectPlane(_samovarPlane, _vec3)) {
          this.samovar.group.position.set(
            THREE.MathUtils.clamp(_vec3.x, -4.4, 4.4),
            0.55,
            THREE.MathUtils.clamp(_vec3.z, -4.4, 4.4)
          );
        }
        return;
      }

      if (!this.draggingTile) return;
      const dist = Math.hypot(e.clientX - this.draggingTile.startX, e.clientY - this.draggingTile.startY);
      if (dist > 6) {
        this.draggingTile.hasMoved = true;
      }
      if (!this.draggingTile.hasMoved) return;

      this.updatePointer(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);

      if (this.raycaster.ray.intersectPlane(_dragPlane, _vec3)) {
        const clampedZ = THREE.MathUtils.clamp(_vec3.z, 1.4, 4.3);
        this.draggingTile.mesh.position.set(_vec3.x, 0.95, clampedZ);
      }

      const slotHits = this.raycaster.intersectObjects(this.rackSlotHitBoxes, false);
      if (slotHits.length > 0) {
        const slot = slotHits[0].object.userData.rackSlot as number;
        this.draggingTile.hoverSlot = slot;
        this.highlightSlotMarker(slot);
      } else {
        this.highlightSlotMarker(-1);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (this.draggingSamovar && this.samovar) {
        this.draggingSamovar = false;
        const pos = this.samovar.group.position;

        let targetSeat: PlayerSeat | null = null;
        let targetPos = PLAYER_TEA_POS;
        if (pos.distanceTo(PLAYER_TEA_POS) < 1.35) {
          targetSeat = 0;
          targetPos = PLAYER_TEA_POS;
        } else {
          for (const opp of this.opponentTeas) {
            if (pos.distanceTo(opp.pos) < 1.35) {
              targetSeat = opp.seat;
              targetPos = opp.pos;
              break;
            }
          }
        }

        if (targetSeat !== null) {
          this.samovarPourAnim = {
            seat: targetSeat,
            targetPos: targetPos.clone(),
            elapsed: 0,
            duration: 1.15,
          };
          this.callbacks.onRefillTea(targetSeat);
        }
        return;
      }

      if (!this.draggingTile) return;
      this.highlightSlotMarker(-1);

      const drag = this.draggingTile;
      this.draggingTile = null;

      if (!drag.hasMoved) {
        const now = performance.now();
        if (this.lastClickInfo && this.lastClickInfo.tileId === drag.tile.id && now - this.lastClickInfo.time < 340) {
          this.lastClickInfo = null;
          this.triggerHandMoveToDiscard();
          this.callbacks.onSelectTile(null);
          this.callbacks.onDiscardTile(drag.tile.id);
        } else {
          this.lastClickInfo = { tileId: drag.tile.id, time: now };
          const nextSel = this.selectedTileId === drag.tile.id ? null : drag.tile.id;
          this.callbacks.onSelectTile(nextSel);
        }
        return;
      }

      this.updatePointer(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);

      const slotHits = this.raycaster.intersectObjects(this.rackSlotHitBoxes, false);
      if (slotHits.length > 0) {
        const toSlot = slotHits[0].object.userData.rackSlot as number;
        if (toSlot !== drag.fromSlot) {
          this.triggerHandMoveToSlot(toSlot);
          this.callbacks.onMoveRackTile(drag.fromSlot, toSlot);
          return;
        }
      }

      this.refreshSelectionVisuals();
    };

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost?.();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);
    canvas.addEventListener('webglcontextlost', onContextLost);

    this.cleanupListeners = () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
    };
  }

  private cleanupListeners: () => void = () => {};

  private highlightSlotMarker(activeSlot: number) {
    this.slotMarkersGroup.children.forEach((child) => {
      const m = child as THREE.Mesh;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = m.userData.slotMarker === activeSlot ? 0.9 : 0.0;
    });
  }

  private updateZoneIndicators(elapsed: number) {
    const isHumanDraw = this.currentState?.currentTurn === 0 && this.currentState.phase === 'DRAW_PHASE';
    const isHumanAct = this.currentState?.currentTurn === 0 && this.currentState.phase === 'ACTION_PHASE';
    const hasLeftDiscard = (this.currentState?.players[3].discardPile.length ?? 0) > 0;
    const pulse = 0.4 + Math.sin(elapsed * 4.5) * 0.25;

    if (this.centerZoneRing) {
      (this.centerZoneRing.material as THREE.MeshBasicMaterial).opacity = isHumanDraw ? pulse + 0.2 : 0.14;
    }
    if (this.sideZoneRing) {
      (this.sideZoneRing.material as THREE.MeshBasicMaterial).opacity =
        isHumanDraw && hasLeftDiscard ? pulse + 0.25 : 0.1;
    }
    if (this.discardZoneRing) {
      (this.discardZoneRing.material as THREE.MeshBasicMaterial).opacity =
        isHumanAct && this.selectedTileId ? pulse + 0.25 : 0.16;
    }
    if (this.teaTargetRing) {
      this.teaTargetRing.visible = this.draggingSamovar;
      if (this.draggingSamovar) {
        (this.teaTargetRing.material as THREE.MeshBasicMaterial).opacity = pulse + 0.25;
      }
    }
  }

  private updateAnimations(delta: number, elapsed: number) {
    this.updateZoneIndicators(elapsed);

    // 1. Samovar Pouring / NPC Shared Pouring / Return-to-Home Animation
    if (this.samovar) {
      if (this.samovarPourAnim) {
        const anim = this.samovarPourAnim;
        anim.elapsed += delta;
        const p = Math.min(1, anim.elapsed / anim.duration);
        const pourX = anim.targetPos.x - 0.55;
        const pourZ = anim.targetPos.z - 0.15;
        this.samovar.group.position.x = THREE.MathUtils.damp(this.samovar.group.position.x, pourX, 12, delta);
        this.samovar.group.position.y = THREE.MathUtils.damp(this.samovar.group.position.y, 0.72, 12, delta);
        this.samovar.group.position.z = THREE.MathUtils.damp(this.samovar.group.position.z, pourZ, 12, delta);
        const tilt = p < 0.85 ? -0.35 : 0;
        this.samovar.bodyGroup.rotation.z = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.z, tilt, 10, delta);
        this.samovar.bodyGroup.rotation.x = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.x, 0, 10, delta);
        this.samovar.bodyGroup.rotation.y = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.y, 1.35, 10, delta);
        this.samovar.pourStream.visible = p > 0.14 && p < 0.85;

        if (p >= 1) {
          this.samovar.pourStream.visible = false;
          this.samovarPourAnim = null;
        }
      } else if (this.npcSamovarChoreo) {
        const ch = this.npcSamovarChoreo;
        ch.stageElapsed += delta;

        // Check if another opponent's tea ALSO ran out while samovar is in use
        this.opponents.forEach(({ seat: otherSeat }) => {
          if (
            otherSeat !== ch.actorSeat &&
            !ch.askedSeats.has(otherSeat) &&
            !ch.queue.includes(otherSeat) &&
            (this.currentState?.players[otherSeat]?.teaLevel ?? 100) <= 5
          ) {
            ch.askedSeats.add(otherSeat);
            ch.queue.push(otherSeat);
            this.callbacks.onOpponentAskTea?.(otherSeat, ch.actorSeat);
          }
        });

        const currentTargetSeat = ch.queue[0];
        const targetTeaEntry = currentTargetSeat
          ? this.opponentTeas.find((t) => t.seat === currentTargetSeat)
          : undefined;

        if (ch.stage === 'reach') {
          this.samovar.pourStream.visible = false;
          this.samovar.group.position.y = THREE.MathUtils.damp(this.samovar.group.position.y, 0.18, 8, delta);
          if (ch.stageElapsed >= 0.55) {
            ch.stage = 'move_to_glass';
            ch.stageElapsed = 0;
            ch.pouredCurrent = false;
            ch.samovarStartPos.copy(this.samovar.group.position);
          }
        } else if (ch.stage === 'move_to_glass' && targetTeaEntry) {
          this.samovar.pourStream.visible = false;
          const p = Math.min(1, ch.stageElapsed / 0.72);
          const smooth = p * p * (3 - 2 * p);
          const teaPos = targetTeaEntry.pos;
          const pourX = teaPos.x + (teaPos.x > 0 ? -0.52 : 0.52);
          const pourZ = teaPos.z + (teaPos.z > 0 ? -0.35 : 0.35);
          this.samovar.group.position.set(
            THREE.MathUtils.lerp(ch.samovarStartPos.x, pourX, smooth),
            THREE.MathUtils.lerp(ch.samovarStartPos.y, 0.68, smooth),
            THREE.MathUtils.lerp(ch.samovarStartPos.z, pourZ, smooth)
          );
          const aimY = Math.atan2(teaPos.x - pourX, teaPos.z - pourZ);
          this.samovar.bodyGroup.rotation.y = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.y, aimY, 9, delta);
          this.samovar.bodyGroup.rotation.x = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.x, 0, 9, delta);
          this.samovar.bodyGroup.rotation.z = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.z, 0, 9, delta);

          if (p >= 1) {
            ch.stage = 'pour';
            ch.stageElapsed = 0;
            ch.pouredCurrent = false;
          }
        } else if (ch.stage === 'pour' && targetTeaEntry) {
          const p = Math.min(1, ch.stageElapsed / 1.25);
          const teaPos = targetTeaEntry.pos;
          const aimY = Math.atan2(
            teaPos.x - this.samovar.group.position.x,
            teaPos.z - this.samovar.group.position.z
          );
          this.samovar.bodyGroup.rotation.y = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.y, aimY, 10, delta);
          this.samovar.bodyGroup.rotation.x = THREE.MathUtils.damp(
            this.samovar.bodyGroup.rotation.x,
            p < 0.85 ? 0.28 : 0,
            10,
            delta
          );
          this.samovar.pourStream.visible = p > 0.14 && p < 0.86;

          if (!ch.pouredCurrent && p >= 0.38) {
            ch.pouredCurrent = true;
            this.callbacks.onRefillTea(currentTargetSeat);
          }
          if (
            currentTargetSeat !== ch.actorSeat &&
            !ch.thankedSeats.has(currentTargetSeat) &&
            p >= 0.82
          ) {
            ch.thankedSeats.add(currentTargetSeat);
            this.callbacks.onOpponentThankTea?.(currentTargetSeat);
          }

          if (p >= 1) {
            this.samovar.pourStream.visible = false;
            ch.queue.shift();
            ch.samovarStartPos.copy(this.samovar.group.position);
            ch.stageElapsed = 0;
            if (ch.queue.length > 0) {
              ch.stage = 'move_to_glass';
              ch.pouredCurrent = false;
            } else {
              ch.stage = 'return_home';
            }
          }
        } else if (ch.stage === 'return_home') {
          this.samovar.pourStream.visible = false;
          const p = Math.min(1, ch.stageElapsed / 0.72);
          const smooth = p * p * (3 - 2 * p);
          this.samovar.group.position.set(
            THREE.MathUtils.lerp(ch.samovarStartPos.x, SAMOVAR_HOME.x, smooth),
            THREE.MathUtils.lerp(ch.samovarStartPos.y, SAMOVAR_HOME.y, smooth),
            THREE.MathUtils.lerp(ch.samovarStartPos.z, SAMOVAR_HOME.z, smooth)
          );
          this.samovar.bodyGroup.rotation.x = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.x, 0, 9, delta);
          this.samovar.bodyGroup.rotation.y = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.y, 0, 9, delta);
          this.samovar.bodyGroup.rotation.z = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.z, 0, 9, delta);

          if (p >= 1) {
            this.samovar.group.position.copy(SAMOVAR_HOME);
            this.npcSamovarChoreo = null;
          }
        }
      } else if (!this.draggingSamovar) {
        this.samovar.pourStream.visible = false;
        this.samovar.group.position.x = THREE.MathUtils.damp(this.samovar.group.position.x, SAMOVAR_HOME.x, 7, delta);
        this.samovar.group.position.y = THREE.MathUtils.damp(this.samovar.group.position.y, SAMOVAR_HOME.y, 7, delta);
        this.samovar.group.position.z = THREE.MathUtils.damp(this.samovar.group.position.z, SAMOVAR_HOME.z, 7, delta);
        this.samovar.bodyGroup.rotation.x = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.x, 0, 8, delta);
        this.samovar.bodyGroup.rotation.z = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.z, 0, 8, delta);
        this.samovar.bodyGroup.rotation.y = THREE.MathUtils.damp(this.samovar.bodyGroup.rotation.y, 0, 8, delta);
      }
    }

    // 2. First-Person Player Hands via 2-Bone IK Solver
    // Hidden completely below screen when idle; rises smoothly 1:1 when calling Çaycı or dragging tile/samovar/tea
    if (this.playerBody) {
      const callingCayci = Boolean(
        this.cayciOrder &&
          (this.cayciOrder.phase === 'player_callout' || this.cayciOrder.phase === 'cayci_thumbsup')
      );
      const wavingPeddler = this.peddlerChoreo?.phase === 'declining';
      let rightTargetInstant = false;
      const isRightActive = Boolean(
        this.draggingTile ||
          this.draggingSamovar ||
          this.playerTeaAnim ||
          this.handCarryAnim ||
          callingCayci ||
          wavingPeddler
      );

      if (wavingPeddler && this.peddlerChoreo) {
        const wave = Math.sin(this.peddlerChoreo.phaseElapsed * 14.5) * 0.28;
        _handGoal.set(-0.35 + wave, 1.55, 5.25);
      } else if (callingCayci) {
        const wave = this.cayciOrder?.phase === 'player_callout' ? Math.sin(elapsed * 6.2) * 0.08 : 0;
        _handGoal.set(-0.08, 1.95 + wave, 4.90);
      } else if (this.draggingTile) {
        const tp = this.draggingTile.mesh.position;
        _handGoal.set(tp.x + 0.04, tp.y + 0.14, tp.z + 0.12);
        rightTargetInstant = true;
      } else if (this.draggingSamovar && this.samovar) {
        const sp = this.samovar.group.position;
        _handGoal.set(sp.x + 0.42, sp.y + 0.82, sp.z + 0.08);
        rightTargetInstant = true;
      } else if (this.playerTeaAnim && this.playerTea) {
        const anim = this.playerTeaAnim;
        anim.elapsed += delta;
        const t = anim.elapsed / anim.duration;

        if (t < 0.25) {
          const k = t / 0.25;
          _handGoal.set(
            THREE.MathUtils.lerp(PLAYER_TEA_POS.x + 0.6, PLAYER_TEA_POS.x + 0.12, k),
            THREE.MathUtils.lerp(-0.9, 0.35, k),
            THREE.MathUtils.lerp(PLAYER_TEA_POS.z + 1.2, PLAYER_TEA_POS.z + 0.06, k)
          );
          this.playerTea.glassGroup.position.set(0, 0, 0);
          this.playerTea.glassGroup.rotation.set(0, 0, 0);
        } else if (t < 0.72) {
          const k = Math.min(1, (t - 0.25) / 0.25);
          const sipTilt = t > 0.42 && t < 0.65 ? Math.sin(((t - 0.42) / 0.23) * Math.PI) * 0.55 : 0;

          const gx = THREE.MathUtils.lerp(PLAYER_TEA_POS.x, 0.34, k);
          const gy = THREE.MathUtils.lerp(0, 3.35, k);
          const gz = THREE.MathUtils.lerp(PLAYER_TEA_POS.z, 7.1, k);
          this.playerTea.glassGroup.position.set(gx - PLAYER_TEA_POS.x, gy - PLAYER_TEA_POS.y, gz - PLAYER_TEA_POS.z);
          this.playerTea.glassGroup.rotation.x = sipTilt;

          _handGoal.set(gx + 0.12, gy + 0.22, gz + 0.08);
        } else if (t < 1.0) {
          const k = (t - 0.72) / 0.28;
          const gx = THREE.MathUtils.lerp(0.34, PLAYER_TEA_POS.x, k);
          const gy = THREE.MathUtils.lerp(3.35, 0, k);
          const gz = THREE.MathUtils.lerp(7.1, PLAYER_TEA_POS.z, k);
          this.playerTea.glassGroup.position.set(gx - PLAYER_TEA_POS.x, gy - PLAYER_TEA_POS.y, gz - PLAYER_TEA_POS.z);
          this.playerTea.glassGroup.rotation.x = THREE.MathUtils.lerp(0.25, 0, k);
          _handGoal.set(
            THREE.MathUtils.lerp(0.45, RIGHT_HAND_REST.x, k),
            THREE.MathUtils.lerp(3.2, RIGHT_HAND_REST.y, k),
            THREE.MathUtils.lerp(7.15, RIGHT_HAND_REST.z, k)
          );
        } else {
          this.playerTea.glassGroup.position.set(0, 0, 0);
          this.playerTea.glassGroup.rotation.set(0, 0, 0);
          this.playerTeaAnim = null;
          _handGoal.copy(RIGHT_HAND_REST);
        }
        rightTargetInstant = true;
      } else if (this.handCarryAnim) {
        const carry = this.handCarryAnim;
        carry.elapsed += delta;
        const p = Math.min(1, carry.elapsed / carry.duration);
        const arc = Math.sin(p * Math.PI);
        _handGoal.set(
          THREE.MathUtils.lerp(RIGHT_HAND_REST.x, carry.targetWorld.x, arc),
          THREE.MathUtils.lerp(RIGHT_HAND_REST.y, carry.targetWorld.y + 0.16, arc),
          THREE.MathUtils.lerp(RIGHT_HAND_REST.z, carry.targetWorld.z + 0.08, arc)
        );
        rightTargetInstant = true;
        if (p >= 1) this.handCarryAnim = null;
      } else {
        _handGoal.copy(RIGHT_HAND_REST);
      }

      if (rightTargetInstant) {
        this.rightHandPos.copy(_handGoal);
      } else {
        this.rightHandPos.lerp(_handGoal, Math.min(1, delta * 11));
        if (!isRightActive && this.rightHandPos.distanceTo(RIGHT_HAND_REST) < 0.04) {
          this.rightHandPos.copy(RIGHT_HAND_REST);
        }
      }
      this.playerBody.rightShoulder.visible = isRightActive || this.rightHandPos.y > -0.85;
      if (this.playerBody.rightShoulder.visible) {
        solvePlayerArmToTarget(
          this.playerBody.rightShoulder,
          this.playerBody.rightElbow,
          this.playerBody.rightHand,
          RIGHT_SHOULDER_HOME,
          this.rightHandPos
        );
      }

      // Left Hand: pocket/money OR thrown car key OR Kehribar Tespih OR hidden below screen
      const isLeftKidMoney = this.kidChoreo?.phase === 'giving_money';
      const isLeftPeddlerPay =
        this.peddlerChoreo?.phase === 'treating' && this.peddlerChoreo.phaseElapsed < 1.35;
      const isLeftCarKey =
        this.carChoreo?.phase === 'throwing_key' && this.carChoreo.phaseElapsed < 1.25;
      const isLeftMoneyActive = isLeftKidMoney || isLeftPeddlerPay || isLeftCarKey;
      if (isLeftCarKey && this.carChoreo) {
        const p = Math.min(1, this.carChoreo.phaseElapsed / 1.25);
        if (this.tespih) this.tespih.beadsGroup.visible = false;
        this.playerBody.handMoneyMesh.visible = false;
        if (p < 0.34) {
          const k = p / 0.34;
          _handGoal.set(
            THREE.MathUtils.lerp(LEFT_HAND_REST.x, -1.24, k),
            THREE.MathUtils.lerp(LEFT_HAND_REST.y, -0.78, k),
            THREE.MathUtils.lerp(LEFT_HAND_REST.z, 6.65, k)
          );
          if (p >= 0.08 && !this.carChoreo.pocketSoundPlayed) {
            this.carChoreo.pocketSoundPlayed = true;
            this.callbacks.onCarSound?.('pocket');
          }
          this.playerBody.handKeyGroup.visible = p >= 0.28;
        } else if (p < 0.64) {
          const k = (p - 0.34) / 0.3;
          _handGoal.set(
            THREE.MathUtils.lerp(-1.24, -1.95, k),
            THREE.MathUtils.lerp(-0.78, 1.55, k),
            THREE.MathUtils.lerp(6.65, 5.1, k)
          );
          this.playerBody.handKeyGroup.visible = true;
        } else {
          if (!this.carChoreo.keyLaunched && this.thrownKeyMesh) {
            this.carChoreo.keyLaunched = true;
            this.playerBody.handKeyGroup.visible = false;
            this.thrownKeyMesh.visible = true;
            this.thrownKeyMesh.position.set(-1.95, 1.55, 5.1);
            this.callbacks.onCarSound?.('key');
          }
          const k = (p - 0.64) / 0.36;
          _handGoal.set(
            THREE.MathUtils.lerp(-1.95, LEFT_HAND_REST.x, k),
            THREE.MathUtils.lerp(1.55, LEFT_HAND_REST.y, k),
            THREE.MathUtils.lerp(5.1, LEFT_HAND_REST.z, k)
          );
        }
      } else if (isLeftKidMoney && this.kidChoreo) {
        this.playerBody.handKeyGroup.visible = false;
        const p = Math.min(1, this.kidChoreo.phaseElapsed / 1.95);
        if (this.tespih) this.tespih.beadsGroup.visible = false;
        if (p < 0.36) {
          const k = p / 0.36;
          _handGoal.set(
            THREE.MathUtils.lerp(LEFT_HAND_REST.x, -1.24, k),
            THREE.MathUtils.lerp(LEFT_HAND_REST.y, -0.78, k),
            THREE.MathUtils.lerp(LEFT_HAND_REST.z, 6.65, k)
          );
          if (p >= 0.08 && !this.kidChoreo.pocketSoundPlayed) {
            this.kidChoreo.pocketSoundPlayed = true;
            this.callbacks.onKidSound?.('pocket');
          }
          this.playerBody.handMoneyMesh.visible = p >= 0.32;
        } else if (p < 0.72) {
          const k = Math.min(1, (p - 0.36) / 0.24);
          _handGoal.set(
            THREE.MathUtils.lerp(-1.24, -2.05, k),
            THREE.MathUtils.lerp(-0.78, 0.08, k),
            THREE.MathUtils.lerp(6.65, 5.65, k)
          );
          if (p >= 0.68 && !this.kidChoreo.moneyGiven) {
            this.kidChoreo.moneyGiven = true;
            this.playerBody.handMoneyMesh.visible = false;
            if (this.kid) this.kid.kidMoneyMesh.visible = true;
            this.kidChoreo.bubbleText = 'Eyvallah abi, kaptım cipsi!';
            this.callbacks.onKidSound?.('give');
          }
        } else {
          const k = (p - 0.72) / 0.28;
          _handGoal.set(
            THREE.MathUtils.lerp(-2.05, LEFT_HAND_REST.x, k),
            THREE.MathUtils.lerp(0.08, LEFT_HAND_REST.y, k),
            THREE.MathUtils.lerp(5.65, LEFT_HAND_REST.z, k)
          );
        }
      } else if (isLeftPeddlerPay && this.peddlerChoreo) {
        this.playerBody.handKeyGroup.visible = false;
        const p = Math.min(1, this.peddlerChoreo.phaseElapsed / 1.35);
        if (this.tespih) this.tespih.beadsGroup.visible = false;
        if (p < 0.34) {
          const k = p / 0.34;
          _handGoal.set(
            THREE.MathUtils.lerp(LEFT_HAND_REST.x, -1.24, k),
            THREE.MathUtils.lerp(LEFT_HAND_REST.y, -0.78, k),
            THREE.MathUtils.lerp(LEFT_HAND_REST.z, 6.65, k)
          );
          if (p >= 0.08 && !this.peddlerChoreo.pocketSoundPlayed) {
            this.peddlerChoreo.pocketSoundPlayed = true;
            this.callbacks.onPeddlerSound?.('pocket');
          }
          this.playerBody.handMoneyMesh.visible = p >= 0.3;
        } else if (p < 0.72) {
          const k = Math.min(1, (p - 0.34) / 0.28);
          _handGoal.set(
            THREE.MathUtils.lerp(-1.24, -2.12, k),
            THREE.MathUtils.lerp(-0.78, 0.35, k),
            THREE.MathUtils.lerp(6.65, 5.45, k)
          );
          if (p >= 0.66 && !this.peddlerChoreo.moneyGiven) {
            this.peddlerChoreo.moneyGiven = true;
            this.playerBody.handMoneyMesh.visible = false;
            this.callbacks.onPeddlerSound?.('give');
          }
        } else {
          const k = (p - 0.72) / 0.28;
          _handGoal.set(
            THREE.MathUtils.lerp(-2.12, LEFT_HAND_REST.x, k),
            THREE.MathUtils.lerp(0.35, LEFT_HAND_REST.y, k),
            THREE.MathUtils.lerp(5.45, LEFT_HAND_REST.z, k)
          );
        }
      } else {
        this.playerBody.handKeyGroup.visible = false;
        this.playerBody.handMoneyMesh.visible = false;
        if (this.tespih) this.tespih.beadsGroup.visible = true;
        if (this.tespihInHand) {
          _handGoal.set(-1.55, 1.45 + Math.sin(elapsed * 2.6) * 0.03, 4.45);
        } else {
          _handGoal.copy(LEFT_HAND_REST);
        }
      }

      this.leftHandPos.lerp(_handGoal, Math.min(1, delta * (isLeftMoneyActive ? 14 : 11)));
      if (!this.tespihInHand && !isLeftMoneyActive && this.leftHandPos.distanceTo(LEFT_HAND_REST) < 0.04) {
        this.leftHandPos.copy(LEFT_HAND_REST);
      }
      this.playerBody.leftShoulder.visible =
        this.tespihInHand || isLeftMoneyActive || this.leftHandPos.y > -0.85;
      if (this.playerBody.leftShoulder.visible) {
        solvePlayerArmToTarget(
          this.playerBody.leftShoulder,
          this.playerBody.leftElbow,
          this.playerBody.leftHand,
          LEFT_SHOULDER_HOME,
          this.leftHandPos
        );
      }

      // Player Standing Rig (booting the kid OR standing up to park the car)
      if (this.kidChoreo?.phase === 'kicking_kid') {
        const t = this.kidChoreo.phaseElapsed;
        const standAmount = t < 0.5 ? t / 0.5 : t < 1.55 ? 1 : Math.max(0, 1 - (t - 1.55) / 0.65);
        this.playerBody.chest.position.set(
          THREE.MathUtils.lerp(0, -0.25, standAmount),
          THREE.MathUtils.lerp(-0.8, 0.35, standAmount),
          THREE.MathUtils.lerp(6.65, 6.35, standAmount)
        );
        this.playerBody.kickLegGroup.visible = t > 0.12 && t < 1.55;
        this.playerBody.kickLegGroup.position.set(-0.22, -0.15 * standAmount - 1.2 * (1 - standAmount), 6.35);

        let legSwingX = 0.06;
        let kneeBendX = -0.15;
        let legYawY = 1.18;
        if (t >= 0.45 && t < 0.68) {
          const w = (t - 0.45) / 0.23;
          legSwingX = THREE.MathUtils.lerp(0.06, -0.48, w);
          kneeBendX = THREE.MathUtils.lerp(-0.15, -0.95, w);
        } else if (t >= 0.68 && t < 0.92) {
          const k = Math.min(1, (t - 0.68) / 0.16);
          const snap = 1 - Math.pow(1 - k, 2);
          legSwingX = THREE.MathUtils.lerp(-0.48, 1.22, snap);
          kneeBendX = THREE.MathUtils.lerp(-0.95, 0.02, snap);
        } else if (t >= 0.92) {
          const r = Math.min(1, (t - 0.92) / 0.45);
          legSwingX = THREE.MathUtils.lerp(1.22, 0.05, r);
          kneeBendX = THREE.MathUtils.lerp(0.02, -0.15, r);
          legYawY = THREE.MathUtils.lerp(1.18, 0.4, r);
        }
        this.playerBody.kickLegGroup.rotation.set(legSwingX, legYawY, 0);
        this.playerBody.kickKneeGroup.rotation.set(kneeBendX, 0, 0);
      } else if (this.carChoreo?.phase === 'self_parking') {
        const t = this.carChoreo.phaseElapsed;
        const standAmount = t < 0.55 ? t / 0.55 : t < 2.55 ? 1 : Math.max(0, 1 - (t - 2.55) / 0.55);
        this.playerBody.chest.position.set(
          0,
          THREE.MathUtils.lerp(-0.8, 0.35, standAmount),
          THREE.MathUtils.lerp(6.65, 6.45, standAmount)
        );
        this.playerBody.kickLegGroup.visible = false;
      } else {
        this.playerBody.chest.position.set(0, -0.8, 6.65);
        this.playerBody.kickLegGroup.visible = false;
      }
    }

    // 3. Expressive Seated AI Opponents (Active turn reach/discard/open + mouth talk + idle personality + tea sipping)
    const currentTurn = this.currentState?.currentTurn ?? 0;
    this.opponents.forEach(({ seat, handle }, idx) => {
      const isTurn = currentTurn === seat;
      const seed = handle.idleSeed;
      const breath = Math.sin(elapsed * 1.9 + seed) * 0.022;

      let desiredTorsoLean = isTurn ? 0.14 : 0.03;
      let desiredTorsoYaw = 0;
      let desiredHeadPitch = isTurn ? 0.16 : 0.06;
      let desiredHeadYaw = isTurn
        ? Math.sin(elapsed * 1.4) * 0.16
        : Math.sin(elapsed * 0.55 + seed) * 0.12;

      if (seat === 3) {
        desiredTorsoLean += Math.sin(elapsed * 2.8) * 0.025;
      } else if (seat === 1 && !isTurn) {
        desiredHeadPitch += Math.sin(elapsed * 1.1) * 0.03;
      }

      // Speaking mouth & expressive head bob
      if (handle.talkTimer > 0) {
        handle.talkTimer = Math.max(0, handle.talkTimer - delta);
        handle.talkElapsed += delta;
        const mouthOpen = 0.35 + Math.abs(Math.sin(handle.talkElapsed * 15.5)) * 1.5;
        handle.mouth.scale.y = THREE.MathUtils.damp(handle.mouth.scale.y, mouthOpen, 22, delta);
        desiredHeadPitch += Math.sin(handle.talkElapsed * 7.5) * 0.045;
      } else {
        handle.mouth.scale.y = THREE.MathUtils.damp(handle.mouth.scale.y, 0.32, 14, delta);
      }

      handle.torso.position.y = -0.75 + breath;

      let targetRightArmX = 0;
      let targetRightArmY = 0;
      let targetRightForearmX = 0;
      let targetLeftArmX = 0;
      let targetLeftForearmX = 0;

      if (handle.actionType !== 'none') {
        handle.actionPhase += delta / 0.65;
        const swing = Math.sin(Math.min(1, handle.actionPhase) * Math.PI);
        if (handle.actionType === 'draw') {
          desiredTorsoLean += swing * 0.18;
          targetRightArmX = -swing * 0.85;
          targetRightArmY = swing * 0.25;
          targetRightForearmX = -swing * 0.25;
        } else if (handle.actionType === 'discard') {
          desiredTorsoLean += swing * 0.14;
          targetRightArmX = -swing * 0.72;
          targetRightArmY = -swing * 0.42;
          targetRightForearmX = -swing * 0.35;
        } else if (handle.actionType === 'open') {
          desiredTorsoLean += swing * 0.24;
          targetRightArmX = -swing * 0.82;
          targetLeftArmX = -swing * 0.82;
          targetRightForearmX = -swing * 0.3;
          targetLeftForearmX = -swing * 0.3;
        }

        if (handle.actionPhase >= 1) {
          handle.actionType = 'none';
          handle.actionPhase = 0;
        }
      }

      const seatTeaLevel = this.currentState?.players[seat]?.teaLevel ?? 80;
      const isPouringSamovar = this.npcSamovarChoreo?.actorSeat === seat;

      // Periodic AI Tea Sipping (only when glass has tea and NPC isn't pouring samovar)
      handle.teaSipTimer -= delta;
      if (
        handle.teaSipTimer <= 0 &&
        handle.teaSipPhase === 0 &&
        handle.actionType === 'none' &&
        !isPouringSamovar
      ) {
        if (seatTeaLevel > 5) {
          handle.teaSipPhase = 0.001;
          this.opponentSipDrained.delete(seat);
          handle.teaSipTimer = 6.5 + Math.random() * 5.5;
        } else if (
          !this.npcSamovarChoreo &&
          !this.draggingSamovar &&
          !this.samovarPourAnim &&
          this.samovar
        ) {
          // Cup is empty! Start samovar pouring choreography for self (and check if another NPC also needs tea!)
          const askedSeats = new Set<Exclude<PlayerSeat, 0>>();
          const queue: Exclude<PlayerSeat, 0>[] = [seat];
          this.opponents.forEach(({ seat: otherSeat }) => {
            if (otherSeat !== seat && (this.currentState?.players[otherSeat]?.teaLevel ?? 100) <= 5) {
              askedSeats.add(otherSeat);
              queue.push(otherSeat);
              this.callbacks.onOpponentAskTea?.(otherSeat, seat);
            }
          });
          this.npcSamovarChoreo = {
            actorSeat: seat,
            queue,
            askedSeats,
            thankedSeats: new Set<Exclude<PlayerSeat, 0>>(),
            stage: 'reach',
            stageElapsed: 0,
            pouredCurrent: false,
            samovarStartPos: this.samovar.group.position.clone(),
          };
          handle.teaSipTimer = 8 + Math.random() * 5;
        } else {
          handle.teaSipTimer = 1.5;
        }
      }

      const teaEntry = this.opponentTeas.find((t) => t.seat === seat);
      if (handle.teaSipPhase > 0) {
        handle.teaSipPhase += delta / 2.4;
        const p = handle.teaSipPhase;

        if (p < 0.22) {
          const k = p / 0.22;
          targetRightArmX = -0.78 * k;
          targetRightArmY = -0.38 * k;
          targetRightForearmX = -0.15 * k;
        } else if (p < 0.78) {
          const k = p < 0.45 ? Math.min(1, (p - 0.22) / 0.18) : p > 0.64 ? 1 - (p - 0.64) / 0.14 : 1;
          targetRightArmX = THREE.MathUtils.lerp(-0.78, -0.58, k);
          targetRightArmY = THREE.MathUtils.lerp(-0.38, 0.12, k);
          targetRightForearmX = THREE.MathUtils.lerp(-0.15, -1.18, k);
          if (p > 0.34 && p < 0.64) {
            desiredHeadPitch -= 0.15;
          }
          if (p >= 0.52 && !this.opponentSipDrained.has(seat)) {
            this.opponentSipDrained.add(seat);
            this.callbacks.onOpponentDrinkTea?.(seat);
          }
        } else {
          const k = 1 - Math.min(1, (p - 0.78) / 0.22);
          targetRightArmX = -0.78 * k;
          targetRightArmY = -0.38 * k;
          targetRightForearmX = -0.15 * k;
        }

        if (teaEntry) {
          if (p >= 0.18 && p <= 0.82) {
            handle.rightHand.getWorldPosition(_vec3);
            teaEntry.handle.group.worldToLocal(_vec3);
            _vec3.y -= 0.08;
            const gripBlend = THREE.MathUtils.clamp(
              p < 0.3 ? (p - 0.18) / 0.12 : p > 0.7 ? (0.82 - p) / 0.12 : 1,
              0,
              1
            );
            teaEntry.handle.glassGroup.position.set(
              _vec3.x * gripBlend,
              _vec3.y * gripBlend,
              _vec3.z * gripBlend
            );
            teaEntry.handle.glassGroup.rotation.x = p > 0.36 && p < 0.64 ? 0.35 : 0;
          } else {
            teaEntry.handle.glassGroup.position.set(0, 0, 0);
            teaEntry.handle.glassGroup.rotation.x = 0;
          }
        }

        if (p >= 1) {
          handle.teaSipPhase = 0;
          if (teaEntry) {
            teaEntry.handle.glassGroup.position.set(0, 0, 0);
            teaEntry.handle.glassGroup.rotation.x = 0;
          }
        }
      } else if (isPouringSamovar && this.samovar && this.npcSamovarChoreo) {
        // Aim torso, head & right arm directly toward the moving samovar
        _vec3.copy(this.samovar.group.position);
        handle.group.worldToLocal(_vec3);
        const aimYaw = Math.atan2(_vec3.x, _vec3.z);
        desiredTorsoYaw = THREE.MathUtils.clamp(aimYaw * 0.72, -1.15, 1.15);
        desiredHeadYaw = THREE.MathUtils.clamp(aimYaw * 0.35, -0.55, 0.55);
        desiredTorsoLean = 0.38;
        desiredHeadPitch = 0.22;
        const reachWeight =
          this.npcSamovarChoreo.stage === 'return_home'
            ? Math.max(0, 1 - this.npcSamovarChoreo.stageElapsed / 0.72)
            : 1;
        targetRightArmX = -1.15 * reachWeight;
        targetRightArmY = THREE.MathUtils.clamp(aimYaw * 0.28, -0.5, 0.5) * reachWeight;
        targetRightForearmX = -0.35 * reachWeight;
      }

      if (handle.actionType === 'none' && handle.teaSipPhase === 0 && !isPouringSamovar && isTurn) {
        targetLeftForearmX = Math.sin(elapsed * 5.2 + idx) * 0.06;
      }

      // Zabıta "Masayı Toparla!" newspaper camouflage OR panic wobble
      const zabitaHideNewspaper = Boolean(
        this.zabitaChoreo &&
          this.zabitaChoreo.cleared &&
          (this.zabitaChoreo.phase === 'warning' || this.zabitaChoreo.phase === 'inspecting')
      );
      const zabitaPanic = Boolean(
        this.zabitaChoreo && this.zabitaChoreo.phase === 'warning' && !this.zabitaChoreo.cleared
      );

      // Caught peeking slam reaction: snap head directly toward player and slam rolled newspaper on table!
      if (handle.caughtSlamTimer > 0) {
        handle.openNewspaper.visible = false;
        handle.caughtSlamTimer = Math.max(0, handle.caughtSlamTimer - delta);
        handle.newspaper.visible = handle.caughtSlamTimer > 0.1;
        _vec3.set(0, 3.6, 7.6);
        handle.torso.worldToLocal(_vec3);
        const dx = _vec3.x;
        const dy = _vec3.y - 1.66;
        const dz = _vec3.z - 0.14;
        desiredHeadYaw = THREE.MathUtils.clamp(Math.atan2(dx, dz), -1.35, 1.35);
        desiredHeadPitch = THREE.MathUtils.clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.35, 0.25);
        desiredTorsoLean = 0.28;
        desiredTorsoYaw = desiredHeadYaw * 0.22;

        const slamElapsed = 1.6 - handle.caughtSlamTimer;
        if (slamElapsed < 0.18) {
          const k = slamElapsed / 0.18;
          targetRightArmX = -1.65 * k;
          targetRightForearmX = -0.35 * k;
        } else if (slamElapsed < 0.42) {
          const k = (slamElapsed - 0.18) / 0.24;
          targetRightArmX = THREE.MathUtils.lerp(-1.65, -0.52, k);
          targetRightArmY = THREE.MathUtils.lerp(0, -0.22, k);
          targetRightForearmX = THREE.MathUtils.lerp(-0.35, -0.58, k);
        } else {
          const settle = Math.max(0, 1 - (slamElapsed - 0.42) / 1.18);
          targetRightArmX = -0.52 * settle;
          targetRightArmY = -0.22 * settle;
          targetRightForearmX = -0.58 * settle;
        }
      } else if (zabitaHideNewspaper) {
        handle.newspaper.visible = false;
        handle.openNewspaper.visible = true;
        desiredTorsoLean = -0.04;
        desiredTorsoYaw = 0;
        desiredHeadPitch = 0.28;
        desiredHeadYaw = Math.sin(elapsed * 0.8 + seed) * 0.05;
        targetRightArmX = -0.92;
        targetRightArmY = 0.32;
        targetRightForearmX = -0.62;
        targetLeftArmX = -0.92;
        targetLeftForearmX = -0.62;
      } else {
        handle.newspaper.visible = false;
        handle.openNewspaper.visible = false;
        if (zabitaPanic) {
          desiredHeadYaw = Math.sin(elapsed * 9.5 + seed) * 0.48;
          desiredHeadPitch = -0.08;
          desiredTorsoLean = 0.15 + Math.sin(elapsed * 11 + seed) * 0.06;
          targetRightArmX = -0.45 + Math.sin(elapsed * 12 + seed) * 0.25;
          targetLeftArmX = -0.45 - Math.sin(elapsed * 12 + seed) * 0.25;
        } else if (seat === 1 && this.carChoreo?.phase === 'asking' && this.carChoreo.phaseElapsed < 2.2) {
          // Necati Abi turns toward the player ("Senin araba değil mi o?")
          _vec3.set(0, 3.8, 7.6);
          handle.torso.worldToLocal(_vec3);
          desiredHeadYaw = THREE.MathUtils.clamp(Math.atan2(_vec3.x, _vec3.z - 0.14), -1.35, 1.35);
          desiredHeadPitch = -0.05;
        } else if (this.tvGoalEventTimer > 0 && this.venue?.tvWorldPos) {
          // TV "Maç Heyecanı" goal celebration: turn all table opponents' heads toward the TV for 2s
          _vec3.copy(this.venue.tvWorldPos);
          handle.torso.worldToLocal(_vec3);
          const dx = _vec3.x;
          const dy = _vec3.y - 1.66;
          const dz = _vec3.z - 0.14;
          desiredHeadYaw = THREE.MathUtils.clamp(Math.atan2(dx, dz), -1.45, 1.45);
          desiredHeadPitch = THREE.MathUtils.clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.55, 0.35);
          desiredTorsoYaw = desiredHeadYaw * 0.25;
        }
      }

      handle.torso.rotation.x = THREE.MathUtils.damp(handle.torso.rotation.x, desiredTorsoLean, 7, delta);
      handle.torso.rotation.y = THREE.MathUtils.damp(handle.torso.rotation.y, desiredTorsoYaw, 7, delta);
      handle.head.rotation.x = THREE.MathUtils.damp(handle.head.rotation.x, desiredHeadPitch, 8, delta);
      handle.head.rotation.y = THREE.MathUtils.damp(handle.head.rotation.y, desiredHeadYaw, 8, delta);

      handle.rightArm.rotation.x = THREE.MathUtils.damp(handle.rightArm.rotation.x, targetRightArmX, 14, delta);
      handle.rightArm.rotation.y = THREE.MathUtils.damp(handle.rightArm.rotation.y, targetRightArmY, 14, delta);
      handle.rightForearm.rotation.x = THREE.MathUtils.damp(handle.rightForearm.rotation.x, targetRightForearmX, 14, delta);
      handle.leftArm.rotation.x = THREE.MathUtils.damp(handle.leftArm.rotation.x, targetLeftArmX, 10, delta);
      handle.leftForearm.rotation.x = THREE.MathUtils.damp(handle.leftForearm.rotation.x, targetLeftForearmX, 10, delta);
    });

    // 4. Living Kahvehane Background (CRT TV Match & Goal Event, Çaycı Usta, other Okey tables)
    if (this.tvGoalEventTimer > 0) {
      this.tvGoalEventTimer = Math.max(0, this.tvGoalEventTimer - delta);
      if (this.tvGoalEventTimer === 0) {
        this.lastBgHeadPos = null;
        this.callbacks.onBgHeadPositions?.([]);
      }
    } else if (
      this.tvMatchEnabled &&
      !this.kidChoreo &&
      !this.peddlerChoreo &&
      !this.carChoreo &&
      !this.zabitaChoreo &&
      !this.peekChoreo &&
      !this.cayciOrder
    ) {
      this.tvGoalTimer -= delta;
      if (this.tvGoalTimer <= 0) {
        this.tvGoalTimer = 115 + Math.random() * 65;
        this.tvGoalEventTimer = 2.0;
        this.triggerOpponentTalk(1, 2.0);
        this.triggerOpponentTalk(2, 2.0);
        this.triggerOpponentTalk(3, 2.0);
        this.callbacks.onTvGoalEvent?.();
      }
    }

    if (this.venue?.tvBall) {
      if (this.tvGoalEventTimer > 0) {
        this.venue.tvBall.position.x = 0.56 + Math.sin(elapsed * 22) * 0.08;
        this.venue.tvBall.position.y = Math.cos(elapsed * 18) * 0.12;
      } else {
        this.venue.tvBall.position.x = -0.22 + Math.sin(elapsed * 1.4) * 0.72;
        this.venue.tvBall.position.y = Math.cos(elapsed * 2.3) * 0.28;
      }
    }
    if (this.venue?.tvGoalFlash) {
      const mat = this.venue.tvGoalFlash.material as THREE.MeshBasicMaterial;
      mat.opacity = this.tvGoalEventTimer > 0 ? 0.22 + Math.abs(Math.sin(elapsed * 24)) * 0.42 : 0;
    }
    if (this.venue?.tvScreenLight) {
      this.venue.tvScreenLight.intensity =
        this.tvGoalEventTimer > 0 ? 1.5 + Math.abs(Math.sin(elapsed * 24)) * 0.9 : 0.35;
    }

    if (this.venue?.cayci) {
      const c = this.venue.cayci;
      const ord = this.cayciOrder;

      const dampAngle = (cur: number, target: number, lambda: number) => {
        const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
        return cur + diff * (1 - Math.exp(-lambda * delta));
      };

      let targetLegSwing = 0;
      let targetRightArmX = -0.25;
      let targetRightArmY = 0;
      let targetRightForearmX = -0.35;
      let targetLeftArmX = -0.25;
      let targetLeftForearmX = -0.35;
      let fingersCurl = 0;
      let thumbScale = 1;
      let targetHeadYaw = Math.sin(elapsed * 1.1) * 0.24;
      let targetHeadPitch = 0;
      let torsoBob = 0;

      if (this.zabitaChoreo && !ord) {
        c.trayGroup.visible = false;
        const zc = this.zabitaChoreo;
        if (zc.phase === 'warning') {
          // Çaycı runs hurriedly from doorway into the room waving and yelling warning!
          const targetX = -5.15;
          const targetZ = 2.65;
          const dx = targetX - c.root.position.x;
          const dz = targetZ - c.root.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.18) {
            const step = Math.min(dist, 6.2 * delta);
            c.root.position.x += (dx / dist) * step;
            c.root.position.z += (dz / dist) * step;
            c.root.rotation.y = dampAngle(c.root.rotation.y, Math.atan2(dx, dz), 11);
            targetLegSwing = Math.sin(elapsed * 14) * 0.62;
            torsoBob = Math.abs(Math.sin(elapsed * 14)) * 0.06;
          } else {
            const facePlayersRot = Math.atan2(-c.root.position.x, 4.5 - c.root.position.z);
            c.root.rotation.y = dampAngle(c.root.rotation.y, facePlayersRot, 10);
          }
          targetRightArmX = -1.65 + Math.sin(elapsed * 14) * 0.28;
          targetLeftArmX = -1.55 - Math.sin(elapsed * 14) * 0.28;
          targetRightForearmX = -0.35;
          targetLeftForearmX = -0.35;
        } else if (zc.phase === 'inspecting') {
          // Çaycı steps calmly near the counter/wall watching the inspection
          const waitX = -5.8;
          const waitZ = -3.8;
          const dx = waitX - c.root.position.x;
          const dz = waitZ - c.root.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.18) {
            const step = Math.min(dist, 4.6 * delta);
            c.root.position.x += (dx / dist) * step;
            c.root.position.z += (dz / dist) * step;
            c.root.rotation.y = dampAngle(c.root.rotation.y, Math.atan2(dx, dz), 10);
            targetLegSwing = Math.sin(elapsed * 10) * 0.45;
          } else {
            c.root.rotation.y = dampAngle(c.root.rotation.y, 0.35, 8);
          }
        } else if (zc.phase === 'leaving') {
          c.root.position.x = THREE.MathUtils.damp(c.root.position.x, c.homePos.x, 4.5, delta);
          c.root.position.z = THREE.MathUtils.damp(c.root.position.z, c.homePos.z, 4.5, delta);
          c.root.rotation.y = dampAngle(c.root.rotation.y, c.homeRotY, 6);
        }
      } else if (!ord || ord.phase === 'returning' || ord.phase === 'waiting_10s') {
        c.root.position.x = THREE.MathUtils.damp(c.root.position.x, c.homePos.x, 6, delta);
        c.root.position.z = THREE.MathUtils.damp(c.root.position.z, c.homePos.z, 6, delta);
        c.root.rotation.y = dampAngle(c.root.rotation.y, c.homeRotY, 6);
        c.trayGroup.visible = false;
        targetRightArmX = -0.35 + Math.sin(elapsed * 3.8) * 0.18;
        targetRightForearmX = -0.45 + Math.cos(elapsed * 3.4) * 0.16;
        targetLeftArmX = -0.32 + Math.cos(elapsed * 3.1) * 0.16;
        targetLeftForearmX = -0.42 + Math.sin(elapsed * 2.9) * 0.15;
      }

      if (ord) {
        ord.phaseElapsed += delta;

        if (ord.phase === 'player_callout') {
          if (!ord.calloutShown && ord.phaseElapsed >= 0.2) {
            ord.calloutShown = true;
            this.callbacks.onPlayerCallout?.(`Bana bir ${ord.drinkName} usta!`);
          }
          // Turn Çaycı's gaze toward player at (0, 3.85, 7.85)
          c.root.rotation.y = dampAngle(c.root.rotation.y, 0.33, 6);
          targetHeadYaw = 0;
          targetHeadPitch = -0.1;

          if (ord.phaseElapsed >= 2.2) {
            if (!ord.calloutCleared) {
              ord.calloutCleared = true;
              this.callbacks.onPlayerCallout?.(null);
            }
            ord.phase = 'cayci_thumbsup';
            ord.phaseElapsed = 0;
          }
        } else if (ord.phase === 'cayci_thumbsup') {
          const p = Math.min(1, ord.phaseElapsed / 1.65);
          c.root.rotation.y = dampAngle(c.root.rotation.y, 0.33, 8);
          targetHeadYaw = 0;
          targetHeadPitch = p > 0.2 && p < 0.72 ? 0.08 : 0;

          const lift = p < 0.25 ? p / 0.25 : p > 0.75 ? (1 - p) / 0.25 : 1;
          targetRightArmX = THREE.MathUtils.lerp(-0.25, -0.68, lift);
          targetRightForearmX = THREE.MathUtils.lerp(-0.35, -0.92, lift);
          fingersCurl = -1.25 * lift;
          thumbScale = 1 + 0.32 * lift;

          if (p >= 1) {
            ord.phase = 'returning';
            ord.phaseElapsed = 0;
            this.desiredPreset = this.currentPreset;
          }
        } else if (ord.phase === 'returning') {
          if (ord.phaseElapsed >= 0.7) {
            ord.phase = 'waiting_10s';
            ord.phaseElapsed = 0;
            ord.waitRemaining = 10.0;
          }
        } else if (ord.phase === 'waiting_10s') {
          ord.waitRemaining -= delta;
          if (ord.waitRemaining <= 0) {
            ord.phase = 'walking_to_player';
            ord.phaseElapsed = 0;
            ord.waypointIdx = 0;
            c.trayGroup.visible = true;
            c.trayNewSet.setDrinkType(ord.orderedDrink);
            c.trayNewSet.setLevel(100);
            c.trayNewSet.group.visible = true;
            c.trayOldSet.group.visible = false;
          }
        } else if (ord.phase === 'walking_to_player') {
          c.trayGroup.visible = true;
          targetLeftArmX = -0.45;
          targetLeftForearmX = -1.12;
          targetRightArmX = -0.15;
          targetRightForearmX = -0.2;

          const wp = CAYCI_WALK_WAYPOINTS[ord.waypointIdx];
          const dx = wp[0] - c.root.position.x;
          const dz = wp[1] - c.root.position.z;
          const dist = Math.hypot(dx, dz);
          const speed = 4.2;

          if (dist < 0.14) {
            if (ord.waypointIdx < CAYCI_WALK_WAYPOINTS.length - 1) {
              ord.waypointIdx += 1;
            } else if (!this.playerTeaAnim) {
              ord.phase = 'take_old';
              ord.phaseElapsed = 0;
            }
          } else {
            const step = Math.min(dist, speed * delta);
            c.root.position.x += (dx / dist) * step;
            c.root.position.z += (dz / dist) * step;
            const walkRot = Math.atan2(dx, dz);
            c.root.rotation.y = dampAngle(c.root.rotation.y, walkRot, 9);
            targetLegSwing = Math.sin(elapsed * 9.5) * 0.48;
            torsoBob = Math.abs(Math.sin(elapsed * 9.5)) * 0.05;
          }
        } else if (ord.phase === 'take_old') {
          c.trayGroup.visible = true;
          targetLeftArmX = -0.45;
          targetLeftForearmX = -1.12;

          const faceTableRot = Math.atan2(PLAYER_TEA_POS.x - c.root.position.x, PLAYER_TEA_POS.z - c.root.position.z);
          c.root.rotation.y = dampAngle(c.root.rotation.y, faceTableRot, 10);
          targetHeadYaw = 0;
          targetHeadPitch = 0.18;

          const p = Math.min(1, ord.phaseElapsed / 1.35);
          if (p < 0.35) {
            const k = p / 0.35;
            targetRightArmX = THREE.MathUtils.lerp(-0.15, -0.82, k);
            targetRightArmY = THREE.MathUtils.lerp(0, 0.15, k);
            targetRightForearmX = THREE.MathUtils.lerp(-0.2, -0.35, k);
          } else if (p < 0.82) {
            const k = (p - 0.35) / 0.47;
            targetRightArmX = THREE.MathUtils.lerp(-0.82, -0.58, k);
            targetRightArmY = THREE.MathUtils.lerp(0.15, 0.46, k);
            targetRightForearmX = THREE.MathUtils.lerp(-0.35, -0.96, k);

            if (this.playerTea) {
              c.rightHand.getWorldPosition(_vec3);
              this.playerTea.group.worldToLocal(_vec3);
              _vec3.y -= 0.16;
              this.playerTea.glassGroup.position.copy(_vec3);
            }
          } else {
            if (!ord.oldTakenToTray) {
              ord.oldTakenToTray = true;
              c.trayOldSet.setDrinkType(ord.oldDrink);
              c.trayOldSet.setLevel(this.currentState?.players[0].teaLevel ?? 65);
              c.trayOldSet.group.visible = true;
              if (this.playerTea) {
                this.playerTea.glassGroup.visible = false;
                this.playerTea.glassGroup.position.set(0, 0, 0);
              }
            }
            targetRightArmX = -0.58;
            targetRightArmY = 0.46;
            targetRightForearmX = -0.96;
          }

          if (p >= 1) {
            ord.phase = 'place_new';
            ord.phaseElapsed = 0;
          }
        } else if (ord.phase === 'place_new') {
          c.trayGroup.visible = true;
          targetLeftArmX = -0.45;
          targetLeftForearmX = -1.12;

          const faceTableRot = Math.atan2(PLAYER_TEA_POS.x - c.root.position.x, PLAYER_TEA_POS.z - c.root.position.z);
          c.root.rotation.y = dampAngle(c.root.rotation.y, faceTableRot, 10);
          targetHeadYaw = 0;
          targetHeadPitch = 0.18;

          const p = Math.min(1, ord.phaseElapsed / 1.35);
          if (p < 0.28) {
            const k = p / 0.28;
            targetRightArmX = THREE.MathUtils.lerp(-0.58, -0.56, k);
            targetRightArmY = THREE.MathUtils.lerp(0.46, 0.34, k);
            targetRightForearmX = THREE.MathUtils.lerp(-0.96, -1.0, k);
          } else if (p < 0.82) {
            if (!ord.newPickedFromTray) {
              ord.newPickedFromTray = true;
              c.trayNewSet.group.visible = false;
              if (this.playerTea) {
                this.playerTea.setDrinkType(ord.orderedDrink);
                this.playerTea.setLevel(100);
                this.playerTea.glassGroup.visible = true;
              }
            }
            const k = (p - 0.28) / 0.54;
            targetRightArmX = THREE.MathUtils.lerp(-0.56, -0.82, k);
            targetRightArmY = THREE.MathUtils.lerp(0.34, 0.12, k);
            targetRightForearmX = THREE.MathUtils.lerp(-1.0, -0.35, k);

            if (this.playerTea) {
              c.rightHand.getWorldPosition(_vec3);
              this.playerTea.group.worldToLocal(_vec3);
              _vec3.y -= 0.16;
              const settle = k > 0.8 ? (1 - k) / 0.2 : 1;
              this.playerTea.glassGroup.position.set(_vec3.x * settle, _vec3.y * settle, _vec3.z * settle);
            }
          } else {
            if (!ord.newDelivered) {
              ord.newDelivered = true;
              if (this.playerTea) {
                this.playerTea.glassGroup.position.set(0, 0, 0);
                this.playerTea.glassGroup.rotation.set(0, 0, 0);
              }
              this.callbacks.onDrinkDelivered?.(ord.orderedDrink);
            }
            const k = (p - 0.82) / 0.18;
            targetRightArmX = THREE.MathUtils.lerp(-0.82, -0.15, k);
            targetRightArmY = THREE.MathUtils.lerp(0.12, 0, k);
            targetRightForearmX = THREE.MathUtils.lerp(-0.35, -0.2, k);
          }

          if (p >= 1) {
            ord.phase = 'walking_back';
            ord.phaseElapsed = 0;
            ord.waypointIdx = CAYCI_WALK_WAYPOINTS.length - 2;
          }
        } else if (ord.phase === 'walking_back') {
          c.trayGroup.visible = true;
          targetLeftArmX = -0.45;
          targetLeftForearmX = -1.12;
          targetRightArmX = -0.15;
          targetRightForearmX = -0.2;

          const targetWp: [number, number] =
            ord.waypointIdx >= 0 ? CAYCI_WALK_WAYPOINTS[ord.waypointIdx] : [c.homePos.x, c.homePos.z];
          const dx = targetWp[0] - c.root.position.x;
          const dz = targetWp[1] - c.root.position.z;
          const dist = Math.hypot(dx, dz);
          const speed = 4.2;

          if (dist < 0.16) {
            if (ord.waypointIdx >= 0) {
              ord.waypointIdx -= 1;
            } else {
              c.trayGroup.visible = false;
              c.trayOldSet.group.visible = false;
              this.cayciOrder = null;
            }
          } else {
            const step = Math.min(dist, speed * delta);
            c.root.position.x += (dx / dist) * step;
            c.root.position.z += (dz / dist) * step;
            const walkRot = Math.atan2(dx, dz);
            c.root.rotation.y = dampAngle(c.root.rotation.y, walkRot, 9);
            targetLegSwing = Math.sin(elapsed * 9.5) * 0.48;
            torsoBob = Math.abs(Math.sin(elapsed * 9.5)) * 0.05;
          }
        }
      }

      c.torso.position.y = 2.75 + torsoBob;
      c.leftLeg.rotation.x = THREE.MathUtils.damp(c.leftLeg.rotation.x, targetLegSwing, 12, delta);
      c.rightLeg.rotation.x = THREE.MathUtils.damp(c.rightLeg.rotation.x, -targetLegSwing, 12, delta);
      c.head.rotation.y = THREE.MathUtils.damp(c.head.rotation.y, targetHeadYaw, 7, delta);
      c.head.rotation.x = THREE.MathUtils.damp(c.head.rotation.x, targetHeadPitch, 7, delta);
      c.rightArm.rotation.x = THREE.MathUtils.damp(c.rightArm.rotation.x, targetRightArmX, 11, delta);
      c.rightArm.rotation.y = THREE.MathUtils.damp(c.rightArm.rotation.y, targetRightArmY, 11, delta);
      c.rightForearm.rotation.x = THREE.MathUtils.damp(c.rightForearm.rotation.x, targetRightForearmX, 11, delta);
      c.rightFingers.rotation.x = THREE.MathUtils.damp(c.rightFingers.rotation.x, fingersCurl, 14, delta);
      c.rightThumb.scale.setScalar(THREE.MathUtils.damp(c.rightThumb.scale.x, thumbScale, 14, delta));

      c.leftArm.rotation.x = THREE.MathUtils.damp(c.leftArm.rotation.x, targetLeftArmX, 11, delta);
      c.leftForearm.rotation.x = THREE.MathUtils.damp(c.leftForearm.rotation.x, targetLeftForearmX, 11, delta);
      // Keep tray flat/horizontal in world space whenever Çaycı carries it
      if (c.trayGroup.visible) {
        c.leftHand.rotation.x = -(c.torso.rotation.x + c.leftArm.rotation.x + c.leftForearm.rotation.x);
      } else {
        c.leftHand.rotation.x = THREE.MathUtils.damp(c.leftHand.rotation.x, 0, 10, delta);
      }
    }

    if (this.venue?.bgPlayers) {
      const zabitaHideNewspaper = Boolean(
        this.zabitaChoreo &&
          this.zabitaChoreo.cleared &&
          (this.zabitaChoreo.phase === 'warning' || this.zabitaChoreo.phase === 'inspecting')
      );
      const zabitaPanic = Boolean(
        this.zabitaChoreo && this.zabitaChoreo.phase === 'warning' && !this.zabitaChoreo.cleared
      );

      this.venue.bgPlayers.forEach((bg) => {
        const s = bg.seed;
        if (zabitaHideNewspaper) {
          bg.openNewspaper.visible = true;
          bg.torso.rotation.x = THREE.MathUtils.damp(bg.torso.rotation.x, -0.04, 8, delta);
          bg.head.rotation.x = THREE.MathUtils.damp(bg.head.rotation.x, 0.28, 8, delta);
          bg.head.rotation.y = THREE.MathUtils.damp(bg.head.rotation.y, Math.sin(elapsed * 0.7 + s) * 0.06, 6, delta);
          bg.rightArm.rotation.x = THREE.MathUtils.damp(bg.rightArm.rotation.x, -0.95, 10, delta);
        } else if (zabitaPanic) {
          bg.openNewspaper.visible = false;
          bg.torso.rotation.x = THREE.MathUtils.damp(bg.torso.rotation.x, 0.14 + Math.sin(elapsed * 12 + s) * 0.07, 10, delta);
          bg.head.rotation.y = THREE.MathUtils.damp(bg.head.rotation.y, Math.sin(elapsed * 10 + s) * 0.45, 10, delta);
          bg.head.rotation.x = THREE.MathUtils.damp(bg.head.rotation.x, -0.06, 8, delta);
          bg.rightArm.rotation.x = THREE.MathUtils.damp(bg.rightArm.rotation.x, -0.75 + Math.sin(elapsed * 12 + s) * 0.3, 10, delta);
        } else if (this.tvGoalEventTimer > 0 && this.venue?.tvWorldPos) {
          bg.openNewspaper.visible = false;
          _vec3.copy(this.venue.tvWorldPos);
          bg.torso.worldToLocal(_vec3);
          const dx = _vec3.x;
          const dy = _vec3.y - 1.58;
          const dz = _vec3.z - 0.08;
          const yaw = THREE.MathUtils.clamp(Math.atan2(dx, dz), -1.5, 1.5);
          const pitch = THREE.MathUtils.clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.55, 0.35);
          bg.head.rotation.y = THREE.MathUtils.damp(bg.head.rotation.y, yaw, 9, delta);
          bg.head.rotation.x = THREE.MathUtils.damp(bg.head.rotation.x, pitch, 9, delta);
          bg.torso.rotation.x = THREE.MathUtils.damp(bg.torso.rotation.x, -0.05, 8, delta);
          bg.rightArm.rotation.x = THREE.MathUtils.damp(
            bg.rightArm.rotation.x,
            -1.35 + Math.sin(elapsed * 16 + s) * 0.2,
            10,
            delta
          );
        } else {
          bg.openNewspaper.visible = false;
          bg.torso.rotation.x = THREE.MathUtils.damp(bg.torso.rotation.x, 0.05 + Math.sin(elapsed * 1.2 + s) * 0.05, 6, delta);
          bg.head.rotation.y = THREE.MathUtils.damp(bg.head.rotation.y, Math.sin(elapsed * 0.8 + s * 1.3) * 0.25, 6, delta);
          bg.head.rotation.x = THREE.MathUtils.damp(bg.head.rotation.x, 0, 6, delta);
          const reach = Math.max(0, Math.sin(elapsed * 0.9 + s * 2.1));
          bg.rightArm.rotation.x = THREE.MathUtils.damp(bg.rightArm.rotation.x, -0.2 - Math.pow(reach, 6) * 0.65, 8, delta);
        }
      });
    }

    // Smoothly hide/restore table clutter (cups, corner props, samovar, plates) during Zabıta raid
    const targetHide = this.tableClutterHidden ? 1 : 0;
    this.tableClutterHideAmount = THREE.MathUtils.damp(
      this.tableClutterHideAmount,
      targetHide,
      this.tableClutterHidden ? 16 : 9,
      delta
    );
    if (this.tableClutterHideAmount > 0.004 || this.tableClutterHidden) {
      const yOff = -1.65 * this.tableClutterHideAmount;
      const vis = this.tableClutterHideAmount < 0.9;
      if (this.playerTea) {
        this.playerTea.group.position.y = PLAYER_TEA_POS.y + yOff;
        this.playerTea.group.visible = vis;
      }
      this.opponentTeas.forEach(({ handle, pos }) => {
        handle.group.position.y = pos.y + yOff;
        handle.group.visible = vis;
      });
      if (this.samovar) {
        this.samovar.group.position.y = SAMOVAR_HOME.y + yOff;
        this.samovar.group.visible = vis;
      }
      if (this.cornerPropsRef) {
        this.cornerPropsRef.position.y = yOff;
        this.cornerPropsRef.visible = vis;
      }
      if (this.dessertPlatesEarned) {
        this.dessertPlatesGroup.position.y = yOff;
        this.dessertPlatesGroup.visible = vis;
      }
    }

    // 5. Neighborhood Kid Random Visit ("Abi 50 Liran var mı? Cips alıcam.")
    this.updateKidEncounter(delta, elapsed);

    // 6. Street Peddler ("Seyyar Satıcı") Random Visit While Opponents Are Playing
    this.updatePeddlerEncounter(delta, elapsed);

    // 7. Sneak Peek ("Çaktırmadan Taşlara Bak") Choreography
    this.updatePeekChoreo(delta, elapsed);

    // 8. Car Towing ("Araba Çekme") Random Event While Opponents Are Playing
    this.updateCarEncounter(delta, elapsed);

    // 9. Municipal Zabıta Inspection Raid ("Zabıta / Denetim Baskını")
    this.updateZabitaEncounter(delta, elapsed);
  }

  private updatePeekChoreo(delta: number, elapsed: number) {
    const pk = this.peekChoreo;
    if (!pk) return;

    pk.phaseElapsed += delta;

    if (pk.phase === 'leaning_in') {
      if (pk.phaseElapsed >= 0.65) {
        pk.phaseElapsed = 0;
        if (pk.outcome === 'success') {
          pk.phase = 'revealing';
          this.peekReveal = {
            seat: pk.targetSeat,
            indices: new Set(pk.revealIndices),
          };
          if (this.currentState) {
            this.rebuildAllRackTiles(this.currentState);
          }
        } else {
          pk.phase = 'caught';
          this.cameraShakeTimer = 0.58;
          this.desiredPreset = this.currentPreset;
          const culprit = this.opponents.find((o) => o.seat === pk.targetSeat);
          if (culprit) {
            culprit.handle.caughtSlamTimer = 1.6;
            culprit.handle.talkTimer = 2.4;
            culprit.handle.talkElapsed = 0;
          }
          if (!pk.resolvedFired) {
            pk.resolvedFired = true;
            this.callbacks.onPeekResult?.('caught', pk.targetSeat);
          }
        }
      }
    } else if (pk.phase === 'revealing') {
      const pulse = 0.52 + Math.abs(Math.sin(elapsed * 7.5)) * 0.48;
      this.peekHighlightMeshes.forEach((m) => {
        const frontMat = (m.material as THREE.MeshStandardMaterial[])[0];
        if (frontMat) frontMat.emissiveIntensity = pulse;
      });
      if (pk.phaseElapsed >= 2.0) {
        this.peekReveal = null;
        this.peekHighlightMeshes = [];
        if (this.currentState) {
          this.rebuildAllRackTiles(this.currentState);
        }
        if (!pk.resolvedFired) {
          pk.resolvedFired = true;
          this.callbacks.onPeekResult?.('success', pk.targetSeat);
        }
        this.desiredPreset = this.currentPreset;
        this.peekChoreo = null;
        this.callbacks.onPeekBusyChange?.(false);
      }
    } else if (pk.phase === 'caught') {
      if (pk.phaseElapsed >= 1.6) {
        this.peekChoreo = null;
        this.callbacks.onPeekBusyChange?.(false);
      }
    }
  }

  private updatePeddlerEncounter(delta: number, elapsed: number) {
    if (!this.peddler) return;

    if (!this.peddlerChoreo) {
      if (
        this.peddlerEnabled &&
        !this.cayciOrder &&
        !this.kidChoreo &&
        !this.peekChoreo &&
        !this.carChoreo &&
        !this.zabitaChoreo &&
        this.currentState &&
        this.currentState.currentTurn !== 0 &&
        (this.currentState.phase === 'DRAW_PHASE' || this.currentState.phase === 'ACTION_PHASE')
      ) {
        this.peddlerSpawnTimer -= delta;
        if (this.peddlerSpawnTimer <= 0) {
          this.peddlerSpawnTimer = 50 + Math.random() * 28;
          this.peddler.group.visible = true;
          this.peddler.traySweetsGroup.visible = true;
          const pitchText =
            Math.random() < 0.5
              ? 'Taze simit, halka tatlısı var abiler!'
              : '3 çift çorap 50 lira!';
          this.peddlerChoreo = {
            phase: 'approaching',
            phaseElapsed: 0,
            pitchText,
            bubbleText: null,
            necatiReacted: false,
            pocketSoundPlayed: false,
            moneyGiven: false,
            platesPlaced: false,
            calloutCleared: false,
            peddlerPos: new THREE.Vector3(-14.2, -3.4, 4.6),
            waypointIdx: 0,
          };
          this.peddler.group.position.copy(this.peddlerChoreo.peddlerPos);
          this.callbacks.onPeddlerBusyChange?.(true);
        }
      }
      return;
    }

    const pc = this.peddlerChoreo;
    const p = this.peddler;

    if (
      this.currentState &&
      (this.currentState.phase === 'ROUND_OVER' || this.currentState.phase === 'MATCH_OVER') &&
      (pc.phase === 'approaching' || pc.phase === 'asking')
    ) {
      p.group.visible = false;
      this.peddlerChoreo = null;
      this.lastPeddlerBubble = null;
      this.callbacks.onPeddlerBusyChange?.(false);
      this.callbacks.onPeddlerAskingChange?.(false);
      this.callbacks.onPeddlerBubble?.(null);
      this.desiredPreset = this.currentPreset;
      return;
    }

    pc.phaseElapsed += delta;

    const dampAngle = (cur: number, target: number, lambda: number) => {
      const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
      return cur + diff * (1 - Math.exp(-lambda * delta));
    };

    let legSwing = 0;
    let torsoLean = 0.03;
    let headPitch = 0;
    let mouthOpen = 0.3;

    if (pc.phase === 'approaching') {
      const waypoints: [number, number][] = [
        [-7.2, 4.75],
        [-4.95, 5.05],
      ];
      const wp = waypoints[pc.waypointIdx];
      const dx = wp[0] - pc.peddlerPos.x;
      const dz = wp[1] - pc.peddlerPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.16) {
        if (pc.waypointIdx < waypoints.length - 1) {
          pc.waypointIdx += 1;
        } else {
          pc.phase = 'asking';
          pc.phaseElapsed = 0;
          pc.bubbleText = pc.pitchText;
          this.callbacks.onPeddlerAskingChange?.(true);
        }
      } else {
        const speed = 3.8;
        const step = Math.min(dist, speed * delta);
        pc.peddlerPos.x += (dx / dist) * step;
        pc.peddlerPos.z += (dz / dist) * step;
        p.group.rotation.y = dampAngle(p.group.rotation.y, Math.atan2(dx, dz), 9);
        legSwing = Math.sin(elapsed * 9) * 0.45;
        pc.peddlerPos.y = -3.4 + Math.abs(Math.sin(elapsed * 9)) * 0.04;
      }
    } else if (pc.phase === 'asking') {
      const faceTableRot = Math.atan2(0.2 - pc.peddlerPos.x, 3.8 - pc.peddlerPos.z);
      p.group.rotation.y = dampAngle(p.group.rotation.y, faceTableRot, 7);
      pc.peddlerPos.y = -3.4;
      headPitch = -0.08 + Math.sin(elapsed * 2.0) * 0.04;
      if (pc.phaseElapsed < 2.4) {
        mouthOpen = 0.35 + Math.abs(Math.sin(pc.phaseElapsed * 14)) * 1.35;
      }
      if (!pc.necatiReacted && pc.phaseElapsed >= 0.45) {
        pc.necatiReacted = true;
        this.callbacks.onPeddlerNecatiReact?.();
      }
    } else if (pc.phase === 'treating') {
      const t = pc.phaseElapsed;
      const faceTableRot = Math.atan2(0.0 - pc.peddlerPos.x, 1.5 - pc.peddlerPos.z);
      p.group.rotation.y = dampAngle(p.group.rotation.y, faceTableRot, 8);

      if (t >= 0.85 && !pc.platesPlaced) {
        pc.platesPlaced = true;
        this.dessertPlatesEarned = true;
        p.traySweetsGroup.visible = false;
        this.dessertPlatesGroup.visible = !this.tableClutterHidden;
        this.dessertPlates.forEach((pl) => pl.position.y = 0.45);
        pc.bubbleText = 'Afiyet olsun abiler, hayırlı işler!';
        this.callbacks.onPeddlerSound?.('plates');
      }
      if (pc.platesPlaced) {
        this.dessertPlates.forEach((pl) => {
          pl.position.y = THREE.MathUtils.damp(pl.position.y, 0, 12, delta);
        });
        torsoLean = t < 1.55 ? 0.22 : 0.03;
        if (t < 2.15) {
          mouthOpen = 0.35 + Math.abs(Math.sin((t - 0.85) * 14)) * 1.3;
        }
      }

      if (t >= 2.1) {
        pc.phase = 'leaving';
        pc.phaseElapsed = 0;
        pc.waypointIdx = 0;
        this.desiredPreset = this.currentPreset;
        this.callbacks.onPeddlerBusyChange?.(false);
        this.callbacks.onPeddlerResolved?.('treated');
      }
    } else if (pc.phase === 'declining') {
      const t = pc.phaseElapsed;
      const faceCamRot = Math.atan2(0.55 - pc.peddlerPos.x, 8.15 - pc.peddlerPos.z);
      p.group.rotation.y = dampAngle(p.group.rotation.y, faceCamRot, 8);
      headPitch = 0.14 + Math.sin(t * 9.5) * 0.16;
      if (t < 1.15) {
        mouthOpen = 0.35 + Math.abs(Math.sin(t * 13)) * 1.1;
      }
      if (t >= 1.25 && !pc.calloutCleared) {
        pc.calloutCleared = true;
        this.callbacks.onPlayerCallout?.(null);
        pc.phase = 'leaving';
        pc.phaseElapsed = 0;
        pc.waypointIdx = 0;
        this.desiredPreset = this.currentPreset;
        this.callbacks.onPeddlerBusyChange?.(false);
        this.callbacks.onPeddlerResolved?.('declined');
      }
    } else if (pc.phase === 'leaving') {
      const exitWaypoints: [number, number][] = [
        [-7.2, 4.75],
        [-14.5, 4.6],
      ];
      const wp = exitWaypoints[pc.waypointIdx];
      const dx = wp[0] - pc.peddlerPos.x;
      const dz = wp[1] - pc.peddlerPos.z;
      const dist = Math.hypot(dx, dz);

      if (pc.phaseElapsed > 1.4) {
        pc.bubbleText = null;
      }

      if (dist < 0.2) {
        if (pc.waypointIdx < exitWaypoints.length - 1) {
          pc.waypointIdx += 1;
        } else {
          p.group.visible = false;
          this.peddlerChoreo = null;
          return;
        }
      } else {
        const speed = 4.1;
        const step = Math.min(dist, speed * delta);
        pc.peddlerPos.x += (dx / dist) * step;
        pc.peddlerPos.z += (dz / dist) * step;
        p.group.rotation.y = dampAngle(p.group.rotation.y, Math.atan2(dx, dz), 9);
        legSwing = Math.sin(elapsed * 9.5) * 0.48;
        pc.peddlerPos.y = -3.4 + Math.abs(Math.sin(elapsed * 9.5)) * 0.04;
      }
    }

    p.group.position.copy(pc.peddlerPos);
    p.torso.rotation.x = THREE.MathUtils.damp(p.torso.rotation.x, torsoLean, 8, delta);
    p.head.rotation.x = THREE.MathUtils.damp(p.head.rotation.x, headPitch, 8, delta);
    p.mouth.scale.y = THREE.MathUtils.damp(p.mouth.scale.y, mouthOpen, 18, delta);
    p.leftLeg.rotation.x = THREE.MathUtils.damp(p.leftLeg.rotation.x, legSwing, 12, delta);
    p.rightLeg.rotation.x = THREE.MathUtils.damp(p.rightLeg.rotation.x, -legSwing, 12, delta);
  }

  private updateKidEncounter(delta: number, elapsed: number) {
    if (!this.kid) return;

    if (this.cameraShakeTimer > 0) {
      this.cameraShakeTimer = Math.max(0, this.cameraShakeTimer - delta);
    }

    if (!this.kidChoreo) {
      if (
        this.kidEnabled &&
        !this.cayciOrder &&
        !this.peddlerChoreo &&
        !this.peekChoreo &&
        !this.carChoreo &&
        !this.zabitaChoreo &&
        this.currentState &&
        (this.currentState.phase === 'DRAW_PHASE' || this.currentState.phase === 'ACTION_PHASE')
      ) {
        this.kidSpawnTimer -= delta;
        if (this.kidSpawnTimer <= 0) {
          this.kidSpawnTimer = 60 + Math.random() * 30;
          this.kid.group.visible = true;
          this.kid.group.rotation.set(0, 0, 0);
          this.kid.kidMoneyMesh.visible = false;
          this.kidChoreo = {
            phase: 'approaching',
            phaseElapsed: 0,
            nudgeSoundPlayed: false,
            pocketSoundPlayed: false,
            moneyGiven: false,
            kickImpactDone: false,
            calloutCleared: false,
            bubbleText: null,
            kidPos: new THREE.Vector3(-14.2, -3.4, 4.6),
            kidVel: new THREE.Vector3(),
            waypointIdx: 0,
          };
          this.kid.group.position.copy(this.kidChoreo.kidPos);
        }
      }
      return;
    }

    const kc = this.kidChoreo;
    const k = this.kid;

    if (
      this.currentState &&
      (this.currentState.phase === 'ROUND_OVER' || this.currentState.phase === 'MATCH_OVER') &&
      (kc.phase === 'approaching' || kc.phase === 'poking' || kc.phase === 'asking')
    ) {
      k.group.visible = false;
      k.kidMoneyMesh.visible = false;
      this.kidChoreo = null;
      this.lastKidBubble = null;
      this.callbacks.onKidAskingChange?.(false);
      this.callbacks.onKidBubble?.(null);
      this.desiredPreset = this.currentPreset;
      return;
    }

    kc.phaseElapsed += delta;

    const dampAngle = (cur: number, target: number, lambda: number) => {
      const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
      return cur + diff * (1 - Math.exp(-lambda * delta));
    };

    let legSwing = 0;
    let torsoLean = 0.04;
    let headPitch = 0;
    let rArmX = -0.1;
    let rArmZ = 0;
    let rForeX = -0.15;
    let lArmX = -0.1;
    let mouthOpen = 0.32;

    if (kc.phase === 'approaching') {
      const waypoints: [number, number][] = [
        [-6.2, 5.2],
        [-2.55, 5.55],
      ];
      const wp = waypoints[kc.waypointIdx];
      const dx = wp[0] - kc.kidPos.x;
      const dz = wp[1] - kc.kidPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.16) {
        if (kc.waypointIdx < waypoints.length - 1) {
          kc.waypointIdx += 1;
        } else {
          kc.phase = 'poking';
          kc.phaseElapsed = 0;
        }
      } else {
        const speed = 4.4;
        const step = Math.min(dist, speed * delta);
        kc.kidPos.x += (dx / dist) * step;
        kc.kidPos.z += (dz / dist) * step;
        k.group.rotation.y = dampAngle(k.group.rotation.y, Math.atan2(dx, dz), 9);
        legSwing = Math.sin(elapsed * 10.5) * 0.55;
        rArmX = -legSwing * 0.65;
        lArmX = legSwing * 0.65;
        kc.kidPos.y = -3.4 + Math.abs(Math.sin(elapsed * 10.5)) * 0.05;
      }
    } else if (kc.phase === 'poking') {
      const facePlayerRot = Math.atan2(-kc.kidPos.x, 6.6 - kc.kidPos.z);
      k.group.rotation.y = dampAngle(k.group.rotation.y, facePlayerRot, 10);
      kc.kidPos.y = -3.4;

      const nudge = Math.max(0, Math.sin(kc.phaseElapsed * 11.5));
      rArmX = -1.25 - nudge * 0.32;
      rForeX = -0.35 + nudge * 0.25;
      headPitch = -0.2;

      if (!kc.nudgeSoundPlayed && kc.phaseElapsed >= 0.22) {
        kc.nudgeSoundPlayed = true;
        this.cameraShakeTimer = 0.22;
        this.callbacks.onKidSound?.('nudge');
      }

      if (kc.phaseElapsed >= 0.85 && !this.draggingTile && !this.draggingSamovar) {
        kc.phase = 'asking';
        kc.phaseElapsed = 0;
        kc.bubbleText = 'Abi 50 Liran var mı? Cips alıcam.';
        this.callbacks.onKidAskingChange?.(true);
      }
    } else if (kc.phase === 'asking') {
      const faceCamRot = Math.atan2(0.35 - kc.kidPos.x, 8.05 - kc.kidPos.z);
      k.group.rotation.y = dampAngle(k.group.rotation.y, faceCamRot, 8);
      headPitch = -0.28 + Math.sin(elapsed * 2.2) * 0.03;
      torsoLean = 0.08;
      // Hopeful palm-out gesture
      rArmX = -0.82;
      rForeX = -0.68;
      if (kc.phaseElapsed < 2.3) {
        mouthOpen = 0.35 + Math.abs(Math.sin(kc.phaseElapsed * 15)) * 1.4;
      }
    } else if (kc.phase === 'giving_money') {
      const faceCamRot = Math.atan2(0.35 - kc.kidPos.x, 8.05 - kc.kidPos.z);
      k.group.rotation.y = dampAngle(k.group.rotation.y, faceCamRot, 8);
      const p = Math.min(1, kc.phaseElapsed / 1.95);
      headPitch = -0.25;
      rArmX = -0.92;
      rForeX = -0.58;
      if (p >= 0.68) {
        mouthOpen = 0.4 + Math.abs(Math.sin((p - 0.68) * 35)) * 1.4;
        kc.kidPos.y = -3.4 + Math.abs(Math.sin((p - 0.68) * 14)) * 0.14;
      }
      if (p >= 1) {
        kc.phase = 'leaving_happy';
        kc.phaseElapsed = 0;
        kc.waypointIdx = 0;
        kc.kidPos.y = -3.4;
        this.desiredPreset = this.currentPreset;
      }
    } else if (kc.phase === 'leaving_happy') {
      const exitWaypoints: [number, number][] = [
        [-6.2, 5.2],
        [-14.5, 4.6],
      ];
      const wp = exitWaypoints[kc.waypointIdx];
      const dx = wp[0] - kc.kidPos.x;
      const dz = wp[1] - kc.kidPos.z;
      const dist = Math.hypot(dx, dz);

      if (kc.phaseElapsed > 1.8) {
        kc.bubbleText = null;
      }

      if (dist < 0.2) {
        if (kc.waypointIdx < exitWaypoints.length - 1) {
          kc.waypointIdx += 1;
        } else {
          k.group.visible = false;
          k.kidMoneyMesh.visible = false;
          this.kidChoreo = null;
          this.callbacks.onKidResolved?.('paid');
          return;
        }
      } else {
        const speed = 4.9;
        const step = Math.min(dist, speed * delta);
        kc.kidPos.x += (dx / dist) * step;
        kc.kidPos.z += (dz / dist) * step;
        k.group.rotation.y = dampAngle(k.group.rotation.y, Math.atan2(dx, dz), 9);
        legSwing = Math.sin(elapsed * 12) * 0.62;
        rArmX = -0.75;
        lArmX = legSwing * 0.65;
        kc.kidPos.y = -3.4 + Math.abs(Math.sin(elapsed * 12)) * 0.08;
      }
    } else if (kc.phase === 'kicking_kid') {
      const t = kc.phaseElapsed;
      if (t < 0.82) {
        const faceCamRot = Math.atan2(-0.15 - kc.kidPos.x, 7.55 - kc.kidPos.z);
        k.group.rotation.y = dampAngle(k.group.rotation.y, faceCamRot, 10);
        headPitch = -0.35;
        rArmX = -1.1;
        lArmX = -1.1;
        mouthOpen = 1.25;
      } else {
        if (!kc.kickImpactDone) {
          kc.kickImpactDone = true;
          kc.bubbleText = 'Aaaaaaah!!';
          kc.kidVel.set(-10.8, 6.2, -0.9);
          this.cameraShakeTimer = 0.28;
          this.callbacks.onKidSound?.('kick');
        }
        // Parabolic launch through the left kahvehane doorway!
        kc.kidVel.y -= 12.0 * delta;
        kc.kidPos.addScaledVector(kc.kidVel, delta);
        if (kc.kidPos.y < -3.4) {
          kc.kidPos.y = -3.4;
          kc.kidVel.y *= -0.25;
        }
        k.group.rotation.z += 7.2 * delta;
        k.group.rotation.x -= 4.8 * delta;
        legSwing = Math.sin(elapsed * 22) * 0.85;
        rArmX = -2.2;
        lArmX = -2.2;
        mouthOpen = 1.65;
      }

      if (t >= 1.55 && !kc.calloutCleared) {
        kc.calloutCleared = true;
        this.callbacks.onPlayerCallout?.(null);
        this.desiredPreset = this.currentPreset;
      }

      if (t >= 2.25) {
        k.group.visible = false;
        k.group.rotation.set(0, 0, 0);
        this.kidChoreo = null;
        this.callbacks.onKidResolved?.('kicked');
        return;
      }
    }

    k.group.position.copy(kc.kidPos);
    k.torso.rotation.x = THREE.MathUtils.damp(k.torso.rotation.x, torsoLean, 9, delta);
    k.head.rotation.x = THREE.MathUtils.damp(k.head.rotation.x, headPitch, 9, delta);
    k.mouth.scale.y = THREE.MathUtils.damp(k.mouth.scale.y, mouthOpen, 18, delta);
    k.leftLeg.rotation.x = THREE.MathUtils.damp(k.leftLeg.rotation.x, legSwing, 14, delta);
    k.rightLeg.rotation.x = THREE.MathUtils.damp(k.rightLeg.rotation.x, -legSwing, 14, delta);
    k.leftArm.rotation.x = THREE.MathUtils.damp(k.leftArm.rotation.x, lArmX, 12, delta);
    k.rightArm.rotation.x = THREE.MathUtils.damp(k.rightArm.rotation.x, rArmX, 12, delta);
    k.rightArm.rotation.z = THREE.MathUtils.damp(k.rightArm.rotation.z, rArmZ, 12, delta);
    k.rightForearm.rotation.x = THREE.MathUtils.damp(k.rightForearm.rotation.x, rForeX, 12, delta);
  }

  private updateCarEncounter(delta: number, elapsed: number) {
    if (!this.driver) return;

    if (!this.carChoreo) {
      if (
        this.carEnabled &&
        !this.cayciOrder &&
        !this.kidChoreo &&
        !this.peddlerChoreo &&
        !this.peekChoreo &&
        !this.zabitaChoreo &&
        this.currentState &&
        this.currentState.currentTurn !== 0 &&
        (this.currentState.phase === 'DRAW_PHASE' || this.currentState.phase === 'ACTION_PHASE')
      ) {
        this.carSpawnTimer -= delta;
        if (this.carSpawnTimer <= 0) {
          this.carSpawnTimer = 58 + Math.random() * 34;
          this.driver.group.visible = true;
          this.driver.caughtKeyGroup.visible = false;
          this.carChoreo = {
            phase: 'approaching',
            phaseElapsed: 0,
            bubbleText: null,
            necatiReacted: false,
            hornPlayed: false,
            pocketSoundPlayed: false,
            keyLaunched: false,
            keyCaught: false,
            fadeStarted: false,
            fadeCleared: false,
            driverPos: new THREE.Vector3(-13.8, -3.4, 4.4),
            waypointIdx: 0,
          };
          this.driver.group.position.copy(this.carChoreo.driverPos);
          this.callbacks.onCarBusyChange?.(true);
        }
      }
      return;
    }

    const cc = this.carChoreo;
    const d = this.driver;

    if (
      this.currentState &&
      (this.currentState.phase === 'ROUND_OVER' || this.currentState.phase === 'MATCH_OVER') &&
      (cc.phase === 'approaching' || cc.phase === 'asking')
    ) {
      d.group.visible = false;
      this.carChoreo = null;
      this.lastCarDriverBubble = null;
      this.callbacks.onCarBusyChange?.(false);
      this.callbacks.onCarAskingChange?.(false);
      this.callbacks.onCarDriverBubble?.(null);
      this.desiredPreset = this.currentPreset;
      return;
    }

    cc.phaseElapsed += delta;

    const dampAngle = (cur: number, target: number, lambda: number) => {
      const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
      return cur + diff * (1 - Math.exp(-lambda * delta));
    };

    let legSwing = 0;
    let torsoLean = 0.05;
    let headPitch = 0;
    let rArmX = -0.15;
    let lArmX = -0.15;
    let mouthOpen = 0.32;

    if (cc.phase === 'approaching') {
      if (!cc.hornPlayed) {
        cc.hornPlayed = true;
        this.callbacks.onCarSound?.('horn');
      }
      const waypoints: [number, number][] = [
        [-8.2, 4.4],
        [-5.15, 4.45],
      ];
      const wp = waypoints[cc.waypointIdx];
      const dx = wp[0] - cc.driverPos.x;
      const dz = wp[1] - cc.driverPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.16) {
        if (cc.waypointIdx < waypoints.length - 1) {
          cc.waypointIdx += 1;
        } else {
          cc.phase = 'asking';
          cc.phaseElapsed = 0;
          cc.bubbleText = '34 plaka siyah araba kimin?! Kamyon geçemiyor!';
          this.callbacks.onCarAskingChange?.(true);
        }
      } else {
        const speed = 5.4;
        const step = Math.min(dist, speed * delta);
        cc.driverPos.x += (dx / dist) * step;
        cc.driverPos.z += (dz / dist) * step;
        d.group.rotation.y = dampAngle(d.group.rotation.y, Math.atan2(dx, dz), 11);
        legSwing = Math.sin(elapsed * 12) * 0.58;
        rArmX = -legSwing * 0.65;
        lArmX = legSwing * 0.65;
        cc.driverPos.y = -3.4 + Math.abs(Math.sin(elapsed * 12)) * 0.05;
      }
    } else if (cc.phase === 'asking') {
      const faceCamRot = Math.atan2(0.45 - cc.driverPos.x, 8.15 - cc.driverPos.z);
      d.group.rotation.y = dampAngle(d.group.rotation.y, faceCamRot, 8);
      cc.driverPos.y = -3.4;
      torsoLean = 0.1;
      rArmX = -0.95 + Math.sin(elapsed * 6.5) * 0.18;
      if (cc.phaseElapsed < 2.6) {
        mouthOpen = 0.35 + Math.abs(Math.sin(cc.phaseElapsed * 15)) * 1.4;
      }
      if (!cc.necatiReacted && cc.phaseElapsed >= 0.7) {
        cc.necatiReacted = true;
        this.callbacks.onCarNecatiReact?.();
      }
    } else if (cc.phase === 'throwing_key') {
      const faceCamRot = Math.atan2(-0.5 - cc.driverPos.x, 7.6 - cc.driverPos.z);
      d.group.rotation.y = dampAngle(d.group.rotation.y, faceCamRot, 10);
      const t = cc.phaseElapsed;

      if (t >= 0.55 && t < 1.35) {
        // Driver raises right hand ready to catch key
        rArmX = -1.45;
      }
      if (cc.keyLaunched && !cc.keyCaught && this.thrownKeyMesh) {
        const flightP = Math.min(1, (t - 0.8) / 0.55);
        d.rightHand.getWorldPosition(_vec3);
        const startX = -1.95;
        const startY = 1.55;
        const startZ = 5.1;
        this.thrownKeyMesh.position.set(
          THREE.MathUtils.lerp(startX, _vec3.x, flightP),
          THREE.MathUtils.lerp(startY, _vec3.y, flightP) + Math.sin(flightP * Math.PI) * 0.95,
          THREE.MathUtils.lerp(startZ, _vec3.z, flightP)
        );
        this.thrownKeyMesh.rotation.x += 18 * delta;
        this.thrownKeyMesh.rotation.z += 12 * delta;

        if (flightP >= 1) {
          cc.keyCaught = true;
          this.thrownKeyMesh.visible = false;
          d.caughtKeyGroup.visible = true;
          cc.bubbleText = 'Eyvallah abi ben çekerim!';
          this.callbacks.onCarSound?.('key');
          // Do not interrupt gameplay — free AI turns right as key is caught!
          this.callbacks.onCarBusyChange?.(false);
        }
      }

      if (cc.keyCaught) {
        mouthOpen = 0.4 + Math.abs(Math.sin(t * 14)) * 1.2;
      }

      if (t >= 2.25) {
        cc.phase = 'leaving_happy';
        cc.phaseElapsed = 0;
        cc.waypointIdx = 0;
        this.desiredPreset = this.currentPreset;
      }
    } else if (cc.phase === 'leaving_happy') {
      const exitWaypoints: [number, number][] = [
        [-8.2, 4.4],
        [-14.5, 4.5],
      ];
      const wp = exitWaypoints[cc.waypointIdx];
      const dx = wp[0] - cc.driverPos.x;
      const dz = wp[1] - cc.driverPos.z;
      const dist = Math.hypot(dx, dz);

      if (cc.phaseElapsed > 0.9) {
        cc.bubbleText = null;
      }

      if (dist < 0.2) {
        if (cc.waypointIdx < exitWaypoints.length - 1) {
          cc.waypointIdx += 1;
        } else {
          d.group.visible = false;
          d.caughtKeyGroup.visible = false;
          this.carChoreo = null;
          this.callbacks.onCarResolved?.('thrown');
          return;
        }
      } else {
        const speed = 5.6;
        const step = Math.min(dist, speed * delta);
        cc.driverPos.x += (dx / dist) * step;
        cc.driverPos.z += (dz / dist) * step;
        d.group.rotation.y = dampAngle(d.group.rotation.y, Math.atan2(dx, dz), 11);
        legSwing = Math.sin(elapsed * 12) * 0.58;
        rArmX = -legSwing * 0.55;
        lArmX = legSwing * 0.55;
        cc.driverPos.y = -3.4 + Math.abs(Math.sin(elapsed * 12)) * 0.05;
      }
    } else if (cc.phase === 'self_parking') {
      const t = cc.phaseElapsed;
      if (t >= 0.48 && !cc.fadeStarted) {
        cc.fadeStarted = true;
        this.callbacks.onCarFadeOverlay?.({ visible: true, text: 'Arabayı park ettin' });
      }
      if (t >= 2.48 && !cc.fadeCleared) {
        cc.fadeCleared = true;
        this.callbacks.onCarFadeOverlay?.({ visible: false });
        this.desiredPreset = this.currentPreset;
        this.callbacks.onCarResolved?.('parked');
      }
      if (t >= 3.15) {
        this.carChoreo = null;
        return;
      }
    }

    if (d.group.visible) {
      d.group.position.copy(cc.driverPos);
      d.torso.rotation.x = THREE.MathUtils.damp(d.torso.rotation.x, torsoLean, 9, delta);
      d.head.rotation.x = THREE.MathUtils.damp(d.head.rotation.x, headPitch, 9, delta);
      d.mouth.scale.y = THREE.MathUtils.damp(d.mouth.scale.y, mouthOpen, 18, delta);
      d.leftLeg.rotation.x = THREE.MathUtils.damp(d.leftLeg.rotation.x, legSwing, 14, delta);
      d.rightLeg.rotation.x = THREE.MathUtils.damp(d.rightLeg.rotation.x, -legSwing, 14, delta);
      d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, lArmX, 12, delta);
      d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, rArmX, 12, delta);
    }
  }

  private updateZabitaEncounter(delta: number, elapsed: number) {
    if (this.zabitaSealedTimer > 0) {
      this.zabitaSealedTimer = Math.max(0, this.zabitaSealedTimer - delta);
      if (this.zabitaAlertLight) {
        this.zabitaAlertLight.intensity =
          this.zabitaSealedTimer > 0 ? 1.8 + Math.abs(Math.sin(elapsed * 11)) * 4.2 : 0;
      }
      if (this.zabitaSealedTimer === 0) {
        this.callbacks.onZabitaStateChange?.({
          active: false,
          countdownSec: 0,
          cleared: false,
          sealedFlash: false,
        });
      }
    }

    if (!this.zabita) return;

    if (!this.zabitaChoreo) {
      if (
        this.zabitaEnabled &&
        !this.cayciOrder &&
        !this.kidChoreo &&
        !this.peddlerChoreo &&
        !this.peekChoreo &&
        !this.carChoreo &&
        this.zabitaSealedTimer <= 0 &&
        this.currentState &&
        (this.currentState.phase === 'DRAW_PHASE' || this.currentState.phase === 'ACTION_PHASE')
      ) {
        this.zabitaSpawnTimer -= delta;
        if (this.zabitaSpawnTimer <= 0) {
          this.zabitaSpawnTimer = 68 + Math.random() * 38;
          if (this.venue?.cayci) {
            this.venue.cayci.root.position.set(-11.2, -3.4, 4.4);
          }
          this.zabita.group.visible = false;
          this.zabitaChoreo = {
            phase: 'warning',
            phaseElapsed: 0,
            countdownRemaining: 3.0,
            lastHudSec: 3,
            cleared: false,
            whistleBlown: false,
            penaltyApplied: false,
            propsRestored: false,
            zabitaBubbleText: null,
            cayciBubbleText: 'Abiler zabıta geliyor, denetim var!',
            zabitaPos: new THREE.Vector3(-14.4, -3.4, 4.4),
            waypointIdx: 0,
          };
          this.callbacks.onZabitaBusyChange?.(true);
          this.callbacks.onZabitaStateChange?.({
            active: true,
            countdownSec: 3,
            cleared: false,
            sealedFlash: false,
          });
        }
      }
      return;
    }

    const zc = this.zabitaChoreo;
    const z = this.zabita;

    if (
      this.currentState &&
      (this.currentState.phase === 'ROUND_OVER' || this.currentState.phase === 'MATCH_OVER') &&
      zc.phase === 'warning'
    ) {
      z.group.visible = false;
      this.zabitaChoreo = null;
      this.tableClutterHidden = false;
      this.lastZabitaBubble = null;
      this.lastCayciAlertBubble = null;
      this.callbacks.onZabitaBusyChange?.(false);
      this.callbacks.onZabitaBubble?.(null);
      this.callbacks.onCayciAlertBubble?.(null);
      this.callbacks.onZabitaStateChange?.({
        active: false,
        countdownSec: 0,
        cleared: false,
        sealedFlash: false,
      });
      this.desiredPreset = this.currentPreset;
      return;
    }

    zc.phaseElapsed += delta;

    const dampAngle = (cur: number, target: number, lambda: number) => {
      const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
      return cur + diff * (1 - Math.exp(-lambda * delta));
    };

    let legSwing = 0;
    let headYaw = 0;
    let rightArmX = -0.1;
    let mouthOpen = 0.32;

    if (zc.phase === 'warning') {
      if (!zc.cleared) {
        zc.countdownRemaining = Math.max(0, zc.countdownRemaining - delta);
        const sec = Math.ceil(zc.countdownRemaining);
        if (sec !== zc.lastHudSec) {
          zc.lastHudSec = sec;
          this.callbacks.onZabitaStateChange?.({
            active: true,
            countdownSec: sec,
            cleared: false,
            sealedFlash: false,
          });
        }
        if (zc.countdownRemaining <= 0) {
          zc.phase = 'inspecting';
          zc.phaseElapsed = 0;
          zc.cayciBubbleText = null;
          z.group.visible = true;
          z.group.position.copy(zc.zabitaPos);
          this.callbacks.onZabitaStateChange?.({
            active: false,
            countdownSec: 0,
            cleared: false,
            sealedFlash: false,
          });
        }
      } else {
        // Player cleared table in time! Give brief moment for cups to drop & newspapers to open before Zabıta enters
        if (zc.phaseElapsed >= 0.9) {
          zc.phase = 'inspecting';
          zc.phaseElapsed = 0;
          zc.cayciBubbleText = null;
          z.group.visible = true;
          z.group.position.copy(zc.zabitaPos);
          this.callbacks.onZabitaStateChange?.({
            active: false,
            countdownSec: 0,
            cleared: true,
            sealedFlash: false,
          });
        }
      }
    } else if (zc.phase === 'inspecting') {
      const targetPos: [number, number] = zc.cleared ? [-5.4, 3.2] : [-3.8, 2.75];
      const dx = targetPos[0] - zc.zabitaPos.x;
      const dz = targetPos[1] - zc.zabitaPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.18 && zc.phaseElapsed < 2.2) {
        const step = Math.min(dist, 4.6 * delta);
        zc.zabitaPos.x += (dx / dist) * step;
        zc.zabitaPos.z += (dz / dist) * step;
        z.group.rotation.y = dampAngle(z.group.rotation.y, Math.atan2(dx, dz), 9);
        legSwing = Math.sin(elapsed * 9.5) * 0.48;
        zc.zabitaPos.y = -3.4 + Math.abs(Math.sin(elapsed * 9.5)) * 0.04;
      } else {
        zc.zabitaPos.y = -3.4;
        const faceTableRot = Math.atan2(0 - zc.zabitaPos.x, 0 - zc.zabitaPos.z);
        z.group.rotation.y = dampAngle(z.group.rotation.y, faceTableRot, 7);

        if (zc.cleared) {
          headYaw = Math.sin(zc.phaseElapsed * 3.1) * 0.72;
          if (!zc.zabitaBubbleText && zc.phaseElapsed >= 1.6) {
            zc.zabitaBubbleText = 'Her şey tertemiz, iyi günler.';
          }
          if (zc.zabitaBubbleText && zc.phaseElapsed < 3.4) {
            mouthOpen = 0.35 + Math.abs(Math.sin(zc.phaseElapsed * 13)) * 1.1;
          }
          if (zc.phaseElapsed >= 3.8) {
            zc.phase = 'leaving';
            zc.phaseElapsed = 0;
            zc.waypointIdx = 0;
            zc.zabitaBubbleText = null;
          }
        } else {
          if (!zc.whistleBlown) {
            zc.whistleBlown = true;
            this.cameraShakeTimer = 0.45;
            this.callbacks.onZabitaSound?.('whistle');
            zc.zabitaBubbleText = 'Denetim cezası! Herkese +10 yazıyorum!';
          }
          if (!zc.penaltyApplied && zc.phaseElapsed >= 1.65) {
            zc.penaltyApplied = true;
            this.zabitaSealedTimer = 5.0;
            this.callbacks.onZabitaStateChange?.({
              active: false,
              countdownSec: 0,
              cleared: false,
              sealedFlash: true,
            });
            this.callbacks.onZabitaResolved?.('caught');
          }
          rightArmX = -1.35 + Math.sin(elapsed * 10) * 0.15;
          mouthOpen = 0.4 + Math.abs(Math.sin(zc.phaseElapsed * 15)) * 1.3;
          if (zc.phaseElapsed >= 3.85) {
            zc.phase = 'leaving';
            zc.phaseElapsed = 0;
            zc.waypointIdx = 0;
            zc.zabitaBubbleText = null;
            this.desiredPreset = this.currentPreset;
            this.callbacks.onZabitaBusyChange?.(false);
          }
        }
      }
    } else if (zc.phase === 'leaving') {
      const exitWaypoints: [number, number][] = [
        [-8.0, 4.4],
        [-14.5, 4.4],
      ];
      const wp = exitWaypoints[zc.waypointIdx];
      const dx = wp[0] - zc.zabitaPos.x;
      const dz = wp[1] - zc.zabitaPos.z;
      const dist = Math.hypot(dx, dz);

      if (zc.cleared && !zc.propsRestored && zc.phaseElapsed >= 0.85) {
        zc.propsRestored = true;
        this.tableClutterHidden = false;
        zc.cayciBubbleText = 'Ucuz atlattık!';
        this.desiredPreset = this.currentPreset;
        this.callbacks.onZabitaBusyChange?.(false);
        this.callbacks.onZabitaResolved?.('escaped');
      }

      if (zc.phaseElapsed >= 2.6) {
        zc.cayciBubbleText = null;
      }

      if (dist < 0.2) {
        if (zc.waypointIdx < exitWaypoints.length - 1) {
          zc.waypointIdx += 1;
        } else {
          z.group.visible = false;
          this.tableClutterHidden = false;
          zc.cayciBubbleText = null;
          this.zabitaChoreo = null;
          return;
        }
      } else {
        const speed = 4.6;
        const step = Math.min(dist, speed * delta);
        zc.zabitaPos.x += (dx / dist) * step;
        zc.zabitaPos.z += (dz / dist) * step;
        z.group.rotation.y = dampAngle(z.group.rotation.y, Math.atan2(dx, dz), 9);
        legSwing = Math.sin(elapsed * 9.5) * 0.48;
        zc.zabitaPos.y = -3.4 + Math.abs(Math.sin(elapsed * 9.5)) * 0.04;
      }
    }

    if (z.group.visible) {
      z.group.position.copy(zc.zabitaPos);
      z.head.rotation.y = THREE.MathUtils.damp(z.head.rotation.y, headYaw, 7, delta);
      z.mouth.scale.y = THREE.MathUtils.damp(z.mouth.scale.y, mouthOpen, 18, delta);
      z.leftLeg.rotation.x = THREE.MathUtils.damp(z.leftLeg.rotation.x, legSwing, 12, delta);
      z.rightLeg.rotation.x = THREE.MathUtils.damp(z.rightLeg.rotation.x, -legSwing, 12, delta);
      z.rightArm.rotation.x = THREE.MathUtils.damp(z.rightArm.rotation.x, rightArmX, 10, delta);
    }
  }

  private emitOpponentHeadScreenPositions() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    if (this.callbacks.onHeadPositions && this.opponents.length >= 3) {
      const next: Record<Exclude<PlayerSeat, 0>, { x: number; y: number }> = {
        1: { x: 0, y: 0 },
        2: { x: 0, y: 0 },
        3: { x: 0, y: 0 },
      };

      for (const { seat, handle } of this.opponents) {
        handle.head.getWorldPosition(_vec3);
        _vec3.y += 0.68;
        _vec3.project(this.camera);
        if (_vec3.z > 1) {
          next[seat] = {
            x: _vec3.x < 0 ? w - 120 : 120,
            y: Math.round(h * 0.42),
          };
        } else {
          next[seat] = {
            x: Math.round((_vec3.x * 0.5 + 0.5) * w),
            y: Math.round((-_vec3.y * 0.5 + 0.5) * h),
          };
        }
      }

      const prev = this.lastHeadScreenPos;
      if (
        !prev ||
        Math.abs(prev[1].x - next[1].x) >= 2 ||
        Math.abs(prev[1].y - next[1].y) >= 2 ||
        Math.abs(prev[2].x - next[2].x) >= 2 ||
        Math.abs(prev[2].y - next[2].y) >= 2 ||
        Math.abs(prev[3].x - next[3].x) >= 2 ||
        Math.abs(prev[3].y - next[3].y) >= 2
      ) {
        this.lastHeadScreenPos = next;
        this.callbacks.onHeadPositions(next);
      }
    }

    if (this.callbacks.onDrawnTilePos) {
      const lookAtCayci = Boolean(
        this.cayciOrder &&
          (this.cayciOrder.phase === 'player_callout' || this.cayciOrder.phase === 'cayci_thumbsup')
      );
      const lookAtKid = Boolean(
        this.kidChoreo &&
          (this.kidChoreo.phase === 'asking' ||
            this.kidChoreo.phase === 'giving_money' ||
            (this.kidChoreo.phase === 'kicking_kid' && this.kidChoreo.phaseElapsed < 1.55))
      );
      const lookAtPeddler = Boolean(
        this.peddlerChoreo &&
          (this.peddlerChoreo.phase === 'asking' ||
            this.peddlerChoreo.phase === 'treating' ||
            this.peddlerChoreo.phase === 'declining')
      );
      const lookAtCar = Boolean(
        this.carChoreo &&
          (this.carChoreo.phase === 'asking' || this.carChoreo.phase === 'throwing_key')
      );
      const lookAtZabita = Boolean(
        this.zabitaChoreo &&
          (this.zabitaChoreo.phase === 'warning' || this.zabitaChoreo.phase === 'inspecting')
      );
      const entry =
        !lookAtCayci && !lookAtKid && !lookAtPeddler && !lookAtCar && !lookAtZabita && this.highlightedDrawnTileId
          ? this.playerRackMeshes.get(this.highlightedDrawnTileId)
          : undefined;
      if (entry) {
        entry.mesh.getWorldPosition(_vec3);
        _vec3.y += 0.34;
        _vec3.project(this.camera);
        if (_vec3.z <= 1 && Math.abs(_vec3.x) <= 1.02 && Math.abs(_vec3.y) <= 1.02) {
          const nextDrawn = {
            x: Math.round((_vec3.x * 0.5 + 0.5) * w),
            y: Math.round((-_vec3.y * 0.5 + 0.5) * h),
          };
          const prevD = this.lastDrawnScreenPos;
          if (!prevD || Math.abs(prevD.x - nextDrawn.x) >= 2 || Math.abs(prevD.y - nextDrawn.y) >= 2) {
            this.lastDrawnScreenPos = nextDrawn;
            this.callbacks.onDrawnTilePos(nextDrawn);
          }
        } else if (this.lastDrawnScreenPos !== null) {
          this.lastDrawnScreenPos = null;
          this.callbacks.onDrawnTilePos(null);
        }
      } else if (this.lastDrawnScreenPos !== null) {
        this.lastDrawnScreenPos = null;
        this.callbacks.onDrawnTilePos(null);
      }
    }

    if (this.callbacks.onKidBubble) {
      const bubbleText = this.kidChoreo?.bubbleText ?? null;
      if (this.kid && this.kid.group.visible && bubbleText) {
        this.kid.head.getWorldPosition(_vec3);
        _vec3.y += 0.56;
        _vec3.project(this.camera);
        if (_vec3.z <= 1 && Math.abs(_vec3.x) <= 1.05 && Math.abs(_vec3.y) <= 1.05) {
          const nextKid = {
            text: bubbleText,
            x: Math.round((_vec3.x * 0.5 + 0.5) * w),
            y: Math.round((-_vec3.y * 0.5 + 0.5) * h),
          };
          const prevK = this.lastKidBubble;
          if (
            !prevK ||
            prevK.text !== nextKid.text ||
            Math.abs(prevK.x - nextKid.x) >= 2 ||
            Math.abs(prevK.y - nextKid.y) >= 2
          ) {
            this.lastKidBubble = nextKid;
            this.callbacks.onKidBubble(nextKid);
          }
        } else if (this.lastKidBubble !== null) {
          this.lastKidBubble = null;
          this.callbacks.onKidBubble(null);
        }
      } else if (this.lastKidBubble !== null) {
        this.lastKidBubble = null;
        this.callbacks.onKidBubble(null);
      }
    }

    if (this.callbacks.onPeddlerBubble) {
      const pText = this.peddlerChoreo?.bubbleText ?? null;
      if (this.peddler && this.peddler.group.visible && pText) {
        this.peddler.head.getWorldPosition(_vec3);
        _vec3.y += 0.62;
        _vec3.project(this.camera);
        if (_vec3.z <= 1 && Math.abs(_vec3.x) <= 1.05 && Math.abs(_vec3.y) <= 1.05) {
          const nextP = {
            text: pText,
            x: Math.round((_vec3.x * 0.5 + 0.5) * w),
            y: Math.round((-_vec3.y * 0.5 + 0.5) * h),
          };
          const prevP = this.lastPeddlerBubble;
          if (
            !prevP ||
            prevP.text !== nextP.text ||
            Math.abs(prevP.x - nextP.x) >= 2 ||
            Math.abs(prevP.y - nextP.y) >= 2
          ) {
            this.lastPeddlerBubble = nextP;
            this.callbacks.onPeddlerBubble(nextP);
          }
        } else if (this.lastPeddlerBubble !== null) {
          this.lastPeddlerBubble = null;
          this.callbacks.onPeddlerBubble(null);
        }
      } else if (this.lastPeddlerBubble !== null) {
        this.lastPeddlerBubble = null;
        this.callbacks.onPeddlerBubble(null);
      }
    }

    if (this.callbacks.onCarDriverBubble) {
      const cText = this.carChoreo?.bubbleText ?? null;
      if (this.driver && this.driver.group.visible && cText) {
        this.driver.head.getWorldPosition(_vec3);
        _vec3.y += 0.62;
        _vec3.project(this.camera);
        if (_vec3.z <= 1 && Math.abs(_vec3.x) <= 1.08 && Math.abs(_vec3.y) <= 1.08) {
          const nextC = {
            text: cText,
            x: Math.round((_vec3.x * 0.5 + 0.5) * w),
            y: Math.round((-_vec3.y * 0.5 + 0.5) * h),
          };
          const prevC = this.lastCarDriverBubble;
          if (
            !prevC ||
            prevC.text !== nextC.text ||
            Math.abs(prevC.x - nextC.x) >= 2 ||
            Math.abs(prevC.y - nextC.y) >= 2
          ) {
            this.lastCarDriverBubble = nextC;
            this.callbacks.onCarDriverBubble(nextC);
          }
        } else if (this.lastCarDriverBubble !== null) {
          this.lastCarDriverBubble = null;
          this.callbacks.onCarDriverBubble(null);
        }
      } else if (this.lastCarDriverBubble !== null) {
        this.lastCarDriverBubble = null;
        this.callbacks.onCarDriverBubble(null);
      }
    }

    if (this.callbacks.onZabitaBubble) {
      const zText = this.zabitaChoreo?.zabitaBubbleText ?? null;
      if (this.zabita && this.zabita.group.visible && zText) {
        this.zabita.head.getWorldPosition(_vec3);
        _vec3.y += 0.65;
        _vec3.project(this.camera);
        if (_vec3.z <= 1 && Math.abs(_vec3.x) <= 1.08 && Math.abs(_vec3.y) <= 1.08) {
          const nextZ = {
            text: zText,
            x: Math.round((_vec3.x * 0.5 + 0.5) * w),
            y: Math.round((-_vec3.y * 0.5 + 0.5) * h),
          };
          const prevZ = this.lastZabitaBubble;
          if (
            !prevZ ||
            prevZ.text !== nextZ.text ||
            Math.abs(prevZ.x - nextZ.x) >= 2 ||
            Math.abs(prevZ.y - nextZ.y) >= 2
          ) {
            this.lastZabitaBubble = nextZ;
            this.callbacks.onZabitaBubble(nextZ);
          }
        } else if (this.lastZabitaBubble !== null) {
          this.lastZabitaBubble = null;
          this.callbacks.onZabitaBubble(null);
        }
      } else if (this.lastZabitaBubble !== null) {
        this.lastZabitaBubble = null;
        this.callbacks.onZabitaBubble(null);
      }
    }

    if (this.callbacks.onCayciAlertBubble) {
      const caText = this.zabitaChoreo?.cayciBubbleText ?? null;
      if (this.venue?.cayci && caText) {
        this.venue.cayci.head.getWorldPosition(_vec3);
        _vec3.y += 0.68;
        _vec3.project(this.camera);
        if (_vec3.z <= 1 && Math.abs(_vec3.x) <= 1.08 && Math.abs(_vec3.y) <= 1.08) {
          const nextCa = {
            text: caText,
            x: Math.round((_vec3.x * 0.5 + 0.5) * w),
            y: Math.round((-_vec3.y * 0.5 + 0.5) * h),
          };
          const prevCa = this.lastCayciAlertBubble;
          if (
            !prevCa ||
            prevCa.text !== nextCa.text ||
            Math.abs(prevCa.x - nextCa.x) >= 2 ||
            Math.abs(prevCa.y - nextCa.y) >= 2
          ) {
            this.lastCayciAlertBubble = nextCa;
            this.callbacks.onCayciAlertBubble(nextCa);
          }
        } else if (this.lastCayciAlertBubble !== null) {
          this.lastCayciAlertBubble = null;
          this.callbacks.onCayciAlertBubble(null);
        }
      } else if (this.lastCayciAlertBubble !== null) {
        this.lastCayciAlertBubble = null;
        this.callbacks.onCayciAlertBubble(null);
      }
    }

    if (this.callbacks.onBgHeadPositions && this.tvGoalEventTimer > 0 && this.venue?.bgPlayers?.length) {
      const sampleIndices = [0, 3].filter((idx) => idx < this.venue!.bgPlayers.length);
      const nextBg: { idx: number; x: number; y: number }[] = [];
      for (const idx of sampleIndices) {
        const bg = this.venue.bgPlayers[idx];
        bg.head.getWorldPosition(_vec3);
        _vec3.y += 0.68;
        _vec3.project(this.camera);
        if (_vec3.z <= 1 && Math.abs(_vec3.x) <= 1.05 && Math.abs(_vec3.y) <= 1.05) {
          nextBg.push({
            idx,
            x: Math.round((_vec3.x * 0.5 + 0.5) * w),
            y: Math.round((-_vec3.y * 0.5 + 0.5) * h),
          });
        }
      }
      const prevBg = this.lastBgHeadPos;
      const changed =
        !prevBg ||
        prevBg.length !== nextBg.length ||
        nextBg.some((b, i) => Math.abs(b.x - prevBg[i].x) >= 2 || Math.abs(b.y - prevBg[i].y) >= 2);
      if (changed) {
        this.lastBgHeadPos = nextBg;
        this.callbacks.onBgHeadPositions(nextBg);
      }
    }
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const delta = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.getElapsedTime();

      const lookAtCayci =
        this.cayciOrder &&
        (this.cayciOrder.phase === 'player_callout' || this.cayciOrder.phase === 'cayci_thumbsup');

      const lookAtKid =
        this.kidChoreo &&
        (this.kidChoreo.phase === 'asking' ||
          this.kidChoreo.phase === 'giving_money' ||
          (this.kidChoreo.phase === 'kicking_kid' && this.kidChoreo.phaseElapsed < 1.55));

      const lookAtPeddler =
        this.peddlerChoreo &&
        (this.peddlerChoreo.phase === 'asking' ||
          this.peddlerChoreo.phase === 'treating' ||
          this.peddlerChoreo.phase === 'declining');

      const lookAtPeek =
        this.peekChoreo &&
        (this.peekChoreo.phase === 'leaning_in' || this.peekChoreo.phase === 'revealing');

      const lookAtCar =
        this.carChoreo &&
        (this.carChoreo.phase === 'asking' ||
          this.carChoreo.phase === 'throwing_key' ||
          this.carChoreo.phase === 'self_parking');

      const lookAtZabita =
        this.zabitaChoreo &&
        (this.zabitaChoreo.phase === 'warning' || this.zabitaChoreo.phase === 'inspecting');

      let peekRoll = 0;

      if (lookAtPeek && this.peekChoreo) {
        const isRight = this.peekChoreo.targetSeat === 1;
        _targetPos.set(isRight ? 4.35 : -4.35, 3.15, 4.95);
        _targetLook.set(isRight ? 3.85 : -3.85, 0.58, -0.15);
        peekRoll = isRight ? -0.075 : 0.075;
        const lambda = 7.8;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, lambda, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, lambda, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, lambda, delta);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLook.x, lambda, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLook.y, lambda, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLook.z, lambda, delta);
      } else if (lookAtCar && this.carChoreo) {
        if (this.carChoreo.phase === 'self_parking') {
          const t = this.carChoreo.phaseElapsed;
          const standY = t < 0.55 ? THREE.MathUtils.lerp(4.15, 5.15, t / 0.55) : t < 2.55 ? 5.15 : 4.15;
          _targetPos.set(0, standY, 7.85);
          _targetLook.set(-1.5, 1.2, 2.2);
        } else {
          _targetPos.set(0.55, 3.98, 8.2);
          _targetLook.set(-2.55, 0.45, 3.35);
        }
        const lambda = 6.5;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, lambda, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, lambda, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, lambda, delta);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLook.x, lambda, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLook.y, lambda, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLook.z, lambda, delta);
      } else if (lookAtZabita && this.zabitaChoreo) {
        if (this.zabitaChoreo.phase === 'warning') {
          _targetPos.set(0.35, 4.1, 8.2);
          _targetLook.set(-1.85, 0.45, 2.1);
        } else {
          _targetPos.set(0.55, 4.0, 8.15);
          _targetLook.set(-2.35, 0.45, 2.45);
        }
        const lambda = 6.2;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, lambda, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, lambda, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, lambda, delta);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLook.x, lambda, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLook.y, lambda, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLook.z, lambda, delta);
      } else if (lookAtKid && this.kidChoreo) {
        if (this.kidChoreo.phase === 'kicking_kid') {
          _targetPos.set(-0.15, 4.95, 7.55);
          _targetLook.set(-2.35, -0.65, 5.45);
        } else {
          _targetPos.set(0.35, 3.65, 8.05);
          _targetLook.set(-2.35, 0.05, 5.45);
        }
        const lambda = 7.2;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, lambda, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, lambda, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, lambda, delta);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLook.x, lambda, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLook.y, lambda, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLook.z, lambda, delta);
      } else if (lookAtPeddler) {
        _targetPos.set(0.55, 3.95, 8.15);
        _targetLook.set(-2.45, 0.35, 3.85);
        const lambda = 6.2;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, lambda, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, lambda, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, lambda, delta);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLook.x, lambda, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLook.y, lambda, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLook.z, lambda, delta);
      } else if (lookAtCayci) {
        _targetPos.set(0.1, 3.85, 7.85);
        _targetLook.set(-5.85, 1.35, -9.4);
        const lambda = 6.5;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, lambda, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, lambda, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, lambda, delta);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLook.x, lambda, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLook.y, lambda, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLook.z, lambda, delta);
      } else if (this.desiredPreset) {
        const cfg = CAMERA_PRESETS[this.desiredPreset];
        _targetPos.set(...cfg.pos);
        _targetLook.set(...cfg.target);

        const lambda = 7.5;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetPos.x, lambda, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetPos.y, lambda, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetPos.z, lambda, delta);

        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLook.x, lambda, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLook.y, lambda, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLook.z, lambda, delta);

        if (
          this.camera.position.distanceTo(_targetPos) < 0.015 &&
          this.controls.target.distanceTo(_targetLook) < 0.015
        ) {
          this.desiredPreset = null;
        }
      }

      if (this.cameraShakeTimer > 0) {
        const mag = this.cameraShakeTimer * 0.25;
        this.camera.position.x += Math.sin(elapsed * 55) * mag;
        this.camera.position.y += Math.cos(elapsed * 62) * mag * 0.7;
      }

      if (this.venue?.emberLight) {
        this.venue.emberLight.intensity = 3.1 + Math.sin(elapsed * 7.2) * 0.45 + Math.cos(elapsed * 13.1) * 0.2;
      }

      this.updateAnimations(delta, elapsed);

      this.controls.update();
      if (peekRoll !== 0) {
        this.camera.rotateZ(peekRoll);
      }
      this.renderer.render(this.scene, this.camera);
      this.emitOpponentHeadScreenPositions();

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } catch {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();
    this.controls.dispose();
    if (this.venue) this.venue.dispose();
    this.fiftyLiraTex.dispose();
    this.textures.disposeAll();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
