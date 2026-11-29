import React from 'react';
import { X } from 'lucide-react';
import { GameState, PlayerSeat } from '../core/types';

interface ScoreboardModalProps {
  state: GameState;
  isOpen: boolean;
  onClose: () => void;
  onNextRound: () => void;
  onNewMatch: () => void;
}

const FINISH_LABELS: Record<string, string> = {
  normal: 'Normal Bitme (-101)',
  okey: 'Okeyle Bitme (-202)',
  elden: 'Elden Bitme (-202)',
  elden_okey: 'Elden Okeyle Bitme (-404)',
  deck_empty: 'Deste Bitti',
};

export const ScoreboardModal: React.FC<ScoreboardModalProps> = ({
  state,
  isOpen,
  onClose,
  onNextRound,
  onNewMatch,
}) => {
  if (!isOpen) return null;

  const isRoundOver = state.phase === 'ROUND_OVER';
  const isMatchOver = state.phase === 'MATCH_OVER';
  const seats: PlayerSeat[] = [0, 1, 2, 3];

  const teamAScore = state.players[0].totalScore + state.players[2].totalScore;
  const teamBScore = state.players[1].totalScore + state.players[3].totalScore;

  const sortedSingle = [...seats].sort((a, b) => state.players[a].totalScore - state.players[b].totalScore);
  const lastRound = state.roundHistory[state.roundHistory.length - 1];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl rounded-xl bg-[#1d1712] border border-[#d6b382]/25 shadow-2xl overflow-hidden text-[#f5efe6]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#d6b382]/15 bg-[#15100c]">
          <div>
            <h2 className="font-display text-xl font-semibold text-amber-100">
              {isMatchOver
                ? 'Maç Sonucu — Yazboz Defteri'
                : isRoundOver
                  ? `${state.round}. El Tamamlandı`
                  : 'Yazboz Defteri'}
            </h2>
            <p className="text-xs text-[#b7a68e] mt-0.5">
              {state.config.gameMode === 'esli' ? 'Eşli (Sen & Semra Teyze vs Necati Abi & Furkan)' : 'Tekli (Herkes Tek)'}
              <span className="mx-1.5">·</span>
              {state.config.multiplierMode === 'katlamali' ? 'Katlamalı' : 'Katlamasız'}
              <span className="mx-1.5">·</span>
              En düşük puan kazanır
            </p>
          </div>
          {!isRoundOver && !isMatchOver && (
            <button
              onClick={onClose}
              aria-label="Kapat"
              className="p-2 rounded-lg text-[#b7a68e] hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 max-h-[70vh] overflow-y-auto space-y-5">
          {lastRound && (isRoundOver || isMatchOver) && (
            <div className="px-4 py-3 rounded-lg bg-[#261e17] border border-amber-500/25 flex items-center justify-between">
              <div className="text-sm">
                <span className="text-[#c7b8a1]">El Sonucu: </span>
                <span className="font-semibold text-amber-200">
                  {lastRound.winnerSeat !== null
                    ? `${state.players[lastRound.winnerSeat].name} bitirdi`
                    : 'Deste tükendi'}
                </span>
              </div>
              <span className="text-xs font-mono-num text-amber-300">
                {FINISH_LABELS[lastRound.finishType] || lastRound.finishType}
              </span>
            </div>
          )}

          {/* Eşli Team Summary */}
          {state.config.gameMode === 'esli' && (
            <div className="grid grid-cols-2 gap-4">
              <div className={`p-4 rounded-lg border ${teamAScore <= teamBScore ? 'bg-emerald-950/35 border-emerald-500/35' : 'bg-[#251d16] border-[#d6b382]/15'}`}>
                <div className="text-xs text-[#b7a68e]">Bizim Takım (Sen · Semra Teyze)</div>
                <div className="font-mono-num text-2xl font-bold text-amber-100 mt-1">{teamAScore}</div>
              </div>
              <div className={`p-4 rounded-lg border ${teamBScore < teamAScore ? 'bg-emerald-950/35 border-emerald-500/35' : 'bg-[#251d16] border-[#d6b382]/15'}`}>
                <div className="text-xs text-[#b7a68e]">Rakip Takım (Necati Abi · Furkan)</div>
                <div className="font-mono-num text-2xl font-bold text-amber-100 mt-1">{teamBScore}</div>
              </div>
            </div>
          )}

          {/* Score Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#d6b382]/20 text-xs text-[#b7a68e]">
                  <th className="py-2 pr-3 font-medium">El</th>
                  {seats.map((s) => (
                    <th key={s} className="py-2 px-3 font-medium text-right">
                      {state.players[s].name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d6b382]/10 font-mono-num">
                {state.roundHistory.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-xs text-[#9c8b73] font-sans">
                      Henüz tamamlanan el yok. İlk el devam ediyor.
                    </td>
                  </tr>
                ) : (
                  state.roundHistory.map((r) => (
                    <tr key={r.round} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3 text-xs text-[#c7b8a1]">{r.round}. El</td>
                      {seats.map((s) => {
                        const d = r.playerDeltas[s];
                        return (
                          <td
                            key={s}
                            className={`py-2.5 px-3 text-right ${
                              d < 0 ? 'text-emerald-400 font-semibold' : d >= 200 ? 'text-rose-400' : 'text-[#e8dfd1]'
                            }`}
                          >
                            {d > 0 ? `+${d}` : d}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#d6b382]/30 font-mono-num font-semibold bg-[#15100c]">
                  <td className="py-3 pr-3 text-xs text-amber-200 font-sans">TOPLAM</td>
                  {seats.map((s) => (
                    <td
                      key={s}
                      className={`py-3 px-3 text-right text-base ${
                        sortedSingle[0] === s ? 'text-emerald-300' : 'text-amber-100'
                      }`}
                    >
                      {state.players[s].totalScore}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Penalties Log for current/last round */}
          {state.penalties.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-[#b7a68e] mb-2">Ceza Kayıtları</h3>
              <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                {state.penalties.slice(-6).reverse().map((pen) => (
                  <div
                    key={pen.id}
                    className="flex items-center justify-between text-xs px-3 py-1.5 rounded bg-[#15100c] border border-[#d6b382]/10"
                  >
                    <span className="text-[#d6c8b4]">
                      {pen.round}. El · {pen.playerName} — {pen.reason}
                    </span>
                    <span className="font-mono-num text-rose-400">+{pen.points}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#d6b382]/15 bg-[#15100c]">
          {isMatchOver ? (
            <button
              onClick={onNewMatch}
              className="px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Yeni Maç Başlat
            </button>
          ) : isRoundOver ? (
            <button
              onClick={onNextRound}
              className="px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {state.round + 1}. Ele Geç
            </button>
          ) : (
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-lg bg-[#2a2119] hover:bg-[#382c21] text-amber-100 text-sm font-medium transition-colors whitespace-nowrap"
            >
              Masaya Dön
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
