import React, { useState } from 'react';
import { X } from 'lucide-react';

interface DesignDocModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type SectionKey = 'art' | 'ai' | 'rules' | 'ux' | 'arch';

const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: 'art', label: '01. Sanat Yönetimi' },
  { key: 'ai', label: '02. Karakter & AI' },
  { key: 'rules', label: '03. Kural Motoru' },
  { key: 'ux', label: '04. 3D & UI/UX' },
  { key: 'arch', label: '05. Mimari' },
];

export const DesignDocModal: React.FC<DesignDocModalProps> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<SectionKey>('art');
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-4xl rounded-xl bg-[#18120e] border border-[#d6b382]/25 shadow-2xl overflow-hidden text-[#f5efe6]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#d6b382]/15 bg-[#120d0a]">
          <div>
            <h2 className="font-display text-xl font-semibold text-amber-100">
              Çınaraltı 101 Okey — Tasarım ve Sistem Mimarisi
            </h2>
            <p className="text-xs text-[#b7a68e] mt-0.5">
              Offline-first kural motoru, 4 otantik mekân sanat yönetimi ve genişletilebilir Command Pattern yapısı
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Kapat"
            className="p-2 rounded-lg text-[#b7a68e] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 px-6 py-3 bg-[#15100c] border-b border-[#d6b382]/15">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              onClick={() => setTab(s.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === s.key ? 'bg-amber-600 text-white' : 'bg-[#231b15] text-[#c7b8a1] hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="p-6 max-h-[65vh] overflow-y-auto space-y-4 text-sm leading-relaxed text-[#e4d9c8]">
          {tab === 'art' && (
            <div className="space-y-4">
              <h3 className="font-display text-lg text-amber-200">1. Sanat Yönetimi ve 4 Otantik Mekân</h3>
              <p>
                Her mekân, Three.js PBR materyalleri (<code className="text-amber-300">MeshStandardMaterial</code> / <code className="text-amber-300">MeshPhysicalMaterial</code>), sıcak-soğuk 3 noktalı ışık dengesi ve prosedürel kanvas dokuları ile sıfır harici dosya bağımlılığıyla kurulur:
              </p>
              <ul className="space-y-2.5 list-disc pl-5 text-[#d6c8b4]">
                <li><strong className="text-amber-100">Çınaraltı Mahalle Kıraathanesi:</strong> Buğulu yan pencereden sızan ikindi güneşi, yeşil çuha masa, arka duvarda Saatli Maarif Takvimi (29 Kasım), Nazar Boncuğu ve "Veresiye Teklif Etmeyiniz" emaye tabelası.</li>
                <li><strong className="text-amber-100">Eski Han İçi Tarihi Kahve:</strong> Taş kemerli sütunlar, tavandan sarkan sıcak sarı flamanlı ampuller ve köşe tezgâhta parlayan bakır semaver.</li>
                <li><strong className="text-amber-100">Sahil Çay Bahçesi:</strong> Gün batımı Marmara/Ege ufku, ferforje korkuluklar, açık turkuaz formika masa, festoon ampuller ve masa kenarında çekirdek tabağı.</li>
                <li><strong className="text-amber-100">Kışlık Sobalı Semt Kahvesi:</strong> Sol köşede canlı köz titremeli döküm kuzine soba, üzerinde çaydanlık, buğulu pencere ve sıcak amber iç mekân ışığı.</li>
              </ul>
              <p className="text-xs text-[#b7a68e]">
                Masa Üstü Etkileşimli Objeler: LatheGeometry ince belli çay bardağı (tıklayınca seviyesi düşer, çırak ikramıyla dolar), 19 boncuklu kehribar tespih, pirinç çakmak ve lokum/çekirdek tabağı.
              </p>
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <h3 className="font-display text-lg text-amber-200">2. Karakter Profilleri ve Dinamik AI Karar Ağacı</h3>
              <ul className="space-y-2.5 list-disc pl-5 text-[#d6c8b4]">
                <li><strong className="text-amber-100">Emekli Memur Necati Abi (Sağ):</strong> Yavaş tempolu (<code className="font-mono-num">1150ms</code>), +5 puan tamponlu temkinli açış, Çırak/Kalfa/Usta seviyesine göre masadaki işlek taşları ve atılan taş kopyalarını sayar.</li>
                <li><strong className="text-amber-100">Mahalle Büyüğü Semra Teyze (Karşı / Eş):</strong> Tam 101–105 bandında dengeli açar, gereksiz taş tutmaz, eldeki yüksek ölü taşları erken atarak ceza riskini düşürür.</li>
                <li><strong className="text-amber-100">Esnaf Furkan (Sol):</strong> Hızlı karar (<code className="font-mono-num">680ms</code>), %65 çifte gitme eğilimi, yandan taş alma iştahı ve sert taş atma ritmi.</li>
              </ul>
              <p className="text-xs text-[#b7a68e]">
                Zorluk Ölçeklemesi: Çırak basit per arar ve arada işlek kaçırabilir; Kalfa tüm işlek taşları korur ve yandan açma kontrolü yapar; Usta masa + ıskarta sayımı yaparak sağ komşuyu beslemez.
              </p>
            </div>
          )}

          {tab === 'rules' && (
            <div className="space-y-4">
              <h3 className="font-display text-lg text-amber-200">3. 101 Okey Kural Motoru ve Durum Makinesi</h3>
              <p>
                Durum makinesi <code className="text-amber-300">DRAW_PHASE → ACTION_PHASE → ROUND_OVER → MATCH_OVER</code> döngüsüyle çalışır:
              </p>
              <ul className="space-y-2 list-disc pl-5 text-[#d6c8b4]">
                <li><strong className="text-amber-100">El Açma Barajı:</strong> Katlamasızda 101 puan veya 5 çift; Katlamalıda masadaki en yüksek açılışın +1 üstü (veya bir fazla çift).</li>
                <li><strong className="text-amber-100">12-13-1 Sarımı ve Okey Değeri:</strong> Per doğrulayıcı <code className="font-mono-num">12-13-1</code> serisini ve Sahte Okey çözümlemesini destekler; Okey yerine geçtiği taşın tam puan değerini alır.</li>
                <li><strong className="text-amber-100">Yandan Alma Şartı:</strong> Sol komşudan alınan taş aynı turda el açma veya masaya işleme içinde kullanılmak zorundadır; kullanılmazsa taş iade edilir ve <code className="font-mono-num">+101</code> ceza yazılır.</li>
                <li><strong className="text-amber-100">Ceza Matrisi:</strong> İşlek taş atma <code className="font-mono-num">+101</code>, okeyi dışarı atma <code className="font-mono-num">+101</code>, açamama <code className="font-mono-num">+202</code> (okey/elden bitmede <code className="font-mono-num">2x</code>), elden/okeyle bitme <code className="font-mono-num">-202 / -404</code>.</li>
              </ul>
            </div>
          )}

          {tab === 'ux' && (
            <div className="space-y-4">
              <h3 className="font-display text-lg text-amber-200">4. 3D Etkileşim, Kamera ve UI/UX Akışı</h3>
              <ul className="space-y-2 list-disc pl-5 text-[#d6c8b4]">
                <li><strong className="text-amber-100">Fizik Hissiyatlı 2×14 Istaka:</strong> 28 yuvaya sürükle-bırak yaparken dolu yuvadaki komşu taşlar fiziksel olarak yana kaydırılır; çift tık veya atma bölgesine sürükleme ile hızlı taş atılır.</li>
                <li><strong className="text-amber-100">Canlı Per Sayacı:</strong> Istakada boşluklarla ayrılmış gruplar anlık taranır ve alt çubukta <em>"Toplam: 98 — 3 puan daha lazım"</em> şeklinde canlı rehberlik sunar.</li>
                <li><strong className="text-amber-100">4 Sönümlü Kamera Açısı:</strong> Masa, Istaka, Kuşbakışı ve Kahvehane açıları <code className="text-amber-300">THREE.MathUtils.damp</code> ile yumuşak geçiş yapar; fare ile döndürmede kullanıcı kontrolüne anında teslim olur.</li>
                <li><strong className="text-amber-100">Prosedürel Foley Sesler:</strong> Web Audio API ile taş şakırtısı, ıstaka sürtünmesi, masaya vurma, ince belli kaşık çınlaması, tespih şıkırtısı ve mekâna özel fon sesi üretilir.</li>
              </ul>
            </div>
          )}

          {tab === 'arch' && (
            <div className="space-y-4">
              <h3 className="font-display text-lg text-amber-200">5. Yazılım Mimarisi ve Klasör Yapısı</h3>
              <p>
                Tüm oyun mantığı arayüz ve 3D sahneden tamamen izole (<code className="text-amber-300">src/core/</code>) yazılmıştır ve <code className="text-amber-300">GameCommand</code> desenini kullanır; ileride WebSocket/REST paketi aynı <code className="text-amber-300">dispatchCommand(state, cmd)</code> motoruna bağlanabilir:
              </p>
              <pre className="p-4 rounded-lg bg-[#120d0a] border border-[#d6b382]/15 text-xs font-mono-num text-amber-200 overflow-x-auto">{`src/
├── core/               # Saf offline kural motoru & AI (UI bağımsız)
│   ├── types.ts        # GameState, Tile, Meld, GameCommand (Command Pattern)
│   ├── tiles.ts        # 106 taş destesi, karıştırma, gösterge/okey çözümleme
│   ├── rules.ts        # Per/çift doğrulama, işleme, işlek taş, tur sonu puanlama
│   ├── rackHelpers.ts  # Canlı ıstaka tarayıcı + Seri/Çift akıllı dizici
│   ├── personas.ts     # 4 mekân, 3 AI karakter profili ve doğal replikler
│   ├── engine.ts       # Deterministik durum makinesi ve komut işleyici
│   └── ai.ts           # Çırak / Kalfa / Usta yapay zekâ karar ağacı
├── scene/              # Three.js 3D sahne ve prosedürel varlıklar
│   ├── textures.ts     # Taş yüzleri, ahşap, çuha, takvim, nazar, tabela
│   ├── props.ts        # İnce belli çay, kehribar tespih, 3D taş ve ıstaka
│   ├── venues.ts       # 4 kıraathane ortamı, ışık rigi ve gölgeler
│   └── OkeyStage.ts    # Raycasting, sürükle-bırak, kamera damping, WebGL döngüsü
├── audio/
│   └── soundEngine.ts  # Sıfır dış dosyalı Web Audio API foley sentezleyici
├── persistence/
│   └── storage.ts      # Yerel JSON istatistik & yarım kalan maç kayıt sistemi
└── components/         # Minimal HUD, Lobi, Yazboz Defteri ve Tasarım Dosyası`}</pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
