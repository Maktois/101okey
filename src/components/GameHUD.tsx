import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Coffee,
  Eye,
  Home,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getOpeningRequirements } from '../core/engine';
import { AI_PERSONAS, VENUES } from '../core/personas';
import { RackEvaluation } from '../core/rackHelpers';
import { canExtendMeld } from '../core/rules';
import { isOkeyTile } from '../core/tiles';
import { CameraPreset, ChatBubble, DrinkType, GameState, PlayerSeat } from '../core/types';
import { TileMiniBadge } from './TileMiniBadge';

const DRINK_MENU: { id: DrinkType; name: string; shortLabel: string; note: string; dotColor: string }[] = [
  { id: 'tea', name: 'Tavşan Kanı Çay', shortLabel: 'Çay', note: 'İnce belli cam bardak', dotColor: 'bg-red-700' },
  { id: 'turkish_coffee', name: 'Türk Kahvesi', shortLabel: 'Kahve', note: 'Köpüklü fincan · lokum & su', dotColor: 'bg-amber-900' },
  { id: 'oralet', name: 'Portakallı Oralet', shortLabel: 'Oralet', note: 'Sıcak turuncu bardak', dotColor: 'bg-orange-500' },
  { id: 'nescafe', name: 'Nescafe', shortLabel: 'Nescafe', note: 'Sütlü seramik kupa', dotColor: 'bg-amber-700' },
];

