// Catálogo exacto de canciones replicado 1:1 desde mps-mobile (SongsCatalog.kt)
// + Sintetizador de piano Web Audio API compatible con iOS Safari y Android Chrome

const NOTE_FREQUENCIES = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
};

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  return audioCtx;
}

export function unlockAudio() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch (e) {
    // Ignorar si el navegador bloquea audio antes de interacción
  }
}

export function playPianoNote(noteName) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const freq = NOTE_FREQUENCIES[noteName] || 440.0;
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.32, now + 0.01);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    masterGain.connect(ctx.destination);

    // Fundamental (cuerpo cálido tipo piano eléctrico/acústico)
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc1.connect(masterGain);

    // 2do armónico (brillo suave)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    gain2.gain.setValueAtTime(0.32, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc2.connect(gain2);
    gain2.connect(masterGain);

    // 3er armónico (ataque percusivo corto)
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    gain3.gain.setValueAtTime(0.12, now);
    gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc3.connect(gain3);
    gain3.connect(masterGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    osc1.stop(now + 0.9);
    osc2.stop(now + 0.6);
    osc3.stop(now + 0.25);
  } catch (e) {
    // Silencio seguro si falla Web Audio
  }
}

function n(timeMs, lane, noteName) {
  return { timeMs, lane, noteName };
}

const twinkleTwinkle = {
  id: 'twinkle',
  title: 'Estrellita Dónde Estás',
  composer: 'Tradicional / W. A. Mozart',
  difficulty: 'Principiante',
  xpReward: 42,
  bpm: 90,
  notes: [
    // Sección A
    n(800, 0, 'C4'), n(1400, 0, 'C4'), n(2000, 2, 'G4'), n(2600, 2, 'G4'),
    n(3200, 3, 'A4'), n(3800, 3, 'A4'), n(4400, 2, 'G4'),
    n(5400, 1, 'F4'), n(6000, 1, 'F4'), n(6600, 1, 'E4'), n(7200, 1, 'E4'),
    n(7800, 0, 'D4'), n(8400, 0, 'D4'), n(9000, 0, 'C4'),
    // Sección B
    n(10200, 2, 'G4'), n(10800, 2, 'G4'), n(11400, 1, 'F4'), n(12000, 1, 'F4'),
    n(12600, 1, 'E4'), n(13200, 1, 'E4'), n(13800, 0, 'D4'),
    n(15000, 2, 'G4'), n(15600, 2, 'G4'), n(16200, 1, 'F4'), n(16800, 1, 'F4'),
    n(17400, 1, 'E4'), n(18000, 1, 'E4'), n(18600, 0, 'D4'),
    // Sección A (Repetición final)
    n(19800, 0, 'C4'), n(20400, 0, 'C4'), n(21000, 2, 'G4'), n(21600, 2, 'G4'),
    n(22200, 3, 'A4'), n(22800, 3, 'A4'), n(23400, 2, 'G4'),
    n(24400, 1, 'F4'), n(25000, 1, 'F4'), n(25600, 1, 'E4'), n(26200, 1, 'E4'),
    n(26800, 0, 'D4'), n(27400, 0, 'D4'), n(28000, 0, 'C4'),
  ],
};

