import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { DesignDocModal } from './components/DesignDocModal';
import { GameHUD } from './components/GameHUD';
import { LobbyModal } from './components/LobbyModal';
import { ScoreboardModal } from './components/ScoreboardModal';
import { decideAIAction, decideAIDraw } from './core/ai';
import { createInitialMatchState, dispatchCommand, startNextRound } from './core/engine';
import { AI_PERSONAS, pickQuip } from './core/personas';
import { evaluateRackSlots } from './core/rackHelpers';
import {
  CameraPreset,
  ChatBubble,
  DrinkType,
  GameCommand,
  GameState,
  MatchConfig,
  PlayerSeat,
  PlayerStats,
} from './core/types';
import {
  loadActiveMatch,
  loadPlayerStats,
  saveActiveMatch,
  savePlayerStats,
} from './persistence/storage';
import { OkeyStage } from './scene/OkeyStage';

const DEFAULT_CONFIG: MatchConfig = {
  venueId: 'cinaralti',
  rackThemeId: 'ceviz',
  gameMode: 'tekli',
  multiplierMode: 'katlamasiz',
  difficulty: 'kalfa',
  totalRounds: 5,
  smartAssist: true,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<OkeyStage | null>(null);

  const [lobbyConfig, setLobbyConfig] = useState<MatchConfig>(DEFAULT_CONFIG);
  const [inLobby, setInLobby] = useState(true);
  const [gameState, setGameState] = useState<GameState>(() => createInitialMatchState(DEFAULT_CONFIG));
  const [stats, setStats] = useState<PlayerStats>(() => loadPlayerStats());
  const [hasSavedMatch, setHasSavedMatch] = useState<boolean>(() => loadActiveMatch() !== null);

  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [lastDrawnTileId, setLastDrawnTileId] = useState<string | null>(null);
  const [drawnTilePos, setDrawnTilePos] = useState<{ x: number; y: number } | null>(null);
  const [activeDrink, setActiveDrink] = useState<DrinkType>('tea');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('masa');
  const [muted, setMuted] = useState(false);
  const [tespihInHand, setTespihInHand] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [designDocOpen, setDesignDocOpen] = useState(false);
  const [bubbles, setBubbles] = useState<Partial<Record<PlayerSeat, ChatBubble>>>({});
  const [headPositions, setHeadPositions] = useState<
    Partial<Record<Exclude<PlayerSeat, 0>, { x: number; y: number }>>
  >({});
  const [toastError, setToastError] = useState<string | null>(null);
  const [playerCallout, setPlayerCallout] = useState<string | null>(null);
  const [kidAsking, setKidAsking] = useState(false);
  const [kidBubble, setKidBubble] = useState<{ text: string; x: number; y: number } | null>(null);
  const [morale, setMorale] = useState(60);
  const [peddlerBusy, setPeddlerBusy] = useState(false);
  const [peddlerAsking, setPeddlerAsking] = useState(false);
  const [peddlerBubble, setPeddlerBubble] = useState<{ text: string; x: number; y: number } | null>(null);
  const [peekBusy, setPeekBusy] = useState(false);
  const [peekCooldownSec, setPeekCooldownSec] = useState(0);
  const [carBusy, setCarBusy] = useState(false);
  const [carAsking, setCarAsking] = useState(false);
  const [carDriverBubble, setCarDriverBubble] = useState<{ text: string; x: number; y: number } | null>(null);
  const [carFadeOverlay, setCarFadeOverlay] = useState<{ visible: boolean; text?: string } | null>(null);
  const [zabitaBusy, setZabitaBusy] = useState(false);
  const [zabitaHudState, setZabitaHudState] = useState<{
    active: boolean;
    countdownSec: number;
    cleared: boolean;
    sealedFlash: boolean;
  }>({ active: false, countdownSec: 0, cleared: false, sealedFlash: false });
  const [zabitaBubble, setZabitaBubble] = useState<{ text: string; x: number; y: number } | null>(null);
  const [cayciAlertBubble, setCayciAlertBubble] = useState<{ text: string; x: number; y: number } | null>(null);
  const [bgHeadPositions, setBgHeadPositions] = useState<{ idx: number; x: number; y: number }[]>([]);
  const [bgReactionBubbles, setBgReactionBubbles] = useState<Record<number, string>>({});
  const [webglLost, setWebglLost] = useState(false);

  const stateRef = useRef(gameState);
  stateRef.current = gameState;
  const inLobbyRef = useRef(inLobby);
  inLobbyRef.current = inLobby;
  const selectedTileRef = useRef(selectedTileId);
  selectedTileRef.current = selectedTileId;
  const lastDrawnTileRef = useRef(lastDrawnTileId);
  lastDrawnTileRef.current = lastDrawnTileId;
  const tespihInHandRef = useRef(tespihInHand);
  tespihInHandRef.current = tespihInHand;
  const recentTeaAskSeatsRef = useRef<Set<PlayerSeat>>(new Set());

  const showBubble = useCallback((seat: PlayerSeat, text: string) => {
    if (!text) return;
    const ts = Date.now();
    if (seat !== 0) {
      stageRef.current?.triggerOpponentTalk(seat as Exclude<PlayerSeat, 0>, 2.8);
    }
    setBubbles((prev) => ({ ...prev, [seat]: { seat, text, timestamp: ts } }));
    window.setTimeout(() => {
      setBubbles((prev) => {
        if (prev[seat]?.timestamp !== ts) return prev;
        const next = { ...prev };
        delete next[seat];
        return next;
      });
    }, 2800);
  }, []);

  const showError = useCallback((msg: string) => {
    setToastError(msg);
    window.setTimeout(() => {
      setToastError((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const executeCommand = useCallback(
    (cmd: GameCommand) => {
      const curr = stateRef.current;
      const res = dispatchCommand(curr, cmd);
      const cmdSeat = 'seat' in cmd ? cmd.seat : null;
      if (!res.ok) {
        if (cmdSeat === 0 && res.error) showError(res.error);
        return false;
      }

      switch (res.eventTag) {
        case 'RACK_MOVE':
          soundEngine.playTileSlide();
          break;
        case 'RACK_SORT':
        case 'DRAW_CENTER':
        case 'DRAW_SIDE':
        case 'DISCARD':
          soundEngine.playTileClick(1, cmdSeat !== 0);
          break;
        case 'OPEN_SERIAL':
        case 'OPEN_PAIRS':
        case 'LAY_MELD':
        case 'EXTEND_MELD':
        case 'FINISH_NORMAL':
        case 'FINISH_OKEY':
          soundEngine.playTileSlam();
          break;
        case 'PENALTY_OKEY':
        case 'PENALTY_WORKABLE':
        case 'PENALTY_SIDE_RETURN':
        case 'PENALTY_PEEK':
        case 'PENALTY_ZABITA':
          soundEngine.playTableKnock();
          break;
      }

      if (cmdSeat !== null && cmdSeat !== 0) {
        const aiSeat = cmdSeat as Exclude<PlayerSeat, 0>;
        if (cmd.type === 'DRAW_FROM_CENTER' || cmd.type === 'DRAW_FROM_SIDE') {
          stageRef.current?.triggerOpponentActionAnim(aiSeat, 'draw');
        } else if (cmd.type === 'DISCARD_TILE') {
          stageRef.current?.triggerOpponentActionAnim(aiSeat, 'discard');
        } else if (cmd.type === 'OPEN_HAND' || cmd.type === 'LAY_MELD' || cmd.type === 'EXTEND_MELD') {
          stageRef.current?.triggerOpponentActionAnim(aiSeat, 'open');
        }

        const personaId = AI_PERSONAS[aiSeat].id;
        if (res.eventTag === 'OPEN_SERIAL') showBubble(cmdSeat, pickQuip(personaId, 'onOpen'));
        else if (res.eventTag === 'OPEN_PAIRS') showBubble(cmdSeat, pickQuip(personaId, 'onPairOpen'));
        else if (res.eventTag === 'DRAW_SIDE') showBubble(cmdSeat, pickQuip(personaId, 'onSideTake'));
        else if (res.eventTag === 'PENALTY_WORKABLE') showBubble(cmdSeat, pickQuip(personaId, 'onWorkablePenalty'));
        else if (res.eventTag === 'FINISH_NORMAL' || res.eventTag === 'FINISH_OKEY') {
          showBubble(cmdSeat, pickQuip(personaId, 'onFinish'));
        } else if (res.eventTag === 'DISCARD' && Math.random() < 0.38) {
          showBubble(cmdSeat, pickQuip(personaId, 'onChatter'));
        }
      }

      if (cmdSeat === 0) {
        if (cmd.type === 'DRAW_FROM_CENTER') {
          const prevIds = new Set(curr.players[0].hand.map((t) => t.id));
          const newTile = res.state.players[0].hand.find((t) => !prevIds.has(t.id));
          if (newTile) {
            setLastDrawnTileId(newTile.id);
            stageRef.current?.setHighlightedDrawnTile(newTile.id);
          }
        } else if (
          cmd.type === 'SORT_RACK' ||
          cmd.type === 'OPEN_HAND' ||
          cmd.type === 'LAY_MELD' ||
          cmd.type === 'DISCARD_TILE' ||
          cmd.type === 'EXTEND_MELD'
        ) {
          setLastDrawnTileId(null);
          stageRef.current?.setHighlightedDrawnTile(null);
        }
      }

      if (res.state.phase === 'ROUND_OVER' || res.state.phase === 'MATCH_OVER') {
        setLastDrawnTileId(null);
        stageRef.current?.setHighlightedDrawnTile(null);
        const lastSummary = res.state.roundHistory[res.state.roundHistory.length - 1];
        setStats((prev) => {
          const next = { ...prev };
          if (lastSummary?.winnerSeat === 0) {
            next.roundsWon += 1;
            next.kahvePoints += 60;
            if (lastSummary.finishType === 'okey' || lastSummary.finishType === 'elden_okey') {
              next.okeyFinishes += 1;
              next.kahvePoints += 40;
            }
            if (lastSummary.finishType === 'elden' || lastSummary.finishType === 'elden_okey') {
              next.eldenFinishes += 1;
            }
          }
          if (res.state.phase === 'MATCH_OVER') {
            next.matchesPlayed += 1;
            const scores = [0, 1, 2, 3].map((s) => res.state.players[s as PlayerSeat].totalScore);
            if (scores[0] <= Math.min(...scores)) {
              next.matchesWon += 1;
              next.kahvePoints += 120;
            }
          }
          savePlayerStats(next);
          return next;
        });
        window.setTimeout(() => setScoreboardOpen(true), 550);
      }

      setGameState(res.state);
      saveActiveMatch(res.state);
      return true;
    },
    [showBubble, showError]
  );

  const handleDrinkTea = useCallback(() => {
    if (inLobbyRef.current) return;
    const p0 = stateRef.current.players[0];
    if (p0.teaLevel <= 5) {
      showError('Bardağın boşaldı! Ortadaki semaveri tutup bardağına sürükleyerek çay koy.');
      return;
    }

    stageRef.current?.triggerPlayerTeaDrink();
    window.setTimeout(() => soundEngine.playTeaSip(), 650);
    window.setTimeout(() => soundEngine.playTeaClink(), 1550);

    setStats((prev) => {
      const next = { ...prev, teaDrunk: prev.teaDrunk + 1 };
      savePlayerStats(next);
      return next;
    });

    setGameState((prev) => {
      const nextLevel = Math.max(0, prev.players[0].teaLevel - 34);
      return {
        ...prev,
        players: {
          ...prev.players,
          0: {
            ...prev.players[0],
            teaLevel: nextLevel,
            teaRefilling: false,
          },
        },
        lastActionNote:
          nextLevel <= 5
            ? 'Çayın bitti. Ortadaki semaveri tutup bardağına sürükleyerek taze çay koyabilirsin.'
            : 'Tavşan kanı çayından bir yudum aldın.',
      };
    });
  }, [showError]);

  const handleOpponentDrinkTea = useCallback((seat: Exclude<PlayerSeat, 0>) => {
    if (inLobbyRef.current) return;
    soundEngine.playTeaClink();
    setGameState((prev) => {
      const nextLevel = Math.max(0, prev.players[seat].teaLevel - 35);
      return {
        ...prev,
        players: {
          ...prev.players,
          [seat]: {
            ...prev.players[seat],
            teaLevel: nextLevel,
          },
        },
      };
    });
  }, []);

  const handleRefillTea = useCallback(
    (seat: PlayerSeat) => {
      soundEngine.playTeaPour(1.05);
      setGameState((prev) => ({
        ...prev,
        players: {
          ...prev.players,
          [seat]: {
            ...prev.players[seat],
            teaLevel: 100,
            teaRefilling: false,
          },
        },
        lastActionNote:
          seat === 0
            ? 'Semaverden ince belli bardağa taze tavşan kanı çay doldurdun.'
            : `${prev.players[seat].name} semaverden çayını tazeledi.`,
      }));
      if (seat !== 0 && !recentTeaAskSeatsRef.current.has(seat)) {
        const persona = AI_PERSONAS[seat as Exclude<PlayerSeat, 0>];
        showBubble(seat, pickQuip(persona.id, 'onTea'));
      }
    },
    [showBubble]
  );

  const handlePlayTespih = useCallback(() => {
    soundEngine.playTespihClick();
  }, []);

  const handleToggleTespihButton = useCallback(() => {
    if (!tespihInHandRef.current) {
      setTespihInHand(true);
      stageRef.current?.setTespihInHand(true);
      soundEngine.playTespihClick();
    } else {
      // Pull beads a couple times or put back via second action
      soundEngine.playTespihClick();
    }
  }, []);

  const handlePutDownTespih = useCallback(() => {
    setTespihInHand(false);
    stageRef.current?.setTespihInHand(false);
    soundEngine.playTespihClick();
  }, []);

  const handleOrderDrink = useCallback((drink: DrinkType) => {
    const drinkNames: Record<DrinkType, string> = {
      tea: 'Tavşan Kanı Çay',
      turkish_coffee: 'Türk Kahvesi',
      oralet: 'Portakallı Oralet',
      nescafe: 'Nescafe',
    };

    stageRef.current?.startCayciOrderSequence(drink, drinkNames[drink]);
    setGameState((prev) => ({
      ...prev,
      lastActionNote: `Çaycı ustaya seslendin: "${drinkNames[drink]}" hazırlanıyor...`,
    }));
  }, []);

  const handleKnockTable = useCallback(() => {
    soundEngine.playTableKnock();
    const curr = stateRef.current;
    if (curr.currentTurn !== 0) {
      const persona = AI_PERSONAS[curr.currentTurn as Exclude<PlayerSeat, 0>];
      showBubble(curr.currentTurn, pickQuip(persona.id, 'onKnockReaction'));
    }
  }, [showBubble]);

  // Mount Three.js OkeyStage once
  useEffect(() => {
    const el = canvasMountRef.current;
    if (!el) return;

    const stage = new OkeyStage(el, {
      onSelectTile: (id) => {
        setSelectedTileId(id);
        stage.setSelectedTile(id);
        if (id && id === lastDrawnTileRef.current) {
          setLastDrawnTileId(null);
          stage.setHighlightedDrawnTile(null);
        }
        if (id) soundEngine.playTileClick(1.18, false);
      },
      onTouchTile: (tileId) => {
        if (tileId === lastDrawnTileRef.current) {
          setLastDrawnTileId(null);
          stage.setHighlightedDrawnTile(null);
        }
      },
      onMoveRackTile: (fromSlot, toSlot) => {
        executeCommand({ type: 'MOVE_RACK_TILE', seat: 0, fromSlot, toSlot });
      },
      onDiscardTile: (tileId) => {
        if (inLobbyRef.current) return;
        executeCommand({ type: 'DISCARD_TILE', seat: 0, tileId });
        setSelectedTileId(null);
        stage.setSelectedTile(null);
      },
      onDrawCenter: () => {
        if (inLobbyRef.current) return;
        const emptySlot = stateRef.current.players[0].rackSlots.findIndex((s) => s === null);
        if (executeCommand({ type: 'DRAW_FROM_CENTER', seat: 0 })) {
          if (emptySlot !== -1) stage.triggerHandMoveToSlot(emptySlot);
        }
      },
      onDrawSide: () => {
        if (inLobbyRef.current) return;
        const emptySlot = stateRef.current.players[0].rackSlots.findIndex((s) => s === null);
        if (executeCommand({ type: 'DRAW_FROM_SIDE', seat: 0 })) {
          if (emptySlot !== -1) stage.triggerHandMoveToSlot(emptySlot);
        }
      },
      onExtendMeld: (meldId) => {
        if (inLobbyRef.current) return;
        const tid = selectedTileRef.current;
        if (!tid) return;
        const ok = executeCommand({ type: 'EXTEND_MELD', seat: 0, meldId, tileId: tid });
        if (ok) {
          setSelectedTileId(null);
          stage.setSelectedTile(null);
        }
      },
      onDrinkTea: handleDrinkTea,
      onRefillTea: handleRefillTea,
      onOpponentDrinkTea: handleOpponentDrinkTea,
      onOpponentAskTea: (askerSeat, pourerSeat) => {
        if (inLobbyRef.current) return;
        recentTeaAskSeatsRef.current.add(askerSeat);
        const persona = AI_PERSONAS[askerSeat];
        showBubble(askerSeat, pickQuip(persona.id, 'onTeaAsk'));
        setGameState((prev) => ({
          ...prev,
          lastActionNote: `${prev.players[askerSeat].name}, ${prev.players[pourerSeat].name}'den çay rica etti.`,
        }));
      },
      onOpponentThankTea: (seat) => {
        recentTeaAskSeatsRef.current.delete(seat);
        if (inLobbyRef.current) return;
        const persona = AI_PERSONAS[seat];
        showBubble(seat, pickQuip(persona.id, 'onTeaThank'));
        setGameState((prev) => ({
          ...prev,
          lastActionNote: `${prev.players[seat].name}'in çayı da semaverden tazelendi.`,
        }));
      },
      onToggleTespih: (inHand) => setTespihInHand(inHand),
      onPlayTespih: handlePlayTespih,
      onKnockTable: handleKnockTable,
      onHeadPositions: (positions) => setHeadPositions(positions),
      onDrawnTilePos: (pos) => setDrawnTilePos(pos),
      onPlayerCallout: (text) => setPlayerCallout(text),
      onKidAskingChange: (asking) => setKidAsking(asking),
      onKidBubble: (bubble) => setKidBubble(bubble),
      onKidSound: (kind) => {
        if (kind === 'nudge') soundEngine.playKidNudge();
        else if (kind === 'pocket') soundEngine.playPocketRustle();
        else if (kind === 'give') soundEngine.playMoneyGive();
        else if (kind === 'kick') soundEngine.playKidKick();
      },
      onKidResolved: (outcome) => {
        setGameState((prev) => ({
          ...prev,
          lastActionNote:
            outcome === 'paid'
              ? 'Mahalle çocuğuna cips için 50 TL harçlık verdin.'
              : 'Mahalle çocuğunu tekmeleyip kahvehaneden uğurladın!',
        }));
      },
      onPeddlerBusyChange: (busy) => setPeddlerBusy(busy),
      onPeddlerAskingChange: (asking) => setPeddlerAsking(asking),
      onPeddlerBubble: (bubble) => setPeddlerBubble(bubble),
      onPeddlerNecatiReact: () => showBubble(1, 'Tam el açacaktık, sırası mı kardeşim!'),
      onPeddlerSound: (kind) => {
        if (kind === 'pocket') soundEngine.playPocketRustle();
        else if (kind === 'give') soundEngine.playMoneyGive();
        else if (kind === 'plates') soundEngine.playPlateSet();
      },
      onPeddlerResolved: (outcome) => {
        if (outcome === 'treated') {
          setMorale((m) => Math.min(100, m + 25));
          setStats((prev) => {
            const next = { ...prev, kahvePoints: prev.kahvePoints + 25 };
            savePlayerStats(next);
            return next;
          });
          setGameState((prev) => ({
            ...prev,
            lastActionNote: 'Masaya halka tatlısı ısmarladın, keyifler yerinde!',
          }));
        } else {
          setGameState((prev) => ({
            ...prev,
            lastActionNote: 'Seyyar satıcıya teşekkür edip uğurladın.',
          }));
        }
      },
      onTvGoalEvent: () => {
        soundEngine.playTvGoalShout();
        const quips = ['Helal be!', 'Ofsayt hocam ofsayt!', 'Haydi be!'];
        const shuffled = [...quips].sort(() => Math.random() - 0.5);
        showBubble(1, shuffled[0]);
        showBubble(2, shuffled[1]);
        showBubble(3, shuffled[2]);
        setBgReactionBubbles({
          0: 'Helal be!',
          3: 'Haydi be!',
        });
        window.setTimeout(() => {
          setBgReactionBubbles({});
        }, 2300);
        setGameState((prev) => ({
          ...prev,
          lastActionNote: 'Kıraathanede gol sesi yükseldi!',
        }));
      },
      onBgHeadPositions: (positions) => setBgHeadPositions(positions),
      onPeekBusyChange: (busy) => setPeekBusy(busy),
      onPeekResult: (outcome, culpritSeat) => {
        if (outcome === 'success') {
          setGameState((prev) => ({
            ...prev,
            lastActionNote: 'Çaktırmadan eline göz attın!',
          }));
        } else {
          soundEngine.playNewspaperSlam();
          showBubble(culpritSeat, 'Ne bakıyorsun lan taşlarıma?!');
          executeCommand({ type: 'PEEK_PENALTY', seat: 0, points: 20 });
        }
      },
      onCarBusyChange: (busy) => setCarBusy(busy),
      onCarAskingChange: (asking) => setCarAsking(asking),
      onCarDriverBubble: (bubble) => setCarDriverBubble(bubble),
      onCarNecatiReact: () => showBubble(1, 'Senin araba değil mi o?'),
      onCarSound: (kind) => {
        if (kind === 'horn') soundEngine.playCarHorn();
        else if (kind === 'pocket') soundEngine.playPocketRustle();
        else if (kind === 'key') soundEngine.playKeyJingle();
      },
      onCarFadeOverlay: (overlay) => setCarFadeOverlay(overlay),
      onCarResolved: (outcome) => {
        if (outcome === 'parked') {
          setMorale(100);
          setGameState((prev) => ({
            ...prev,
            lastActionNote: 'Arabanı dışarı çıkıp park ettin, keyfin ve moralin yerine geldi!',
          }));
        } else {
          setGameState((prev) => ({
            ...prev,
            lastActionNote: 'Anahtarı şoföre fırlattın, oyun kesintisiz devam ediyor.',
          }));
        }
      },
      onZabitaBusyChange: (busy) => setZabitaBusy(busy),
      onZabitaStateChange: (zState) => setZabitaHudState(zState),
      onZabitaBubble: (bubble) => setZabitaBubble(bubble),
      onCayciAlertBubble: (bubble) => setCayciAlertBubble(bubble),
      onZabitaSound: (kind) => {
        if (kind === 'whoosh') soundEngine.playTableClearWhoosh();
        else if (kind === 'whistle') soundEngine.playZabitaWhistle();
      },
      onZabitaResolved: (outcome) => {
        if (outcome === 'escaped') {
          setGameState((prev) => ({
            ...prev,
            lastActionNote: 'Masayı son anda toparladın, zabıta denetiminden ucuz atlattık!',
          }));
        } else {
          executeCommand({ type: 'ZABITA_PENALTY', points: 10 });
        }
      },
      onDrinkDelivered: (drink) => {
        const drinkNames: Record<DrinkType, string> = {
          tea: 'Tavşan Kanı Çay',
          turkish_coffee: 'Türk Kahvesi',
          oralet: 'Portakallı Oralet',
          nescafe: 'Nescafe',
        };
        setActiveDrink(drink);
        soundEngine.playTeaClink();
        setGameState((prev) => ({
          ...prev,
          players: {
            ...prev.players,
            0: {
              ...prev.players[0],
              teaLevel: 100,
              teaRefilling: false,
            },
          },
          lastActionNote: `Çaycı usta taze ${drinkNames[drink]} ikramını masana bıraktı.`,
        }));
      },
      onContextLost: () => setWebglLost(true),
    });

    stageRef.current = stage;
    stage.syncState(stateRef.current);

    return () => {
      stage.dispose();
      stageRef.current = null;
      soundEngine.stopAmbience();
    };
  }, [
    executeCommand,
    handleDrinkTea,
    handleKnockTable,
    handleOpponentDrinkTea,
    handlePlayTespih,
    handleRefillTea,
    showBubble,
  ]);

  useEffect(() => {
    if (!stageRef.current) return;
    if (inLobby) {
      stageRef.current.syncState({
        ...gameState,
        config: lobbyConfig,
      });
    } else {
      stageRef.current.syncState(gameState);
    }
  }, [gameState, inLobby, lobbyConfig]);

  useEffect(() => {
    stageRef.current?.setCameraPreset(cameraPreset);
  }, [cameraPreset]);

  useEffect(() => {
    stageRef.current?.setKidEncounterEnabled(!inLobby);
    stageRef.current?.setPeddlerEncounterEnabled(!inLobby);
    stageRef.current?.setTvMatchEnabled(!inLobby);
    stageRef.current?.setCarEncounterEnabled(!inLobby);
    stageRef.current?.setZabitaEncounterEnabled(!inLobby);
  }, [inLobby]);

  useEffect(() => {
    if (peekCooldownSec <= 0) return;
    const id = window.setTimeout(() => {
      setPeekCooldownSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearTimeout(id);
  }, [peekCooldownSec]);

  const handlePeekOpponent = useCallback(() => {
    if (inLobbyRef.current || peekCooldownSec > 0) return;
    const started = stageRef.current?.startPeekOpponent();
    if (started) {
      setPeekCooldownSec(20);
    }
  }, [peekCooldownSec]);

  // AI Turn Loop
  useEffect(() => {
    if (inLobby || kidAsking || peddlerBusy || peekBusy || carBusy || zabitaBusy) return;
    if (gameState.phase !== 'DRAW_PHASE' && gameState.phase !== 'ACTION_PHASE') return;
    if (gameState.currentTurn === 0) return;

    const seat = gameState.currentTurn as Exclude<PlayerSeat, 0>;
    const persona = AI_PERSONAS[seat];
    const delay = gameState.phase === 'DRAW_PHASE' ? persona.paceMs * 0.75 : persona.paceMs;

    const timer = window.setTimeout(() => {
      const latest = stateRef.current;
      if (latest.currentTurn !== seat) return;
      if (latest.phase === 'DRAW_PHASE') {
        const cmd = decideAIDraw(latest, seat);
        executeCommand(cmd);
      } else if (latest.phase === 'ACTION_PHASE') {
        const cmd = decideAIAction(latest, seat);
        executeCommand(cmd);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [gameState.currentTurn, gameState.phase, gameState.turnNumber, gameState.players, inLobby, kidAsking, peddlerBusy, peekBusy, carBusy, zabitaBusy, executeCommand]);

  const rackEval = useMemo(
    () => evaluateRackSlots(gameState.players[0].rackSlots, gameState.okeyDef),
    [gameState.players, gameState.okeyDef]
  );

  const handleStartMatch = () => {
    const fresh = createInitialMatchState(lobbyConfig);
    setGameState(fresh);
    saveActiveMatch(fresh);
    setHasSavedMatch(true);
    setMorale(60);
    setPeekCooldownSec(0);
    setSelectedTileId(null);
    setLastDrawnTileId(null);
    stageRef.current?.setSelectedTile(null);
    stageRef.current?.setHighlightedDrawnTile(null);
    setScoreboardOpen(false);
    setInLobby(false);
    soundEngine.startAmbience(lobbyConfig.venueId);
    soundEngine.playTileSlam();
  };

  const handleResumeMatch = () => {
    const saved = loadActiveMatch();
    if (!saved) return;
    setGameState(saved);
    setLobbyConfig(saved.config);
    setSelectedTileId(null);
    setLastDrawnTileId(null);
    stageRef.current?.setSelectedTile(null);
    stageRef.current?.setHighlightedDrawnTile(null);
    setScoreboardOpen(false);
    setInLobby(false);
    soundEngine.startAmbience(saved.config.venueId);
  };

  const handleOpenSerial = () => {
    const groups = rackEval.serialGroups.map((g) => g.tiles);
    if (groups.length === 0) return;
    executeCommand({ type: 'OPEN_HAND', seat: 0, groups, mode: 'serial' });
    setSelectedTileId(null);
    stageRef.current?.setSelectedTile(null);
  };

  const handleOpenPairs = () => {
    const groups = rackEval.pairGroups.map((g) => g.tiles);
    if (groups.length === 0) return;
    executeCommand({ type: 'OPEN_HAND', seat: 0, groups, mode: 'pairs' });
    setSelectedTileId(null);
    stageRef.current?.setSelectedTile(null);
  };

  const handleLayMeld = () => {
    const first = rackEval.serialGroups[0];
    if (!first) return;
    executeCommand({ type: 'LAY_MELD', seat: 0, tiles: first.tiles });
    setSelectedTileId(null);
    stageRef.current?.setSelectedTile(null);
  };

  const handleExtendSelected = (meldId: string) => {
    if (!selectedTileId) return;
    const ok = executeCommand({ type: 'EXTEND_MELD', seat: 0, meldId, tileId: selectedTileId });
    if (ok) {
      setSelectedTileId(null);
      stageRef.current?.setSelectedTile(null);
    }
  };

  const handleDiscardSelected = () => {
    if (!selectedTileId) return;
    stageRef.current?.triggerHandMoveToDiscard();
    const ok = executeCommand({ type: 'DISCARD_TILE', seat: 0, tileId: selectedTileId });
    if (ok) {
      setSelectedTileId(null);
      stageRef.current?.setSelectedTile(null);
    }
  };

  const handleNextRound = () => {
    const next = startNextRound(gameState);
    setGameState(next);
    saveActiveMatch(next);
    setSelectedTileId(null);
    stageRef.current?.setSelectedTile(null);
    setScoreboardOpen(false);
    soundEngine.playTileSlam();
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#120e0b]">
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {webglLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#120e0b] p-6 text-center">
          <div className="max-w-md space-y-3">
            <h2 className="font-display text-xl text-amber-100">3D Sahne Bağlantısı Kesildi</h2>
            <p className="text-sm text-[#b7a68e]">
              Tarayıcı WebGL bağlamını askıya aldı. Sayfayı yenileyerek kaldığınız maça devam edebilirsiniz.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium"
            >
              Sahneyi Yenile
            </button>
          </div>
        </div>
      )}

      {inLobby ? (
        <LobbyModal
          config={lobbyConfig}
          stats={stats}
          hasSavedMatch={hasSavedMatch}
          onChangeConfig={setLobbyConfig}
          onStartMatch={handleStartMatch}
          onResumeMatch={handleResumeMatch}
          onOpenDesignDoc={() => setDesignDocOpen(true)}
        />
      ) : (
        <GameHUD
          state={gameState}
          rackEval={rackEval}
          selectedTileId={selectedTileId}
          cameraPreset={cameraPreset}
          muted={muted}
          bubbles={bubbles}
          headPositions={headPositions}
          drawnTilePos={drawnTilePos}
          hasDrawnTileTag={Boolean(lastDrawnTileId)}
          activeDrink={activeDrink}
          playerCallout={playerCallout}
          kidAsking={kidAsking}
          kidBubble={kidBubble}
          morale={morale}
          peddlerAsking={peddlerAsking}
          peddlerBubble={peddlerBubble}
          bgHeadPositions={bgHeadPositions}
          bgReactionBubbles={bgReactionBubbles}
          peekCooldownSec={peekCooldownSec}
          peekBusy={peekBusy}
          carAsking={carAsking}
          carDriverBubble={carDriverBubble}
          carFadeOverlay={carFadeOverlay}
          zabitaState={zabitaHudState}
          zabitaBubble={zabitaBubble}
          cayciAlertBubble={cayciAlertBubble}
          toastError={toastError}
          tespihInHand={tespihInHand}
          onResolveKid={(choice) => stageRef.current?.resolveKidEncounter(choice)}
          onResolvePeddler={(choice) => stageRef.current?.resolvePeddlerEncounter(choice)}
          onResolveCar={(choice) => stageRef.current?.resolveCarEncounter(choice)}
          onZabitaClear={() => stageRef.current?.triggerZabitaClearTable()}
          onPeekOpponent={handlePeekOpponent}
          onDrawCenter={() => {
            const emptySlot = stateRef.current.players[0].rackSlots.findIndex((s) => s === null);
            if (executeCommand({ type: 'DRAW_FROM_CENTER', seat: 0 })) {
              if (emptySlot !== -1) stageRef.current?.triggerHandMoveToSlot(emptySlot);
            }
          }}
          onDrawSide={() => {
            const emptySlot = stateRef.current.players[0].rackSlots.findIndex((s) => s === null);
            if (executeCommand({ type: 'DRAW_FROM_SIDE', seat: 0 })) {
              if (emptySlot !== -1) stageRef.current?.triggerHandMoveToSlot(emptySlot);
            }
          }}
          onOpenSerial={handleOpenSerial}
          onOpenPairs={handleOpenPairs}
          onLayMeld={handleLayMeld}
          onExtendSelected={handleExtendSelected}
          onDiscardSelected={handleDiscardSelected}
          onReturnSideTile={() => executeCommand({ type: 'RETURN_SIDE_TILE', seat: 0 })}
          onSortRack={(mode) => executeCommand({ type: 'SORT_RACK', seat: 0, mode })}
          onChangeCamera={setCameraPreset}
          onDrinkTea={handleDrinkTea}
          onOrderDrink={handleOrderDrink}
          onToggleTespihButton={tespihInHand ? handlePutDownTespih : handleToggleTespihButton}
          onToggleMute={handleToggleMute}
          onOpenScoreboard={() => setScoreboardOpen(true)}
          onOpenDesignDoc={() => setDesignDocOpen(true)}
          onReturnLobby={() => {
            setHasSavedMatch(loadActiveMatch() !== null);
            soundEngine.stopAmbience();
            setInLobby(true);
          }}
        />
      )}

      <ScoreboardModal
        state={gameState}
        isOpen={scoreboardOpen}
        onClose={() => setScoreboardOpen(false)}
        onNextRound={handleNextRound}
        onNewMatch={() => {
          setScoreboardOpen(false);
          setHasSavedMatch(false);
          soundEngine.stopAmbience();
          setInLobby(true);
        }}
      />

      <DesignDocModal isOpen={designDocOpen} onClose={() => setDesignDocOpen(false)} />
    </div>
  );
}