interface GameHUDProps {
  state: GameState;
  rackEval: RackEvaluation;
  selectedTileId: string | null;
  cameraPreset: CameraPreset;
  muted: boolean;
  bubbles: Partial<Record<PlayerSeat, ChatBubble>>;
  headPositions?: Partial<Record<Exclude<PlayerSeat, 0>, { x: number; y: number }>>;
  drawnTilePos?: { x: number; y: number } | null;
  hasDrawnTileTag: boolean;
  activeDrink: DrinkType;
  playerCallout?: string | null;
  kidAsking?: boolean;
  kidBubble?: { text: string; x: number; y: number } | null;
  morale: number;
  peddlerAsking?: boolean;
  peddlerBubble?: { text: string; x: number; y: number } | null;
  bgHeadPositions?: { idx: number; x: number; y: number }[];
  bgReactionBubbles?: Record<number, string>;
  peekCooldownSec: number;
  peekBusy?: boolean;
  carAsking?: boolean;
  carDriverBubble?: { text: string; x: number; y: number } | null;
  carFadeOverlay?: { visible: boolean; text?: string } | null;
  zabitaState?: {
    active: boolean;
    countdownSec: number;
    cleared: boolean;
    sealedFlash: boolean;
  };
  zabitaBubble?: { text: string; x: number; y: number } | null;
  cayciAlertBubble?: { text: string; x: number; y: number } | null;
  toastError: string | null;
  tespihInHand: boolean;
  onResolveKid: (choice: 'pay' | 'kick') => void;
  onResolvePeddler: (choice: 'treat' | 'decline') => void;
  onResolveCar: (choice: 'throw' | 'park') => void;
  onZabitaClear: () => void;
  onPeekOpponent: () => void;
  onDrawCenter: () => void;
  onDrawSide: () => void;
  onOpenSerial: () => void;
  onOpenPairs: () => void;
  onLayMeld: () => void;
  onExtendSelected: (meldId: string) => void;
  onDiscardSelected: () => void;
  onReturnSideTile: () => void;
  onSortRack: (mode: 'runs' | 'pairs') => void;
  onChangeCamera: (preset: CameraPreset) => void;
  onDrinkTea: () => void;
  onOrderDrink: (drink: DrinkType) => void;
  onToggleTespihButton: () => void;
  onToggleMute: () => void;
  onOpenScoreboard: () => void;
  onOpenDesignDoc: () => void;
  onReturnLobby: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  state,
  rackEval,
  selectedTileId,
  cameraPreset,
  muted,
  bubbles,
  headPositions,
  drawnTilePos,
  hasDrawnTileTag,
  activeDrink,
  playerCallout,
  kidAsking,
  kidBubble,
  morale,
  peddlerAsking,
  peddlerBubble,
  bgHeadPositions,
  bgReactionBubbles,
  peekCooldownSec,
  peekBusy,
  carAsking,
  carDriverBubble,
  carFadeOverlay,
  zabitaState,
  zabitaBubble,
  cayciAlertBubble,
  toastError,
  tespihInHand,
  onResolveKid,
  onResolvePeddler,
  onResolveCar,
  onZabitaClear,
  onPeekOpponent,
  onDrawCenter,
  onDrawSide,
  onOpenSerial,
  onOpenPairs,
  onLayMeld,
  onExtendSelected,
  onDiscardSelected,
  onReturnSideTile,
  onSortRack,
  onChangeCamera,
  onDrinkTea,
  onOrderDrink,
  onToggleTespihButton,
  onToggleMute,
  onOpenScoreboard,
  onOpenDesignDoc,
  onReturnLobby,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cayciMenuOpen, setCayciMenuOpen] = useState(false);

  const activeDrinkMeta = DRINK_MENU.find((d) => d.id === activeDrink) || DRINK_MENU[0];

  const venue = VENUES[state.config.venueId];
  const req = getOpeningRequirements(state);
  const human = state.players[0];
  const isHumanTurn = state.currentTurn === 0;
  const canDraw = isHumanTurn && state.phase === 'DRAW_PHASE';
  const canAct = isHumanTurn && state.phase === 'ACTION_PHASE';
  const canPeek =
    !isHumanTurn &&
    (state.phase === 'DRAW_PHASE' || state.phase === 'ACTION_PHASE') &&
    peekCooldownSec === 0 &&
    !peekBusy &&
    !kidAsking &&
    !peddlerAsking &&
    !carAsking &&
    !zabitaState?.active;
  const leftDiscard = state.players[3].discardPile;
  const topLeftDiscard = leftDiscard.length > 0 ? leftDiscard[leftDiscard.length - 1] : null;
  const topLeftIsOkey = topLeftDiscard ? isOkeyTile(topLeftDiscard, state.okeyDef) : false;

  const selectedTile = selectedTileId ? human.hand.find((t) => t.id === selectedTileId) || null : null;
  const extendableMeld =
    canAct && human.hasOpened && selectedTile
      ? state.tableMelds.find((m) => canExtendMeld(m, selectedTile, state.okeyDef).valid) || null
      : null;

  const validExtraSerial =
    canAct && human.hasOpened
      ? rackEval.serialGroups.find((g) => g.tiles.length >= 3)
      : null;

  const canOpenSerialNow =
    canAct &&
    !human.hasOpened &&
    rackEval.totalSerialScore >= req.minScore &&
    (!state.sideTileDrawnId ||
      rackEval.serialGroups.some((g) => g.tiles.some((t) => t.id === state.sideTileDrawnId)));

  const canOpenPairsNow =
    canAct &&
    !human.hasOpened &&
    rackEval.totalPairsCount >= req.minPairs &&
    (!state.sideTileDrawnId ||
      rackEval.pairGroups.some((g) => g.tiles.some((t) => t.id === state.sideTileDrawnId)));

  // Live rack summary prose
  let rackStatusText = '';
  if (state.sideTileDrawnId) {
    rackStatusText = 'Yandan aldığın taşı el açma veya işleme içinde kullan ya da iade et';
  } else if (!human.hasOpened) {
    const diff = req.minScore - rackEval.totalSerialScore;
    if (diff <= 0) {
      rackStatusText = `El Açmaya Hazır: ${rackEval.totalSerialScore} Puan (Baraj: ${req.minScore})`;
    } else if (rackEval.totalPairsCount >= req.minPairs) {
      rackStatusText = `Çifte Hazır: ${rackEval.totalPairsCount} Çift`;
    } else {
      rackStatusText = `Toplam: ${rackEval.totalSerialScore} — ${diff} puan daha lazım (Çift: ${rackEval.totalPairsCount}/${req.minPairs})`;
    }
  } else {
    rackStatusText = selectedTile
      ? extendableMeld
        ? 'Seçili taş masadaki pere işlenebilir (veya yere at)'
        : 'Seçili taşı yere atmak için "Taş At"a bas veya taşa çift tıkla'
      : `El Açık (${human.hand.length} taş kaldı) · Ek per veya işleme yapabilirsin`;
  }

  const turnPrompt = isHumanTurn
    ? canDraw
      ? 'Sıra Sende — Ortadan veya soldaki gelen taştan çek'
      : 'Sıra Sende — Per aç veya bir taş seçip "Taş At"a bas'
    : `Sıra: ${state.players[state.currentTurn].name}`;

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 md:p-4">
      {/* Top Row: Minimal Venue & Indicator Strip + Utility Controls */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Compact Match Strip */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-lg bg-[#16110de8] border border-[#d6b382]/20 shadow-lg">
          <div>
            <div className="font-display text-sm font-semibold text-amber-100 leading-tight">
              {venue.name}
            </div>
            <div className="text-[11px] text-[#b7a68e] mt-0.5 font-mono-num">
              {state.round}/{state.config.totalRounds}. El
              <span className="mx-1.5">·</span>
              {state.config.multiplierMode === 'katlamali' ? `Baraj ${req.minScore}` : 'Baraj 101'}
              <span className="mx-1.5">·</span>
              Deste {state.centerDeck.length}
              <span className="mx-1.5">·</span>
              <span className="text-amber-300">Moral %{morale}</span>
            </div>
          </div>

          <div className="h-7 w-px bg-[#d6b382]/20 hidden sm:block" />

          <div className="flex items-center gap-3">
            <TileMiniBadge
              number={state.indicatorTile.number}
              color={state.indicatorTile.color}
              label="Gösterge"
            />
            <TileMiniBadge
              number={state.okeyDef.number}
              color={state.okeyDef.color}
              isOkey
              label="Okey"
            />
          </div>
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#16110de8] border border-[#d6b382]/20 shadow-lg">
          <button
            onClick={onOpenScoreboard}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-amber-100 hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Yazboz</span>
          </button>
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            className="p-1.5 rounded-md text-[#c7b8a1] hover:text-white hover:bg-white/10 transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onOpenDesignDoc}
            aria-label="Tasarım ve Mimari"
            className="p-1.5 rounded-md text-[#c7b8a1] hover:text-white hover:bg-white/10 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            onClick={onReturnLobby}
            aria-label="Ana Menü"
            className="p-1.5 rounded-md text-[#c7b8a1] hover:text-white hover:bg-white/10 transition-colors"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Floating Speech Bubbles Directly Above Each Speaking NPC's Head */}
      {([1, 2, 3] as Exclude<PlayerSeat, 0>[]).map((seat) => {
        const bubble = bubbles[seat];
        const pos = headPositions?.[seat];
        if (!bubble || !pos) return null;
        const clampedX = Math.max(120, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1280) - 120, pos.x));
        const clampedY = Math.max(92, pos.y);
        return (
          <div
            key={`bubble-${seat}`}
            style={{ left: `${clampedX}px`, top: `${clampedY}px` }}
            className="fixed -translate-x-1/2 -translate-y-full z-30 pointer-events-none flex flex-col items-center"
          >
            <div className="max-w-[215px] px-3 py-1.5 rounded-xl bg-[#f7efde] border border-[#b99664] text-[#1f1610] text-xs font-medium shadow-xl leading-snug text-center">
              “{bubble.text}”
            </div>
            <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[7px] border-t-[#f7efde] -mt-[1px]" />
          </div>
        );
      })}

      {/* Floating TV Goal Reaction Bubbles Above Background Kahvehane Patrons */}
      {bgHeadPositions?.map((bg) => {
        const text = bgReactionBubbles?.[bg.idx];
        if (!text) return null;
        const clampedX = Math.max(95, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1280) - 95, bg.x));
        const clampedY = Math.max(85, bg.y);
        return (
          <div
            key={`bg-bubble-${bg.idx}`}
            style={{ left: `${clampedX}px`, top: `${clampedY}px` }}
            className="fixed -translate-x-1/2 -translate-y-full z-30 pointer-events-none flex flex-col items-center"
          >
            <div className="max-w-[180px] px-2.5 py-1 rounded-lg bg-[#f7efde] border border-[#b99664] text-[#1f1610] text-[11px] font-medium shadow-lg leading-snug text-center">
              “{text}”
            </div>
            <div className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] border-t-[#f7efde] -mt-[1px]" />
          </div>
        );
      })}

      {/* Floating "Alınan Taş" Tag Above Newly Drawn Tile Until Player Touches It */}
      {hasDrawnTileTag && drawnTilePos && (
        <div
          style={{ left: `${drawnTilePos.x}px`, top: `${drawnTilePos.y}px` }}
          className="fixed -translate-x-1/2 -translate-y-full z-30 pointer-events-none flex flex-col items-center"
        >
          <div className="px-2 py-0.5 rounded bg-sky-600 border border-sky-300/80 text-white text-[11px] font-semibold shadow-lg whitespace-nowrap">
            Alınan Taş
          </div>
          <div className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] border-t-sky-600 -mt-[1px]" />
        </div>
      )}

      {/* Player Callout Bubble Above Raised Hand When Ordering from Çaycı or Shooing Kid */}
      {playerCallout && (
        <div className="fixed bottom-32 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex flex-col items-center">
          <div className="px-4 py-2 rounded-xl bg-[#f7efde] border-2 border-[#b99664] text-[#1f1610] text-sm font-semibold shadow-2xl whitespace-nowrap">
            “{playerCallout}”
          </div>
          <div className="w-0 h-0 border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-t-[8px] border-t-[#f7efde] -mt-[1px]" />
        </div>
      )}

      {/* Floating Speech Bubble Above Neighborhood Kid */}
      {kidBubble && (
        <div
          style={{
            left: `${Math.max(96, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1280) - 96, kidBubble.x))}px`,
            top: `${Math.max(85, kidBubble.y)}px`,
          }}
          className="fixed -translate-x-1/2 -translate-y-full z-40 pointer-events-none flex flex-col items-center"
        >
          <div className="max-w-[235px] px-3.5 py-2 rounded-xl bg-[#fef3c7] border-2 border-[#d97706] text-[#1f1610] text-xs font-semibold shadow-2xl leading-snug text-center">
            “{kidBubble.text}”
          </div>
          <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[7px] border-t-[#fef3c7] -mt-[1px]" />
        </div>
      )}

      {/* Kid Request Decision Buttons ("Parayı Ver" vs "Çocuğu Kov") */}
      {kidAsking && (
        <div className="fixed bottom-44 left-1/2 -translate-x-1/2 z-40 pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-[#16110df7] border border-amber-500/45 shadow-2xl">
          <button
            type="button"
            onClick={() => onResolveKid('pay')}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/50 text-white text-xs font-semibold shadow-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Parayı Ver (50 TL)
          </button>
          <button
            type="button"
            onClick={() => onResolveKid('kick')}
            className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-600 border border-rose-400/50 text-white text-xs font-semibold shadow-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Çocuğu Kov
          </button>
        </div>
      )}

      {/* Floating Speech Bubble Above Street Peddler */}
      {peddlerBubble && (
        <div
          style={{
            left: `${Math.max(115, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1280) - 115, peddlerBubble.x))}px`,
            top: `${Math.max(85, peddlerBubble.y)}px`,
          }}
          className="fixed -translate-x-1/2 -translate-y-full z-40 pointer-events-none flex flex-col items-center"
        >
          <div className="max-w-[245px] px-3.5 py-2 rounded-xl bg-[#fef3c7] border-2 border-[#d97706] text-[#1f1610] text-xs font-semibold shadow-2xl leading-snug text-center">
            “{peddlerBubble.text}”
          </div>
          <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[7px] border-t-[#fef3c7] -mt-[1px]" />
        </div>
      )}

      {/* Street Peddler Decision Buttons ("Masaya Tatlı Ismarla" vs "Gerek Yok Kardeşim") */}
      {peddlerAsking && (
        <div className="fixed bottom-44 left-1/2 -translate-x-1/2 z-40 pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-[#16110df7] border border-amber-500/45 shadow-2xl">
          <button
            type="button"
            onClick={() => onResolvePeddler('treat')}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/50 text-white text-xs font-semibold shadow-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Masaya Tatlı Ismarla
          </button>
          <button
            type="button"
            onClick={() => onResolvePeddler('decline')}
            className="px-4 py-2 rounded-lg bg-[#3a2a1d] hover:bg-[#4d3726] border border-[#d6b382]/35 text-amber-100 text-xs font-semibold shadow-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Gerek Yok Kardeşim
          </button>
        </div>
      )}

      {/* Floating Speech Bubble Above Truck Driver ("34 plaka siyah araba kimin?!") */}
      {carDriverBubble && (
        <div
          style={{
            left: `${Math.max(125, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1280) - 125, carDriverBubble.x))}px`,
            top: `${Math.max(85, carDriverBubble.y)}px`,
          }}
          className="fixed -translate-x-1/2 -translate-y-full z-40 pointer-events-none flex flex-col items-center"
        >
          <div className="max-w-[260px] px-3.5 py-2 rounded-xl bg-[#fef3c7] border-2 border-[#d97706] text-[#1f1610] text-xs font-semibold shadow-2xl leading-snug text-center">
            “{carDriverBubble.text}”
          </div>
          <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[7px] border-t-[#fef3c7] -mt-[1px]" />
        </div>
      )}

      {/* Car Towing Decision Buttons ("Anahtarı Fırlat" vs "Kendin Git Çek") */}
      {carAsking && (
        <div className="fixed bottom-44 left-1/2 -translate-x-1/2 z-40 pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-[#16110df7] border border-amber-500/45 shadow-2xl">
          <button
            type="button"
            onClick={() => onResolveCar('throw')}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 border border-amber-400/50 text-white text-xs font-semibold shadow-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Anahtarı Fırlat
          </button>
          <button
            type="button"
            onClick={() => onResolveCar('park')}
            className="px-4 py-2 rounded-lg bg-[#2a2016] hover:bg-[#3a2c1e] border border-[#d6b382]/35 text-amber-100 text-xs font-semibold shadow-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Kendin Git Çek
          </button>
        </div>
      )}

      {/* Çaycı Zabıta Alert Bubble ("Abiler zabıta geliyor, denetim var!" / "Ucuz atlattık!") */}
      {cayciAlertBubble && (
        <div
          style={{
            left: `${Math.max(125, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1280) - 125, cayciAlertBubble.x))}px`,
            top: `${Math.max(85, cayciAlertBubble.y)}px`,
          }}
          className="fixed -translate-x-1/2 -translate-y-full z-40 pointer-events-none flex flex-col items-center"
        >
          <div className="max-w-[260px] px-3.5 py-2 rounded-xl bg-[#fee2e2] border-2 border-[#dc2626] text-[#450a0a] text-xs font-bold shadow-2xl leading-snug text-center">
            “{cayciAlertBubble.text}”
          </div>
          <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[7px] border-t-[#fee2e2] -mt-[1px]" />
        </div>
      )}

      {/* Zabıta Inspector Speech Bubble */}
      {zabitaBubble && (
        <div
          style={{
            left: `${Math.max(125, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1280) - 125, zabitaBubble.x))}px`,
            top: `${Math.max(85, zabitaBubble.y)}px`,
          }}
          className="fixed -translate-x-1/2 -translate-y-full z-40 pointer-events-none flex flex-col items-center"
        >
          <div className="max-w-[260px] px-3.5 py-2 rounded-xl bg-[#e0f2fe] border-2 border-[#0284c7] text-[#0c4a6e] text-xs font-semibold shadow-2xl leading-snug text-center">
            “{zabitaBubble.text}”
          </div>
          <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[7px] border-t-[#e0f2fe] -mt-[1px]" />
        </div>
      )}

      {/* Zabıta Reflex Mini-Game ("Masayı Toparla!" + 3s Countdown) */}
      {zabitaState?.active && !zabitaState.cleared && (
        <div className="fixed bottom-44 left-1/2 -translate-x-1/2 z-40 pointer-events-auto flex flex-col items-center gap-2.5 px-5 py-3.5 rounded-xl bg-[#2a0a0af7] border-2 border-rose-500/80 shadow-2xl">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-rose-100 whitespace-nowrap">
            <span>Zabıta Baskını!</span>
            <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-mono-num">
              {zabitaState.countdownSec}s
            </span>
          </div>
          <button
            type="button"
            onClick={onZabitaClear}
            className="px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 border border-rose-300/60 text-white text-sm font-bold shadow-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            Masayı Toparla!
          </button>
        </div>
      )}

      {/* 5-Second Red Sealed Flash When Caught by Zabıta */}
      {zabitaState?.sealedFlash && (
        <div className="fixed inset-0 z-30 pointer-events-none border-[10px] border-red-600/80 bg-red-900/20 animate-pulse flex items-start justify-center pt-16">
          <div className="px-5 py-2 rounded-lg bg-red-950/95 border-2 border-red-500 text-red-100 text-sm font-bold tracking-wider uppercase shadow-2xl">
            MEKAN MÜHÜRLENME UYARISI! (+10 Ceza Puanı)
          </div>
        </div>
      )}

      {/* 2-Second Black Parking Screen Overlay */}
      {carFadeOverlay?.visible && (
        <div className="fixed inset-0 z-50 bg-black flex items-center justify-center pointer-events-auto">
          <div className="px-6 py-4 text-center">
            <div className="font-display text-2xl md:text-3xl font-semibold text-amber-100 tracking-wide">
              {carFadeOverlay.text || 'Arabayı park ettin'}
            </div>
          </div>
        </div>
      )}

      {/* Opponent Edge Seat Plates (Placed cleanly outside character faces) */}
      <div className="relative flex-1 pointer-events-none">
        {/* Seat 2 (North / Opposite - Semra Teyze) */}
        <SeatPlate
          seat={2}
          state={state}
          className="hidden md:flex absolute -top-12 left-1/2 -translate-x-1/2"
        />
        {/* Seat 3 (West / Left - Esnaf Furkan) */}
        <SeatPlate
          seat={3}
          state={state}
          className="absolute top-3 left-0"
        />
        {/* Seat 1 (East / Right - Necati Abi) */}
        <SeatPlate
          seat={1}
          state={state}
          className="absolute top-3 right-0"
        />

        {/* Subtle Last Action Note or Error Banner (Bottom-top edge above table) */}
        <div className="absolute top-1 left-1/2 -translate-x-1/2 text-center max-w-md px-3">
          {toastError ? (
            <div className="px-3.5 py-1.5 rounded-md bg-rose-950/95 border border-rose-500/50 text-xs text-rose-100 shadow-lg">
              {toastError}
            </div>
          ) : (
            <div className="px-3 py-1 rounded-md bg-[#16110dd4] border border-[#d6b382]/15 text-[11px] text-[#d6c8b4]">
              {state.lastActionNote}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Ergonomic Control Dock (Collapsible & Compact) */}
      <div className="flex flex-col items-center">
        <button
          onClick={() => setDockCollapsed(!dockCollapsed)}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-0.5 rounded-t-lg bg-[#16110df2] border border-b-0 border-[#d6b382]/25 text-[11px] font-medium text-[#c7b8a1] hover:text-white transition-colors"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Kontrolleri Göster' : 'Gizle'}</span>
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-4xl rounded-xl bg-[#16110df2] border border-[#d6b382]/25 shadow-2xl px-3.5 py-2 flex flex-col md:flex-row items-stretch gap-3">
            {/* LEFT SIDE OF BOTTOM BAR: Incoming Side Tile & Center Deck Draw Slot */}
            <div className="flex items-center gap-2.5 md:pr-3.5 md:border-r border-[#d6b382]/18 shrink-0">
              {/* Incoming Tile from Left Neighbor (Furkan) */}
              <button
                type="button"
                onClick={onDrawSide}
                disabled={!canDraw || !topLeftDiscard}
                title={
                  topLeftDiscard
                    ? canDraw
                      ? 'Soldan gelen bu taşı eline al (bu turda açmada kullanman gerekir)'
                      : 'Sıran geldiğinde soldan gelen bu taşı alabilirsin'
                    : 'Sol komşu henüz taş atmadı'
                }
                className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-colors ${
                  canDraw && topLeftDiscard
                    ? 'bg-[#2a2016] hover:bg-[#382b1d] border-emerald-500/60 cursor-pointer shadow-md'
                    : 'bg-[#1d1610] border-[#d6b382]/15 cursor-default'
                }`}
              >
                {topLeftDiscard ? (
                  <TileMiniBadge
                    number={topLeftDiscard.number}
                    color={topLeftDiscard.color}
                    isOkey={topLeftIsOkey}
                    isFakeJoker={topLeftDiscard.isFakeJoker}
                  />
                ) : (
                  <div className="w-7 h-9 rounded-[4px] border border-dashed border-[#6f5f4d]/60 bg-[#140f0b] flex items-center justify-center text-[10px] text-[#766654]">
                    —
                  </div>
                )}
                <div className="min-w-[82px]">
                  <div className="text-[10px] uppercase tracking-wider text-[#b7a68e] whitespace-nowrap">
                    Gelen Taş
                  </div>
                  <div
                    className={`text-xs font-semibold whitespace-nowrap ${
                      canDraw && topLeftDiscard ? 'text-emerald-300' : 'text-[#e4d9c8]'
                    }`}
                  >
                    {topLeftDiscard
                      ? canDraw
                        ? 'Yandan Al'
                        : topLeftDiscard.isFakeJoker
                          ? 'Sahte Okey'
                          : `${topLeftDiscard.number}`
                      : 'Taş Yok'}
                  </div>
                  <div className="text-[10px] text-[#8d7c68] whitespace-nowrap">
                    {canDraw && topLeftDiscard ? 'Açma şartlı' : state.players[3].name.split(' ')[1]}
                  </div>
                </div>
              </button>

              {/* Center Deck Draw */}
              <button
                type="button"
                onClick={onDrawCenter}
                disabled={!canDraw}
                title={canDraw ? 'Ortadaki desteden kapalı taş çek' : 'Taş çekme sıran değil'}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors ${
                  canDraw
                    ? 'bg-amber-600/95 hover:bg-amber-500 border-amber-400/70 text-white cursor-pointer shadow-md'
                    : 'bg-[#1d1610] border-[#d6b382]/15 text-[#766654] cursor-not-allowed'
                }`}
              >
                <div
                  className={`w-6 h-9 rounded-[4px] border flex items-center justify-center text-[10px] font-mono-num font-bold select-none ${
                    canDraw
                      ? 'bg-[#f6eedc] border-[#cbbba0] text-amber-900'
                      : 'bg-[#2a2118] border-[#4b3c2d] text-[#8d7c68]'
                  }`}
                >
                  {state.centerDeck.length}
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider opacity-85 whitespace-nowrap">
                    Orta Deste
                  </div>
                  <div className="text-xs font-semibold whitespace-nowrap">Yerden Çek</div>
                </div>
              </button>
            </div>

            {/* RIGHT MAIN AREA: Turn Prompt, Rack Assist, Cameras, Tea, Tespih & Action Buttons */}
            <div className="flex-1 flex flex-col justify-between gap-2 min-w-0">
              {/* Row 1: Turn Prompt / Live Smart Rack Counter + Camera & Tea */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#d6b382]/12">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs min-w-0">
                  <span className={`font-semibold whitespace-nowrap ${isHumanTurn ? 'text-amber-400' : 'text-[#b7a68e]'}`}>
                    {turnPrompt}
                  </span>
                  {state.config.smartAssist && (
                    <>
                      <span className="text-[#6f5f4d]">·</span>
                      <span className="text-[#e4d9c8] font-mono-num truncate">{rackStatusText}</span>
                    </>
                  )}
                </div>

                {/* Camera Presets + Tea + Tespih */}
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'masa', label: 'Baş' },
                      { id: 'istaka', label: 'Istaka' },
                      { id: 'kusbakisi', label: 'Üst' },
                      { id: 'kahvehane', label: 'Mekân' },
                    ] as { id: CameraPreset; label: string }[]
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      onClick={() => onChangeCamera(cam.id)}
                      className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                        cameraPreset === cam.id
                          ? 'bg-amber-600/90 text-white'
                          : 'text-[#b7a68e] hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                  <div className="h-4 w-px bg-[#d6b382]/20 mx-1" />
                  <button
                    onClick={onDrinkTea}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#261d15] hover:bg-[#34281d] border border-[#d6b382]/20 text-[11px] font-medium text-amber-200 transition-colors whitespace-nowrap"
                  >
                    <Coffee className="w-3 h-3" />
                    <span>{activeDrinkMeta.shortLabel} ({Math.round(human.teaLevel)}%)</span>
                  </button>
                  <button
                    onClick={onToggleTespihButton}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors whitespace-nowrap ${
                      tespihInHand
                        ? 'bg-amber-700/70 border-amber-400/50 text-amber-100'
                        : 'bg-[#261d15] hover:bg-[#34281d] border-[#d6b382]/20 text-amber-200'
                    }`}
                  >
                    <span>{tespihInHand ? 'Tespiği Bırak' : 'Tespih'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onPeekOpponent}
                    disabled={!canPeek}
                    title={
                      canPeek
                        ? 'Sıra rakipteyken çaktırmadan yanındaki ıstakaya göz at'
                        : isHumanTurn
                          ? 'Sadece sıra rakiplerdeyken kullanılabilir'
                          : peekCooldownSec > 0
                            ? `Bekleme süresi: ${peekCooldownSec}s`
                            : 'Şu an kullanılamaz'
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors whitespace-nowrap ${
                      canPeek
                        ? 'bg-[#2b2016] hover:bg-[#3b2b1d] border-amber-500/45 text-amber-200 cursor-pointer'
                        : 'bg-[#1a140f] border-[#d6b382]/12 text-[#766654] cursor-not-allowed'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>{peekCooldownSec > 0 ? `Göz At (${peekCooldownSec}s)` : 'Göz At'}</span>
                  </button>
                </div>
              </div>

              {/* Row 2: Gameplay Actions + Smart Helpers */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {canAct && !human.hasOpened && (
                    <>
                      <button
                        onClick={onOpenSerial}
                        disabled={!canOpenSerialNow}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          canOpenSerialNow
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-[#221a14] text-[#766654] cursor-not-allowed'
                        }`}
                      >
                        El Aç ({rackEval.totalSerialScore})
                      </button>
                      <button
                        onClick={onOpenPairs}
                        disabled={!canOpenPairsNow}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          canOpenPairsNow
                            ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                            : 'bg-[#221a14] text-[#766654] cursor-not-allowed'
                        }`}
                      >
                        Çifte Aç ({rackEval.totalPairsCount})
                      </button>
                    </>
                  )}

                  {canAct && human.hasOpened && validExtraSerial && (
                    <button
                      onClick={onLayMeld}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Ek Per Aç
                    </button>
                  )}

                  {extendableMeld && (
                    <button
                      onClick={() => onExtendSelected(extendableMeld.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Seçili Taşı İşle
                    </button>
                  )}

                  {canAct && state.sideTileDrawnId && (
                    <button
                      onClick={onReturnSideTile}
                      className="px-3 py-1.5 rounded-lg bg-rose-900/70 hover:bg-rose-800 border border-rose-500/40 text-rose-100 text-xs font-medium transition-colors whitespace-nowrap"
                    >
                      Yan Taşı İade Et (+101)
                    </button>
                  )}

                  {canAct && !state.sideTileDrawnId && (
                    <button
                      onClick={onDiscardSelected}
                      disabled={!selectedTile}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        selectedTile
                          ? 'bg-amber-600 hover:bg-amber-500 text-white'
                          : 'bg-[#221a14] text-[#766654] cursor-not-allowed'
                      }`}
                    >
                      Taş At
                    </button>
                  )}

                  {!canAct && (
                    <span className="text-[11px] text-[#9e8d77]">
                      {canDraw
                        ? 'Soldaki gelen taştan veya ortadaki desteden bir taş çek.'
                        : 'Masadaki taş dizilimi için bekleyebilir, çay içip tespih çekebilirsin.'}
                    </span>
                  )}
                </div>

                {/* Right: Smart Rack Helpers */}
                {state.config.smartAssist && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onSortRack('runs')}
                      className="px-3 py-1.5 rounded-lg bg-[#251d16] hover:bg-[#32271e] border border-[#d6b382]/20 text-xs font-medium text-amber-100 transition-colors whitespace-nowrap"
                    >
                      Seri Diz
                    </button>
                    <button
                      onClick={() => onSortRack('pairs')}
                      className="px-3 py-1.5 rounded-lg bg-[#251d16] hover:bg-[#32271e] border border-[#d6b382]/20 text-xs font-medium text-amber-100 transition-colors whitespace-nowrap"
                    >
                      Çift Diz
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Right Corner: "Çaycı'ya Seslen" Order Button & Drink Menu */}
      <div className="fixed bottom-3 right-3 z-30 pointer-events-auto flex flex-col items-end">
        {cayciMenuOpen && (
          <div className="mb-2 w-60 rounded-xl bg-[#16110df7] border border-[#d6b382]/30 shadow-2xl p-2 space-y-1">
            <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-300/90 border-b border-[#d6b382]/15">
              Çaycı Ustadan İste
            </div>
            {DRINK_MENU.map((drink) => {
              const selected = activeDrink === drink.id;
              return (
                <button
                  key={drink.id}
                  type="button"
                  onClick={() => {
                    onOrderDrink(drink.id);
                    setCayciMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                    selected
                      ? 'bg-amber-700/35 border border-amber-500/50 text-amber-100'
                      : 'hover:bg-white/8 border border-transparent text-[#e4d9c8]'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-sm shrink-0 ${drink.dotColor}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold leading-tight whitespace-nowrap">{drink.name}</div>
                    <div className="text-[10px] text-[#b7a68e] leading-tight mt-0.5">{drink.note}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => setCayciMenuOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#261b12f2] hover:bg-[#38271a] border border-amber-500/45 text-amber-100 text-xs font-semibold shadow-xl transition-colors whitespace-nowrap"
        >
          <Coffee className="w-3.5 h-3.5 text-amber-400" />
          <span>Çaycı'ya Seslen</span>
        </button>
      </div>
    </div>
  );
};

const SeatPlate: React.FC<{
  seat: Exclude<PlayerSeat, 0>;
  state: GameState;
  className?: string;
}> = ({ seat, state, className = '' }) => {
  const player = state.players[seat];
  const persona = AI_PERSONAS[seat];
  const isTurn = state.currentTurn === seat;

  return (
    <div className={`pointer-events-auto flex flex-col items-center gap-1.5 ${className}`}>
      <div
        className={`px-3 py-1.5 rounded-lg border shadow-md transition-colors min-w-[140px] ${
          isTurn
            ? 'bg-[#291f15f0] border-amber-500/75'
            : 'bg-[#16110de0] border-[#d6b382]/18'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-amber-100 truncate">{persona.name}</span>
          <span className="text-[11px] font-mono-num text-amber-300">{player.totalScore}</span>
        </div>
        <div className="text-[11px] text-[#b7a68e] mt-0.5 flex items-center justify-between gap-2">
          <span>{persona.title}</span>
          <span className="font-mono-num">
            {player.hand.length} taş
            {player.hasOpened ? (player.openedMode === 'pairs' ? ' · Çifte' : ' · Açtı') : ''}
          </span>
        </div>
      </div>
    </div>
  );
};
