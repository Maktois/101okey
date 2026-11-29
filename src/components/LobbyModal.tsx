import React from 'react';
import { BookOpen, Play, RotateCcw } from 'lucide-react';
import { AI_PERSONAS, RACK_THEMES, VENUES } from '../core/personas';
import {
  Difficulty,
  GameMode,
  MatchConfig,
  MultiplierMode,
  PlayerStats,
  RackThemeId,
  VenueId,
} from '../core/types';

interface LobbyModalProps {
  config: MatchConfig;
  stats: PlayerStats;
  hasSavedMatch: boolean;
  onChangeConfig: (next: MatchConfig) => void;
  onStartMatch: () => void;
  onResumeMatch: () => void;
  onOpenDesignDoc: () => void;
}

const VENUE_ORDER: VenueId[] = ['cinaralti', 'hanici', 'sahil', 'kislik'];
const THEME_ORDER: RackThemeId[] = ['ceviz', 'abanoz', 'mesin', 'sedef'];

export const LobbyModal: React.FC<LobbyModalProps> = ({
  config,
  stats,
  hasSavedMatch,
  onChangeConfig,
  onStartMatch,
  onResumeMatch,
  onOpenDesignDoc,
}) => {
  const setField = <K extends keyof MatchConfig>(key: K, value: MatchConfig[K]) => {
    onChangeConfig({ ...config, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f0b08]/78 p-4 md:p-6 overflow-y-auto">
      <div className="w-full max-w-5xl rounded-xl bg-[#19130ef5] border border-[#d6b382]/25 shadow-2xl overflow-hidden text-[#f5efe6]">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 border-b border-[#d6b382]/15 bg-[#120d0a]">
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-amber-100">
              Çınaraltı 101 Okey
            </h1>
            <p className="text-xs md:text-sm text-[#b7a68e] mt-1">
              Mahalle kıraathanesi atmosferinde offline 3D 101 Okey
              <span className="mx-2">·</span>
              {stats.matchesPlayed} maç · {stats.roundsWon} el galibiyeti · {stats.teaDrunk} çay
            </p>
          </div>
          <button
            onClick={onOpenDesignDoc}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#251d16] hover:bg-[#32271e] border border-[#d6b382]/20 text-xs font-medium text-amber-200 transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            <span>Tasarım ve Mimari</span>
          </button>
        </div>

        {/* Main 2-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
          {/* Left Column: 4 Authentic Venues & Rack Themes */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <h2 className="text-xs font-semibold tracking-wide text-[#c7b8a1] mb-3">
                01. Kıraathane Mekânı Seçimi
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {VENUE_ORDER.map((vId) => {
                  const v = VENUES[vId];
                  const selected = config.venueId === vId;
                  return (
                    <button
                      key={vId}
                      onClick={() => setField('venueId', vId)}
                      className={`text-left p-4 rounded-lg border transition-colors ${
                        selected
                          ? 'bg-[#2a2017] border-amber-500/70'
                          : 'bg-[#140f0c] border-[#d6b382]/15 hover:border-[#d6b382]/35'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display font-semibold text-sm text-amber-100">
                          {v.name}
                        </span>
                        {selected && <span className="text-[11px] font-medium text-amber-400">Seçili</span>}
                      </div>
                      <p className="text-xs text-[#b7a68e] mt-1 leading-relaxed">{v.subtitle}</p>
                      <div className="text-[11px] text-[#8f7f69] mt-2.5 truncate">{v.signatureProp}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rack Theme */}
            <div>
              <h2 className="text-xs font-semibold tracking-wide text-[#c7b8a1] mb-2.5">
                02. Istaka ve Çuha Teması
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {THEME_ORDER.map((tId) => {
                  const theme = RACK_THEMES[tId];
                  const selected = config.rackThemeId === tId;
                  return (
                    <button
                      key={tId}
                      onClick={() => setField('rackThemeId', tId)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-[#2a2017] border-amber-500/70 text-amber-100'
                          : 'bg-[#140f0c] border-[#d6b382]/15 text-[#c7b8a1] hover:text-white'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/20"
                        style={{ backgroundColor: theme.woodHex }}
                      />
                      <span className="truncate">{theme.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Masa Rakipleri */}
            <div className="pt-1">
              <h2 className="text-xs font-semibold tracking-wide text-[#c7b8a1] mb-2.5">
                03. Masadaki Müdavimler
              </h2>
              <div className="grid grid-cols-3 gap-2.5">
                {([1, 2, 3] as const).map((seat) => {
                  const p = AI_PERSONAS[seat];
                  return (
                    <div
                      key={seat}
                      className="p-3 rounded-lg bg-[#140f0c] border border-[#d6b382]/12"
                    >
                      <div className="text-xs font-semibold text-amber-100">{p.name}</div>
                      <div className="text-[11px] text-amber-400/90 mt-0.5">{p.title}</div>
                      <div className="text-[11px] text-[#9c8b73] mt-1.5 leading-snug">{p.styleNote}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Match Rules & Start */}
          <div className="lg:col-span-5 flex flex-col justify-between p-5 rounded-lg bg-[#140f0c] border border-[#d6b382]/15 space-y-5">
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-amber-100">Masa Kuralları</h2>

              {/* Game Mode */}
              <div>
                <label className="block text-xs text-[#b7a68e] mb-1.5">Oyun Düzeni</label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#1d1611] border border-[#d6b382]/12">
                  {(
                    [
                      { id: 'tekli', label: 'Tekli (Herkes Tek)' },
                      { id: 'esli', label: 'Eşli (2v2)' },
                    ] as { id: GameMode; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setField('gameMode', opt.id)}
                      className={`py-2 px-3 rounded-md text-xs font-medium transition-colors ${
                        config.gameMode === opt.id
                          ? 'bg-amber-600 text-white'
                          : 'text-[#c7b8a1] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Multiplier Mode */}
              <div>
                <label className="block text-xs text-[#b7a68e] mb-1.5">El Açma Sistemi</label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#1d1611] border border-[#d6b382]/12">
                  {(
                    [
                      { id: 'katlamasiz', label: 'Katlamasız (101)' },
                      { id: 'katlamali', label: 'Katlamalı' },
                    ] as { id: MultiplierMode; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setField('multiplierMode', opt.id)}
                      className={`py-2 px-3 rounded-md text-xs font-medium transition-colors ${
                        config.multiplierMode === opt.id
                          ? 'bg-amber-600 text-white'
                          : 'text-[#c7b8a1] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rounds */}
              <div>
                <label className="block text-xs text-[#b7a68e] mb-1.5">Maç Uzunluğu</label>
                <div className="grid grid-cols-4 gap-1.5 p-1 rounded-lg bg-[#1d1611] border border-[#d6b382]/12">
                  {([3, 5, 7, 11] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setField('totalRounds', r)}
                      className={`py-1.5 rounded-md text-xs font-mono-num font-medium transition-colors ${
                        config.totalRounds === r
                          ? 'bg-amber-600 text-white'
                          : 'text-[#c7b8a1] hover:text-white'
                      }`}
                    >
                      {r} El
                    </button>
                  ))}
                </div>
              </div>

              {/* AI Difficulty */}
              <div>
                <label className="block text-xs text-[#b7a68e] mb-1.5">Rakip Ustalığı</label>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#1d1611] border border-[#d6b382]/12">
                  {(
                    [
                      { id: 'cirak', label: 'Çırak' },
                      { id: 'kalfa', label: 'Kalfa' },
                      { id: 'usta', label: 'Usta' },
                    ] as { id: Difficulty; label: string }[]
                  ).map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setField('difficulty', d.id)}
                      className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                        config.difficulty === d.id
                          ? 'bg-amber-600 text-white'
                          : 'text-[#c7b8a1] hover:text-white'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Smart Assist */}
              <div className="flex items-center justify-between pt-1">
                <div>
                  <div className="text-xs font-medium text-amber-100">Akıllı Istaka Yardımcıları</div>
                  <div className="text-[11px] text-[#8f7f69]">Canlı puan sayacı, Seri Diz ve Çift Diz</div>
                </div>
                <button
                  onClick={() => setField('smartAssist', !config.smartAssist)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                    config.smartAssist
                      ? 'bg-emerald-800/60 border-emerald-500/50 text-emerald-200'
                      : 'bg-[#1d1611] border-[#d6b382]/20 text-[#9c8b73]'
                  }`}
                >
                  {config.smartAssist ? 'Açık' : 'Kapalı'}
                </button>
              </div>
            </div>

            {/* CTAs */}
            <div className="space-y-2.5 pt-2">
              {hasSavedMatch && (
                <button
                  onClick={onResumeMatch}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#282019] hover:bg-[#352a21] border border-amber-500/40 text-amber-200 text-sm font-medium transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Kaldığın Maça Devam Et</span>
                </button>
              )}
              <button
                onClick={onStartMatch}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold shadow-lg transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Masaya Otur</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