const odeToJoy = {
  id: 'ode_to_joy',
  title: 'Himno a la Alegría',
  composer: 'Ludwig van Beethoven',
  difficulty: 'Intermedio',
  xpReward: 50,
  bpm: 110,
  notes: [
    // Frase 1
    n(800, 1, 'E4'), n(1300, 1, 'E4'), n(1800, 2, 'F4'), n(2300, 3, 'G4'),
    n(2800, 3, 'G4'), n(3300, 2, 'F4'), n(3800, 1, 'E4'), n(4300, 0, 'D4'),
    n(4800, 0, 'C4'), n(5300, 0, 'C4'), n(5800, 0, 'D4'), n(6300, 1, 'E4'),
    n(6800, 1, 'E4'), n(7400, 0, 'D4'), n(7900, 0, 'D4'),
    // Frase 2
    n(9000, 1, 'E4'), n(9500, 1, 'E4'), n(10000, 2, 'F4'), n(10500, 3, 'G4'),
    n(11000, 3, 'G4'), n(11500, 2, 'F4'), n(12000, 1, 'E4'), n(12500, 0, 'D4'),
    n(13000, 0, 'C4'), n(13500, 0, 'C4'), n(14000, 0, 'D4'), n(14500, 1, 'E4'),
    n(15000, 0, 'D4'), n(15600, 0, 'C4'), n(16100, 0, 'C4'),
    // Puente
    n(17200, 0, 'D4'), n(17700, 0, 'D4'), n(18200, 1, 'E4'), n(18700, 0, 'C4'),
    n(19200, 0, 'D4'), n(19700, 1, 'E4'), n(20200, 2, 'F4'), n(20700, 1, 'E4'),
    n(21200, 0, 'C4'), n(21700, 0, 'D4'), n(22200, 1, 'E4'), n(22700, 2, 'F4'),
    n(23200, 1, 'E4'), n(23700, 0, 'D4'), n(24200, 0, 'C4'), n(24700, 0, 'D4'),
  ],
};

const moonlightPart1 = {
  id: 'moonlight_part_1',
  title: 'Moonlight Sonata (Parte 1)',
  composer: 'L. v. Beethoven - Adagio',
  difficulty: 'Básico',
  xpReward: 48,
  bpm: 65,
  notes: [
    // Arpegio compás 1 y 2
    n(800, 0, 'C4'), n(1400, 1, 'E4'), n(2000, 2, 'G4'),
    n(2600, 0, 'C4'), n(3200, 1, 'E4'), n(3800, 2, 'G4'),
    n(4400, 0, 'C4'), n(5000, 1, 'E4'), n(5600, 2, 'G4'),
    n(6200, 0, 'C4'), n(6800, 1, 'E4'), n(7400, 2, 'G4'),
    // Entrada de melodía compás 3
    n(8200, 3, 'C5'), n(8800, 1, 'E4'), n(9400, 2, 'G4'),
    n(10000, 3, 'B4'), n(10600, 1, 'E4'), n(11200, 2, 'G4'),
    n(11800, 3, 'C5'), n(12400, 1, 'E4'), n(13000, 2, 'G4'),
    n(13600, 3, 'D4'), n(14200, 2, 'G4'), n(14800, 3, 'B4'),
    // Compás 5 a 8
    n(15600, 0, 'C4'), n(16200, 1, 'E4'), n(16800, 2, 'G4'),
    n(17400, 1, 'E4'), n(18000, 2, 'G4'), n(18600, 3, 'C5'),
    n(19200, 2, 'G4'), n(19800, 3, 'C5'), n(20400, 1, 'E4'),
    n(21000, 3, 'D4'), n(21600, 2, 'F4'), n(22200, 3, 'A4'),
    n(22800, 3, 'B4'), n(23400, 2, 'G4'), n(24000, 1, 'E4'),
    n(24600, 0, 'C4'), n(25200, 1, 'E4'), n(25800, 2, 'G4'),
    n(26400, 0, 'C4'), n(27000, 1, 'E4'), n(27600, 2, 'G4'),
  ],
};

