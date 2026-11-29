import { PersonaProfile, PlayerSeat, RackThemeId, VenueId, VenueMeta } from './types';

export const VENUES: Record<VenueId, VenueMeta> = {
  cinaralti: {
    id: 'cinaralti',
    name: 'Çınaraltı Mahalle Kıraathanesi',
    subtitle: 'Asırlık çınar gölgesi, yeşil çuha ve ikindi güneşi',
    unlockCost: 0,
    lightingMood: 'Buğulu camdan sızan sıcak ikindi güneşi',
    tableSurface: 'Klasik yeşil çuha kaplı ceviz masa',
    signatureProp: 'Saatli Maarif Takvimi · Nazar Boncuğu · Veresiye Tabelası',
    ambientHint: 'Hafif çay bardağı çınlaması ve sokak uğultusu',
    accentHex: '#c28b42',
  },
  hanici: {
    id: 'hanici',
    name: 'Eski Han İçi Tarihi Kahve',
    subtitle: 'Bursa ve İstanbul hanlarından taş kemerli avlu',
    unlockCost: 150,
    lightingMood: 'Tavandan sarkan sıcak sarı flamanlı ampuller',
    tableSurface: 'Yıllanmış koyu ceviz ve pirinç köşeli masa',
    signatureProp: 'Bakır Semaver · Taş Kemerler · Avlu Şadırvanı',
    ambientHint: 'Şadırvandan süzülen su ve sakin han akustiği',
    accentHex: '#d97706',
  },
  sahil: {
    id: 'sahil',
    name: 'Sahil Çay Bahçesi',
    subtitle: 'Marmara ve Ege kıyısında akşamüstü esintisi',
    unlockCost: 300,
    lightingMood: 'Gün batımı altın-lacivert kıyı ışığı',
    tableSurface: 'Açık turkuaz-krem formika kahve masası',
    signatureProp: 'Çekirdek Tabağı · Ferforje Korkuluk · Deniz Manzarası',
    ambientHint: 'Uzak vapur düdüğü, martı sesi ve hafif rüzgar',
    accentHex: '#0284c7',
  },
  kislik: {
    id: 'kislik',
    name: 'Kışlık Sobalı Semt Kahvesi',
    subtitle: 'Ortada gürül gürül yanan döküm kuzine soba',
    unlockCost: 450,
    lightingMood: 'Soba ateşi ve sıcak amber iç mekân ışığı',
    tableSurface: 'Koyu meşe masa ve sıcak yün örtü kenarı',
    signatureProp: 'Döküm Kuzine Soba · Kaynayan Çaydanlık · Buğulu Pencere',
    ambientHint: 'Soba çıtırtısı ve camlara vuran kış rüzgarı',
    accentHex: '#ea580c',
  },
};

export const RACK_THEMES: Record<RackThemeId, { id: RackThemeId; name: string; woodHex: string; feltHex: string; unlockCost: number }> = {
  ceviz: { id: 'ceviz', name: 'Klasik Ceviz', woodHex: '#5a351b', feltHex: '#194d33', unlockCost: 0 },
  abanoz: { id: 'abanoz', name: 'Koyu Abanoz', woodHex: '#2c1e16', feltHex: '#153a28', unlockCost: 120 },
  mesin: { id: 'mesin', name: 'Sarı Meşe', woodHex: '#8d5d32', feltHex: '#1e5a3b', unlockCost: 220 },
  sedef: { id: 'sedef', name: 'Sedef Kakma', woodHex: '#3f2719', feltHex: '#7f1d1d', unlockCost: 350 },
};

export const AI_PERSONAS: Record<Exclude<PlayerSeat, 0>, PersonaProfile> = {
  1: {
    seat: 1,
    id: 'necati',
    name: 'Necati Abi',
    title: 'Emekli Memur',
    styleNote: 'Temkinli oynar, taş sayar, işlek taş bırakmaz.',
    avatarColor: '#475569',
    paceMs: 1150,
    riskTolerance: 0.2,
    pairPreference: 0.15,
    minOpenBuffer: 5,
  },
  2: {
    seat: 2,
    id: 'semra',
    name: 'Semra Teyze',
    title: 'Mahalle Büyüğü',
    styleNote: 'Düzenli per yapar, tam 101-105 bandında açar.',
    avatarColor: '#0f766e',
    paceMs: 950,
    riskTolerance: 0.4,
    pairPreference: 0.25,
    minOpenBuffer: 0,
  },
  3: {
    seat: 3,
    id: 'furkan',
    name: 'Esnaf Furkan',
    title: 'Mahallenin Hızlısı',
    styleNote: 'Hızlı karar verir, sık sık çifte gider, sert taş vurur.',
    avatarColor: '#b45309',
    paceMs: 680,
    riskTolerance: 0.85,
    pairPreference: 0.65,
    minOpenBuffer: 0,
  },
};

export const PERSONA_QUIPS: Record<string, {
  onOpen: string[];
  onPairOpen: string[];
  onSideTake: string[];
  onWorkablePenalty: string[];
  onFinish: string[];
  onTea: string[];
  onTeaAsk: string[];
  onTeaThank: string[];
  onKnockReaction: string[];
  onChatter: string[];
}> = {
  necati: {
    onOpen: ['Hadi bakalım, usulünce açtık.', 'Hesabımız tamam, buyurun.', 'Sabreden derviş muradına ermiş.'],
    onPairOpen: ['İstisna oldu ama çifte kısmetmiş.', 'Beş çifti tamamladık çok şükür.'],
    onSideTake: ['O taşı bekliyordum, eline sağlık.', 'Tam aradığım taş geldi.'],
    onWorkablePenalty: ['Gözümüzden kaçtı, yaz bakalım 101.', 'Dalgınlık oldu, sağlık olsun.'],
    onFinish: ['Temiz bitti, elinize sağlık.', 'İyi oynadık, çaylar benden.'],
    onTea: ['Çaylar tazelensin, soğumasın.', 'Bir ince belli daha alalım.'],
    onTeaAsk: ['Zahmet olmazsa benim bardağa da koyuver.', 'Hazır semaveri tutmuşken benimkini de tazeler misin?'],
    onTeaThank: ['Eyvallah, eline sağlık.', 'Çok sağ olasın, kesene bereket.'],
    onKnockReaction: ['Acelen ne evladım, taş sayıyoruz şurada.', 'Geliyor taş, sabır...'],
    onChatter: ['Bu taşın hesabı başka, dikkatli atalım.', 'İyi taş dönmedi bu el.', 'Bakalım yerden ne gelecek...', 'Şu per otursa tamamdır.'],
  },
  semra: {
    onOpen: ['Tam ayarında açtım, haydi hayırlısı.', 'Ne eksik ne fazla, kuruşu kuruşuna.', 'Elimiz rahatladı çok şükür.'],
    onPairOpen: ['Çiftler dizildi, açalım bari.', 'Kısmette çifte açmak varmış.'],
    onSideTake: ['Bu taş bana lazımdı, aldım gitti.', 'Tam yerine oturdu, sağ olasın.'],
    onWorkablePenalty: ['Ah, masaya bakmayı unuttum!', 'Kısmet değilmiş, cezayı yedik.'],
    onFinish: ['Elinize sağlık, güzel el oldu.', 'Bitti çok şükür, çaylar soğumasın.'],
    onTea: ['Çayı tazeleyelim, muhabbet koyulaşsın.', 'Tavşan kanı olmuş eline sağlık.'],
    onTeaAsk: ['Benim çay da bitti, rica etsem bana da koyar mısın?', 'Elindeyken benim bardağa da bir yudum koyuver.'],
    onTeaThank: ['Eline sağlık, sağ olasın.', 'Allah razı olsun, tam kıvamında.'],
    onKnockReaction: ['Düşünüyoruz işte, hemen vurma masaya.', 'Geldi geldi, biraz müsaade.'],
    onChatter: ['Aman işlek atmayalım da...', 'Gözlerim bir şu taşta kaldı.', 'Çay da pek güzel demlenmiş.', 'Hayırlısı bakalım, attık bunu.'],
  },
  furkan: {
    onOpen: ['Hop! Açtık masayı, dağılın!', 'Sıra bizde, buyursunlar!', 'Hazırdı zaten, beklettik ayıp olmasın.'],
    onPairOpen: ['Çifte gidiyorum dedim size!', 'Beş çiftle indik aşağı, hayırlı işler.'],
    onSideTake: ['O taş bırakılır mı, kaptım hemen!', 'Adrese teslim attın vallahi!'],
    onWorkablePenalty: ['Haydaa, işlekmiş o! Neyse telafi ederiz.', 'Hızımıza yenildik, yaz cezayı.'],
    onFinish: ['Okey masası bizden sorulur!', 'Çırağa söyleyin çayları tazelesin!'],
    onTea: ['Çırak! Şuraya iki taze çay gönder.', 'Çaysız taş dönmez abi.'],
    onTeaAsk: ['Ustam elindeyken benim bardağa da sallayıver!', 'Benim bardak da kurudu, bana da bi’ dolduruver!'],
    onTeaThank: ['Adamsın, eline sağlık!', 'Eyvallah, devam edelim!'],
    onKnockReaction: ['Vur bakalım, hızlanalım diyorsun!', 'Sakin ol şampiyon, atıyoruz!'],
    onChatter: ['Hadi seri dönelim, masa soğumasın!', 'Bu taş işine yarar mı bilmem.', 'El fena değil, az kaldı.', 'Seri oynayalım gençler!'],
  },
};

export function pickQuip(personaId: string, category: keyof typeof PERSONA_QUIPS['necati']): string {
  const pool = PERSONA_QUIPS[personaId]?.[category];
  if (!pool || pool.length === 0) return '';
  return pool[Math.floor(Math.random() * pool.length)];
}