const moonlightPart2 = {
  id: 'moonlight_part_2',
  title: 'Moonlight Sonata (Parte 2)',
  composer: 'L. v. Beethoven - Allegretto',
  difficulty: 'Intermedio',
  xpReward: 55,
  bpm: 105,
  notes: [
    n(800, 3, 'A4'), n(1300, 1, 'E4'), n(1800, 0, 'C4'), n(2300, 1, 'E4'), n(2800, 3, 'A4'),
    n(3500, 3, 'B4'), n(4000, 2, 'G4'), n(4500, 1, 'E4'), n(5000, 2, 'G4'), n(5500, 3, 'B4'),
    n(6200, 3, 'C5'), n(6700, 3, 'B4'), n(7200, 3, 'A4'), n(7700, 2, 'G4'), n(8200, 1, 'E4'),
    n(8900, 0, 'D4'), n(9400, 1, 'F4'), n(9900, 3, 'A4'), n(10400, 3, 'C5'), n(10900, 3, 'B4'),
    n(11600, 3, 'A4'), n(12100, 2, 'G4'), n(12600, 1, 'F4'), n(13100, 1, 'E4'), n(13600, 0, 'D4'),
    n(14300, 0, 'C4'), n(14800, 1, 'E4'), n(15300, 2, 'G4'), n(15800, 3, 'C5'),
  ],
};

const moonlightPart3 = {
  id: 'moonlight_part_3',
  title: 'Moonlight Sonata (Parte 3)',
  composer: 'L. v. Beethoven - Presto Agitato',
  difficulty: 'Avanzado',
  xpReward: 65,
  bpm: 165,
  notes: [
    n(600, 0, 'C4'), n(850, 1, 'E4'), n(1100, 2, 'G4'), n(1350, 3, 'C5'),
    n(1600, 0, 'C4'), n(1850, 1, 'E4'), n(2100, 2, 'G4'), n(2350, 3, 'C5'),
    n(2600, 1, 'D4'), n(2850, 2, 'F4'), n(3100, 3, 'B4'), n(3350, 3, 'C5'),
    n(3800, 3, 'C5'), n(4100, 3, 'C5'), n(4500, 3, 'B4'), n(4800, 3, 'B4'),
    n(5300, 3, 'A4'), n(5700, 2, 'G4'), n(6100, 1, 'E4'),
    n(6600, 0, 'C4'), n(6850, 1, 'E4'), n(7100, 2, 'G4'), n(7350, 3, 'C5'),
    n(7600, 0, 'C4'), n(7850, 1, 'E4'), n(8100, 2, 'G4'), n(8350, 3, 'C5'),
    n(8700, 3, 'C5'), n(9100, 3, 'C5'), n(9600, 3, 'B4'), n(10000, 3, 'B4'),
  ],
};

const furElise = {
  id: 'fur_elise',
  title: 'Para Elisa (Für Elise)',
  composer: 'Ludwig van Beethoven',
  difficulty: 'Avanzado',
  xpReward: 52,
  bpm: 130,
  notes: [
    n(800, 2, 'E4'), n(1200, 1, 'D4'), n(1600, 2, 'E4'), n(2000, 1, 'D4'), n(2400, 2, 'E4'),
    n(2800, 3, 'B4'), n(3200, 1, 'D4'), n(3600, 0, 'C4'), n(4100, 3, 'A4'),
    n(5000, 0, 'C4'), n(5400, 1, 'E4'), n(5800, 3, 'A4'), n(6300, 3, 'B4'),
    n(7100, 1, 'E4'), n(7500, 2, 'G4'), n(7900, 3, 'B4'), n(8400, 3, 'C5'),
    n(9200, 1, 'E4'), n(9600, 2, 'E4'), n(10000, 1, 'D4'), n(10400, 2, 'E4'),
    n(10800, 1, 'D4'), n(11200, 2, 'E4'), n(11600, 3, 'B4'), n(12000, 1, 'D4'),
    n(12400, 0, 'C4'), n(12900, 3, 'A4'),
    n(13700, 0, 'C4'), n(14100, 1, 'E4'), n(14500, 3, 'A4'), n(15000, 3, 'B4'),
    n(15800, 1, 'E4'), n(16200, 3, 'C5'), n(16600, 3, 'B4'), n(17100, 3, 'A4'),
  ],
};

export const SONGS_CATALOG = [
  moonlightPart1,
  moonlightPart2,
  moonlightPart3,
  twinkleTwinkle,
  odeToJoy,
  furElise,
];

export function getSongById(id) {
  return SONGS_CATALOG.find((s) => s.id === id) || twinkleTwinkle;
}
