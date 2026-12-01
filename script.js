/* =========================================================================
   《The Seven Lost Scrolls》 (七卷天书) — Hybrid Anime Engine
   Supports Real PNG/JPG/MP3 Assets + Seamless Fallback + Typewriter FX
   ========================================================================= */

const SAVE_KEY = 'seven_lost_scrolls_save_v2';

/* =========================================================================
   1. ASSET FILE PATH MAP (RELATIVE PATHS FOR GITHUB PAGES)
   ========================================================================= */
const ASSET_PATHS = {
  chars: {
    'hero-normal': 'assets/images/hero-normal.png',
    'hero-battle': 'assets/images/hero-battle.png',
    'heroine-normal': 'assets/images/heroine-normal.png',
    'heroine-cry': 'assets/images/heroine-cry.png',
    'villain-normal': 'assets/images/villain-normal.png',
    'villain-battle': 'assets/images/villain-battle.png'
  },
  scenes: {
    title: 'assets/images/bg-title.jpg',
    village: 'assets/images/bg-village-peace.jpg',
    burning: 'assets/images/bg-village-fire.jpg',
    bamboo: 'assets/images/bg-ch1-bamboo.jpg',
    temple: 'assets/images/bg-ch2-temple.jpg',
    library: 'assets/images/bg-ch3-library.jpg',
    pavilion: 'assets/images/bg-ch4-pavilion.jpg',
    snow: 'assets/images/bg-ch5-snow.jpg',
    city: 'assets/images/bg-ch6-city.jpg',
    bloodmoon: 'assets/images/bg-ch7-bloodmoon.jpg'
  },
  audio: {
    explore: 'assets/audio/bgm-explore.mp3',
    emotional: 'assets/audio/bgm-emotional.mp3',
    battle: 'assets/audio/bgm-boss.mp3',
    victory: 'assets/audio/bgm-victory.mp3',
    click: 'assets/audio/sfx-click.mp3',
    draw: 'assets/audio/sfx-sword-draw.mp3',
    clash: 'assets/audio/sfx-sword-clash.mp3'
  }
};

/* =========================================================================
   2. HYBRID AUDIO ENGINE (MP3 WITH AUTOMATIC WEB AUDIO SYNTH FALLBACK)
   ========================================================================= */
class HybridWuxiaAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.enabled = true;
    this.volume = 0.6;
    this.currentMood = null;
    this.bgmPlayer = null;
    this.synthLoop = null;
    this.step = 0;
    this.failedFiles = new Set();
  }

  initSynth() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.musicGain.gain.value = 0.55;
      this.sfxGain.gain.value = 0.85;
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setVolume(val) {
    this.volume = Number(val);
    if (this.bgmPlayer && this.enabled) this.bgmPlayer.volume = this.volume;
    if (this.masterGain && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  toggle() {
    this.initSynth();
    this.enabled = !this.enabled;
    if (this.bgmPlayer) {
      if (this.enabled) {
        this.bgmPlayer.volume = this.volume;
        this.bgmPlayer.play().catch(() => {});
      } else {
        this.bgmPlayer.pause();
      }
    }
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.08);
    }
    return this.enabled;
  }

  stopBGM() {
    if (this.bgmPlayer) {
      this.bgmPlayer.pause();
      this.bgmPlayer.currentTime = 0;
      this.bgmPlayer = null;
    }
    if (this.synthLoop) {
      clearInterval(this.synthLoop);
      this.synthLoop = null;
    }
  }

  setMood(mood) {
    if (this.currentMood === mood && (this.bgmPlayer || this.synthLoop)) return;
    this.initSynth();
    this.stopBGM();
    this.currentMood = mood;

    const moodEl = document.getElementById('audio-mood');
    const labels = {
      explore: '♪ Guzheng & Bamboo Wind',
      emotional: '♪ Sorrowful Erhu',
      battle: '♪ Crimson Peak War Drums',
      victory: '♪ Dawn Over Qinghe'
    };
    if (moodEl) moodEl.textContent = labels[mood] || '♪ Jianghu OST';

    const mp3Path = ASSET_PATHS.audio[mood];
    if (mp3Path && !this.failedFiles.has(mp3Path)) {
      const player = new Audio(mp3Path);
      player.loop = true;
      player.volume = this.enabled ? this.volume : 0;
      player.addEventListener('error', () => {
        this.failedFiles.add(mp3Path);
        if (this.currentMood === mood) {
          this.bgmPlayer = null;
          this.startSynthBGM(mood);
        }
      });
      this.bgmPlayer = player;
      if (this.enabled) {
        player.play().catch(() => {
          this.failedFiles.add(mp3Path);
          if (this.currentMood === mood) {
            this.bgmPlayer = null;
            this.startSynthBGM(mood);
          }
        });
      }
    } else {
      this.startSynthBGM(mood);
    }
  }

  // Fallback Procedural Chinese Pentatonic Music
  startSynthBGM(mood) {
    if (this.synthLoop) clearInterval(this.synthLoop);
    this.step = 0;
    const exploreScale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25];
    const sorrowScale = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
    const battleScale = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23];

    if (mood === 'explore' || mood === 'victory') {
      const pat = [0, 3, 4, 5, 4, 3, 1, 2];
      this.synthLoop = setInterval(() => {
        const note = exploreScale[pat[this.step % pat.length]];
        this.playGuzheng(note, 2.0, 0.17);
        if (this.step % 4 === 0) this.playWindString(exploreScale[(this.step / 4) % 5], 3.1, 0.08, false);
        this.step++;
      }, 950);
    } else if (mood === 'emotional') {
      const pat = [3, 2, 1, 0, 1, 3, 4, 2];
      this.synthLoop = setInterval(() => {
        const note = sorrowScale[pat[this.step % pat.length]];
        this.playGuzheng(note * 0.5, 2.4, 0.14);
        if (this.step % 2 === 0) this.playWindString(note, 2.6, 0.12, true);
        this.step++;
      }, 1250);
    } else if (mood === 'battle') {
      const pat = [0, 0, 3, 2, 0, 4, 3, 1];
      this.synthLoop = setInterval(() => {
        const note = battleScale[pat[this.step % pat.length]];
        this.playGuzheng(note * 2, 0.7, 0.2);
        if (this.step % 2 === 0) this.playDrum(0.32);
        if (this.step % 4 === 0) this.playWindString(note * 2, 1.3, 0.1, true);
        this.step++;
      }, 420);
    }
  }

  playGuzheng(freq, duration = 1.6, vol = 0.2) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(400, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + duration);
  }

  playWindString(freq, duration = 2.4, vol = 0.1, isErhu = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = isErhu ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'bandpass';
    filter.frequency.value = isErhu ? freq * 2.1 : freq * 1.4;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + duration);
  }

  playDrum(vol = 0.34) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.32);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playSfxFileOrFallback(key, fallbackFn) {
    if (!this.enabled) return;
    this.initSynth();
    const path = ASSET_PATHS.audio[key];
    if (path && !this.failedFiles.has(path)) {
      const sfx = new Audio(path);
      sfx.volume = Math.min(1, this.volume * 1.15);
      sfx.addEventListener('error', () => {
        this.failedFiles.add(path);
        fallbackFn();
      });
      sfx.play().catch(() => {
        this.failedFiles.add(path);
        fallbackFn();
      });
    } else {
      fallbackFn();
    }
  }

  sfxClick() {
    this.playSfxFileOrFallback('click', () => {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(780, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.08);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.1);
    });
  }

  sfxSwordDraw() {
    this.playSfxFileOrFallback('draw', () => {
      const now = this.ctx.currentTime;
      [1320, 1980, 2740].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f * 0.7, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.15, now + 0.45);
        gain.gain.setValueAtTime(0.09 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.68);
      });
    });
  }

  sfxSwordClash(heavy = false) {
    this.playSfxFileOrFallback('clash', () => {
      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * (heavy ? 0.42 : 0.24);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = heavy ? 1600 : 2500;
      filter.Q.value = 3.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(heavy ? 0.55 : 0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.42 : 0.24));
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      noise.start(now);
      this.playDrum(heavy ? 0.45 : 0.25);
    });
  }
}

const audio = new HybridWuxiaAudio();

/* =========================================================================
   3. TYPEWRITER DIALOGUE ENGINE (VISUAL NOVEL UX)
   ========================================================================= */
const Typewriter = {
  timer: null,
  isTyping: false,
  fullText: '',
  targetEl: null,

  start(el, text, speed = 22) {
    this.stop();
    this.targetEl = el;
    this.fullText = text;
    this.isTyping = true;
    el.textContent = '';
    el.classList.remove('done');
    el.classList.add('typing');

    let i = 0;
    this.timer = setInterval(() => {
      i++;
      el.textContent = text.slice(0, i);
      if (i >= text.length) {
        this.finish();
      }
    }, speed);
  },

  finish() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.isTyping = false;
    if (this.targetEl) {
      this.targetEl.textContent = this.fullText;
      this.targetEl.classList.remove('typing');
      this.targetEl.classList.add('done');
    }
  },

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.isTyping = false;
  }
};

/* =========================================================================
   4. HYBRID VISUAL RENDERER (REAL PNG/JPG + AUTOMATIC SVG FALLBACK)
   ========================================================================= */
const FallbackSVG = {
  scene(type) {
    const palettes = {
      title: ['#061611', '#123829', '#255c44', '#ebd08c', '#07110d'],
      village: ['#0b221a', '#1b4735', '#346e52', '#f7e4b4', '#081510'],
      burning: ['#1e0709', '#5c1215', '#a8291d', '#ff9b54', '#160607'],
      bamboo: ['#081d15', '#174231', '#2f6b4f', '#e5d49f', '#07140f'],
      temple: ['#0d1821', '#1f3440', '#3d5866', '#e8d9b5', '#0a1217'],
      library: ['#1a120d', '#3d2518', '#6b3f24', '#f2cd7e', '#120c08'],
      pavilion: ['#091722', '#17384d', '#2d5c73', '#d7e8f0', '#071118'],
      snow: ['#101c26', '#2a4154', '#58748a', '#f2f7fa', '#0b141c'],
      city: ['#171310', '#3a2c22', '#664d38', '#e6c382', '#100c09'],
      bloodmoon: ['#17050a', '#420c17', '#781524', '#e83a4c', '#0e0407']
    };
    const [skyTop, skyMid, mtnBack, moonCol, fg] = palettes[type] || palettes.bamboo;
    const isBlood = type === 'bloodmoon';
    const isBurning = type === 'burning';
    return `
      <svg viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="fb_${type}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${skyTop}"/>
            <stop offset="65%" stop-color="${skyMid}"/>
            <stop offset="100%" stop-color="${fg}"/>
          </linearGradient>
        </defs>
        <rect width="1200" height="420" fill="url(#fb_${type})"/>
        <circle cx="${isBlood ? 600 : 880}" cy="${isBlood ? 150 : 105}" r="${isBlood ? 70 : 42}" fill="${moonCol}" opacity="${isBurning ? 0.55 : 0.9}"/>
        <path d="M0 310 Q160 175 330 265 T710 215 T1040 245 L1200 200 L1200 420 L0 420 Z" fill="${mtnBack}" opacity="0.65"/>
        <path d="M0 355 Q260 260 560 325 T1200 300 L1200 420 L0 420 Z" fill="${fg}"/>
      </svg>`;
  },

  char(key) {
    const labelMap = {
      'hero-normal': ['沈墨言', '#162822', '#7c141f'],
      'hero-battle': ['沈墨言 · 拔剑', '#162822', '#a81c2b'],
      'heroine-normal': ['林清雪', '#2b5946', '#e4ece7'],
      'heroine-cry': ['林清雪 · 泣别', '#243c3d', '#99c4d6'],
      'villain-normal': ['血冥尊主', '#2e080e', '#991827'],
      'villain-battle': ['血冥尊主 · 决战', '#3b070e', '#d62439']
    };
    const [title, bg, accent] = labelMap[key] || ['武侠', '#15251f', '#c8a45c'];
    return `
      <svg viewBox="0 0 240 310" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="cg_${key}" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stop-color="${accent}" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="120" cy="145" r="105" fill="url(#cg_${key})"/>
        <path d="M56 310 L76 184 Q120 162 164 184 L184 310 Z" fill="${bg}" stroke="#c8a45c" stroke-width="2"/>
        <circle cx="120" cy="108" r="36" fill="#f3dac2" stroke="#1b1512" stroke-width="2"/>
        <text x="120" y="255" text-anchor="middle" fill="#ebd08c" font-family="serif" font-size="18">${title}</text>
      </svg>`;
  }
};

function renderSceneHTML(sceneKey, useKenBurns = true) {
  const src = ASSET_PATHS.scenes[sceneKey] || '';
  return `
    <div class="scene-layer">
      <img
        class="scene-img ${useKenBurns ? 'ken-burns' : ''}"
        src="${src}"
        alt="${sceneKey} backdrop"
        loading="lazy"
        onerror="this.style.display='none'; this.nextElementSibling.style.display='block';"
      />
      <div class="scene-fallback" style="display:none;">
        ${FallbackSVG.scene(sceneKey)}
      </div>
    </div>`;
}

function renderCharHTML(charKey, extraClass = '') {
  const src = ASSET_PATHS.chars[charKey] || '';
  return `
    <div class="sprite-wrap ${extraClass}">
      <img
        class="char-sprite"
        src="${src}"
        alt="${charKey}"
        onerror="this.style.display='none'; this.nextElementSibling.style.display='block';"
      />
      <div class="char-fallback" style="display:none;">
        ${FallbackSVG.char(charKey)}
      </div>
    </div>`;
}

/* =========================================================================
   5. COMPLETE STUDY NOTES DATA (ALL 7 SUBTOPICS 2.1 - 2.7 — EXACT FACTS)
   ========================================================================= */
const CHAPTERS_DATA = [
  {
    id: 1,
    code: '2.1',
    scrollNum: '卷一',
    location: 'Bamboo Forest Village',
    locationCn: '竹林村',
    sceneType: 'bamboo',
    title: '2.1 Maksud Nasionalisme',
    shortDesc: 'Memahami definisi umum nasionalisme serta tafsiran tujuh tokoh sejarah dan pemikir terkemuka.',
    quote: '“Before a blade strikes, the heart must know what it defends.” — Shen Moyan',
    introDialogue: [
      { speaker: 'Narrator', side: 'none', text: 'Mist weaves through the emerald stalks of Bamboo Forest Village. Beneath an ancient stone lantern lies the First Lost Scroll.' },
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'So this is where the trail begins. My master once said a nation falls not when walls break, but when its people forget who they are.' },
      { speaker: 'Lin Qingxuan', side: 'right', char: 'heroine-normal', text: 'Moyan! You left Qinghe without a word. If you truly mean to trace Lord Xue Ming across the seven realms, at least read the scroll carefully first.' }
    ],
    outroDialogue: [
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'Love for one’s people, unity, and sovereignty… now I understand why Xue Ming fears these scrolls.' },
      { speaker: 'Lin Qingxuan', side: 'right', char: 'heroine-normal', text: 'The next trail leads upward to the Misty Mountain Temple. Take care on the stone steps.' }
    ],
    sections: [
      {
        heading: 'Definisi Umum Nasionalisme',
        type: 'list',
        items: [
          'Perasaan <mark class="kw">cinta mendalam</mark> terhadap bangsa dan negara.',
          'Semangat kebangsaan <mark class="kw">menentang penjajahan</mark> dan membela bangsa serta negara.',
          'Gerakan mencapai <mark class="kw">kebebasan politik, ekonomi, dan sosial</mark> daripada penguasaan asing; melahirkan perasaan kekitaan berasaskan persamaan kebudayaan dan pengalaman sejarah untuk membina bangsa bersatu dan negara berdaulat.',
          'Idea nasionalisme berbeza mengikut negara dan zaman bergantung pada pengalaman sejarah serta pengaruh sekeliling (<mark class="kw">keturunan, agama, bahasa, adat resam</mark>).'
        ]
      },
      {
        heading: 'Tafsiran Tokoh Tentang Nasionalisme',
        type: 'accordions',
        cards: [
          {
            title: 'Hans Kohn',
            content: 'Gerakan yang meletakkan <mark class="kw">kesetiaan seseorang hanya kepada negara atau bangsanya</mark>.'
          },
          {
            title: 'Profesor William R. Roff',
            content: 'Kebangkitan nasionalisme Melayu ketara pada <mark class="kw">dekad terakhir sebelum Perang Dunia Kedua</mark> akibat ancaman terhadap kepentingan Melayu dan faktor ekonomi, serta kebimbangan terhadap <mark class="kw">sekularisme dan imperialisme Barat</mark> di Tanah Melayu.'
          },
          {
            title: "Dato' Onn Jaafar",
            content: 'Menzahirkan bangsa yang <mark class="kw">tegap, kuat, berdiri di atas kaki sendiri</mark>, dan mengambil tempat yang sebenar di sisi bangsa lain yang tegap dan bersatu.'
          },
          {
            title: 'Dr. Burhanuddin al-Helmi',
            content: 'Perjuangan menentang penjajahan perlu ada persatuan dan perpaduan kuat (<mark class="kw">National Fronts</mark>), serta berpegang pada tatatertib dan adab sopan bangsa Melayu serta <mark class="kw">agama Islam</mark>.'
          },
          {
            title: 'Dr. R. Suntharalingam',
            content: 'Fenomena sejagat yang mengiktiraf hak setiap bangsa menubuhkan negara sendiri, <mark class="kw">memindahkan kedaulatan kepada rakyat</mark>, dan menuntut kesetiaan ulung individu kepada negara bangsa.'
          },
          {
            title: 'Profesor Datuk Zainal Abidin Abdul Wahid',
            content: 'Nasionalisme Melayu bukan gejala baharu hasil gabungan British, sebaliknya wujud sejak zaman <mark class="kw">Kesultanan Melayu Melaka</mark> dengan ciri kesetiaan kepada raja dan faham kebangsaan bersifat <mark class="kw">"Tanah Melayuan"</mark>.'
          },
          {
            title: "Profesor Emeritus Tan Sri Dato' Dr. Khoo Kay Kim",
            content: 'Dalam konteks Melayu sebelum merdeka, nasionalisme merujuk perjuangan orang Melayu <mark class="kw">mendapatkan kembali kedudukan unggul</mark> dalam negara sendiri.'
          }
        ]
      }
    ],
    quiz: [
      {
        q: 'Tokoh manakah yang menyatakan nasionalisme Melayu telah wujud sejak zaman Kesultanan Melayu Melaka dengan faham "Tanah Melayuan"?',
        options: ['Hans Kohn', 'Profesor Datuk Zainal Abidin Abdul Wahid', 'Profesor William R. Roff', "Dato' Onn Jaafar"],
        answer: 1,
        exp: 'Profesor Datuk Zainal Abidin Abdul Wahid menegaskan nasionalisme Melayu wujud sejak Kesultanan Melayu Melaka.'
      },
      {
        q: 'Apakah penekanan utama Dr. Burhanuddin al-Helmi dalam perjuangan menentang penjajahan?',
        options: ['Menghapuskan sistem raja berperlembagaan', 'Persatuan dan perpaduan kuat (National Fronts) berpegang pada adab Melayu dan agama Islam', 'Memindahkan pusat pentadbiran ke luar negara', 'Menyerahkan ekonomi kepada kuasa asing'],
        answer: 1,
        exp: 'Dr. Burhanuddin al-Helmi menekankan National Fronts serta pegangan tatatertib, adab sopan bangsa Melayu dan agama Islam.'
      },
      {
        q: 'Siapakah yang mentakrifkan nasionalisme sebagai gerakan yang meletakkan kesetiaan seseorang hanya kepada negara atau bangsanya?',
        options: ['Dr. R. Suntharalingam', 'Hans Kohn', "Prof. Emeritus Tan Sri Dato' Dr. Khoo Kay Kim", 'Profesor William R. Roff'],
        answer: 1,
        exp: 'Hans Kohn menyatakan nasionalisme meletakkan kesetiaan hanya kepada negara atau bangsa.'
      }
    ]
  },

  {
    id: 2,
    code: '2.2',
    scrollNum: '卷二',
    location: 'Misty Mountain Temple',
    locationCn: '云雾古寺',
    sceneType: 'temple',
    title: '2.2 Perkembangan Idea Nasionalisme di Barat',
    shortDesc: 'Menelusuri Revolusi Keagungan di England (1688), Revolusi Amerika (1776), dan Revolusi Perancis (1789).',
    quote: '“When rulers forget justice, the mountain winds rise against the throne.” — Shen Moyan',
    introDialogue: [
      { speaker: 'Narrator', side: 'none', text: 'High above the clouds, incense smoke curls across the courtyard of Misty Mountain Temple.' },
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'An old monk hid the Second Scroll beneath the bronze bell before Xue Ming’s men burned the eastern gate.' },
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'It records how distant Western realms rose against absolute kings and foreign taxation.' }
    ],
    outroDialogue: [
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'From England’s Bill of Rights to the fall of Bastile—no tyrant rules unchallenged forever. Xue Ming will learn this too.' }
    ],
    sections: [
      {
        heading: 'Latar Belakang Nasionalisme di Barat',
        type: 'intro',
        text: 'Berkembang hasil <mark class="kw">penentangan terhadap pemerintahan beraja</mark> yang dianggap simbol penindasan hak dan kebebasan rakyat, serta perjuangan menentang penjajahan kuasa asing.'
      },
      {
        heading: 'Tiga Revolusi Utama di Barat',
        type: 'accordions',
        cards: [
          {
            title: 'Revolusi Keagungan di England (1688)',
            bullets: [
              'Tercetus kerana keinginan menegakkan <mark class="kw">kedaulatan parlimen</mark> dan hak asasi rakyat, serta <mark class="kw">Raja James II</mark> membelakangkan parlimen semasa menggubal undang-undang.',
              'Ahli parlimen menentang pemerintahan beraja berkuasa mutlak dengan sokongan <mark class="kw">Mary II</mark> dan suaminya, <mark class="kw">William of Orange</mark> dari Belanda.',
              'Raja James II melarikan diri ke Perancis; peralihan kuasa berlaku secara <mark class="kw">aman tanpa pertumpahan darah</mark>.',
              'Memantapkan kedaulatan parlimen dan sistem <mark class="kw">raja berperlembagaan</mark>; <mark class="kw">Bill of Rights</mark> digubal memberi keutamaan kepada parlimen menggubal undang-undang dan hak mengutip cukai.'
            ]
          },
          {
            title: 'Revolusi Amerika (1776)',
            bullets: [
              'Reaksi orang Amerika menentang penjajahan British yang tidak melindungi hak rakyat <mark class="kw">13 tanah jajahan British</mark> di Amerika.',
              'Menentang akta cukai British (<mark class="kw">Akta Pelayaran, Akta Gula, Akta Setem, Akta Teh</mark>) dengan slogan <mark class="kw">"tiada cukai tanpa perwakilan"</mark>.',
              'Kongres diketuai <mark class="kw">George Washington</mark> mengisytiharkan perang terhadap British dan meluluskan <mark class="kw">Perisytiharan Kemerdekaan Amerika</mark> (ditulis <mark class="kw">Thomas Jefferson</mark>, Julai 1776) yang menegaskan hak rakyat membentuk kerajaan baharu jika hak kehidupan, kebebasan, dan kebahagiaan tidak dijamin.',
              'Berakhir pada tahun <mark class="kw">1783</mark> apabila British mengakui kemerdekaan Amerika; 13 bekas tanah jajahan digabungkan menjadi Amerika Syarikat dengan sistem pemerintahan <mark class="kw">demokrasi</mark>.'
            ]
          },
          {
            title: 'Revolusi Perancis (1789)',
            bullets: [
              'Tercetus daripada idea nasionalisme (<mark class="kw">kebebasan, persamaan, persaudaraan</mark>) oleh pemikir Perancis seperti <mark class="kw">Jean Jacques Rousseau</mark> dan <mark class="kw">Voltaire</mark>.',
              'Rousseau menulis <mark class="kw">The Social Contract</mark> (keunggulan suara rakyat / <mark class="kw">"hasrat umum"</mark> lebih tinggi daripada institusi raja dan birokrasi).',
              'Menentang pemerintahan autokratik <mark class="kw">Raja Louis XVI (1774–1792)</mark> dan golongan bangsawan yang memonopoli keistimewaan sementara rakyat terbeban dengan cukai.',
              'Menggempur <mark class="kw">penjara Bastile</mark>, membebaskan tahanan politik, menggulingkan Raja Louis XVI, dan melahirkan <mark class="kw">Republik Perancis</mark> yang menamatkan sistem beraja.'
            ]
          }
        ]
      }
    ],
    quiz: [
      {
        q: 'Mengapakah peristiwa di England pada tahun 1688 dikenali sebagai Revolusi Keagungan?',
        options: ['Melibatkan perang saudara berpanjangan', 'Peralihan kuasa berlaku secara aman tanpa pertumpahan darah', 'Berjaya menakluk Perancis', 'Menghapuskan institusi parlimen'],
        answer: 1,
        exp: 'Raja James II melarikan diri ke Perancis dan peralihan kuasa kepada Mary II serta William of Orange berlaku secara aman tanpa pertumpahan darah.'
      },
      {
        q: 'Apakah slogan yang digunakan penduduk 13 tanah jajahan Amerika bagi menentang akta cukai British?',
        options: ['Kebebasan, Persamaan, Persaudaraan', 'Tiada cukai tanpa perwakilan', 'Hasrat umum mengatasi raja', 'Satu bangsa satu bahasa'],
        answer: 1,
        exp: 'Penduduk Amerika menentang Akta Pelayaran, Gula, Setem dan Teh dengan slogan "tiada cukai tanpa perwakilan".'
      },
      {
        q: 'Siapakah penulis karya The Social Contract yang mengetengahkan keunggulan suara rakyat ("hasrat umum")?',
        options: ['Thomas Jefferson', 'Voltaire', 'Jean Jacques Rousseau', 'George Washington'],
        answer: 2,
        exp: 'Jean Jacques Rousseau menulis The Social Contract yang mencetuskan idea Revolusi Perancis 1789.'
      }
    ]
  },

  {
    id: 3,
    code: '2.3',
    scrollNum: '卷三',
    location: 'Ancient Imperial Library',
    locationCn: '藏书阁',
    sceneType: 'library',
    title: '2.3 Perkembangan Nasionalisme di Asia',
    shortDesc: 'Kebangkitan di India, China, Empayar Uthmaniyah dan Mesir (Pan-Islamisme & Islah), serta Pemulihan Meiji di Jepun.',
    quote: '“Ink endures longer than empires. Within these shelves sleeps the awakening of Asia.” — Shen Moyan',
    introDialogue: [
      { speaker: 'Narrator', side: 'none', text: 'Towering cedar bookshelves vanish into golden candlelight inside the Ancient Imperial Library.' },
      { speaker: 'Lin Qingxuan', side: 'right', char: 'heroine-normal', text: 'Look at these seal marks on the floor—someone searched this archive recently. Xue Ming was looking for the Third Scroll too.' },
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'He missed the hidden compartment behind the jade screen. Let us study what the scholars left behind.' }
    ],
    outroDialogue: [
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'From Gandhi’s Satyagraha to Sun Yat Sen’s San Min Chu-i and the spirit of Bushido… every realm forged its own path to dignity.' }
    ],
    sections: [
      {
        heading: 'Gambaran Umum Nasionalisme di Asia',
        type: 'intro',
        text: 'Kesinambungan idea nasionalisme Barat akibat pertembungan dengan bangsa Eropah dan reaksi terhadap kedatangan serta penjajahan kuasa Eropah di Asia (<mark class="kw">India, China, Mesir, empayar Uthmaniyah, Jepun</mark>).'
      },
      {
        heading: 'Perkembangan Mengikut Negara & Empayar',
        type: 'accordions',
        cards: [
          {
            title: 'Nasionalisme di India',
            bullets: [
              'Reaksi penduduk tempatan terhadap dasar imperialisme British, bermula dengan kebangkitan dalam <mark class="kw">Dahagi India 1857</mark>.',
              'Awalnya berunsur isu sosioagama; pertubuhan <mark class="kw">Brahmo Samaj</mark> dan <mark class="kw">Arya Samaj</mark> menanam cinta budaya tempatan kesan pengaruh budaya Barat.',
              'Kemunculan golongan intelektual (pendidikan Barat) menjadikan gerakan lebih tersusun melalui penubuhan <mark class="kw">Kongres Kebangsaan India (INC)</mark> dan <mark class="kw">Liga Muslim</mark>.',
              'Awal abad ke-20 muncul gerakan radikal (<mark class="kw">Bal Gangadhar Tilak, Bipin Chandra Pal</mark>) secara militan menentang British; selepas Perang Dunia Pertama, INC mengamalkan dasar tidak bekerjasama.',
              '<mark class="kw">Mahatma Gandhi</mark> menjadikan <mark class="kw">satyagraha</mark> (berpegang teguh kepada kebenaran, perjuangan tanpa keganasan) sebagai pegangan.',
              'Selepas Perang Dunia Kedua, jawatankuasa khas merangka pembahagian India dan Pakistan: <mark class="kw">Pakistan merdeka pada 14 Ogos 1947</mark> (<mark class="kw">Muhammad Ali Jinnah</mark> sebagai Gabenor Jeneral pertama), dan <mark class="kw">India merdeka pada 15 Ogos 1947</mark> (<mark class="kw">Jawaharlal Nehru</mark> sebagai Perdana Menteri pertama).'
            ]
          },
          {
            title: 'Nasionalisme di China',
            bullets: [
              'Bertujuan mengukuhkan peradaban China daripada ancaman penguasaan politik dan ekonomi kuasa asing.',
              'Bermula dengan penentangan terhadap <mark class="kw">Dinasti Manchu</mark> (kerajaan Manchuria) yang dianggap orang luar, hilang mandat, dan gagal menghalang pengaruh Barat; seterusnya bercorak anti-Barat.',
              'Dipelopori <mark class="kw">Dr. Sun Yat Sen</mark> dengan <mark class="kw">Tiga Prinsip Rakyat (San Min Chu-i)</mark>: nasionalisme, demokrasi, dan kebajikan sosial.',
              'Menjadi asas <mark class="kw">Revolusi China 1911</mark> yang menumbangkan pemerintahan Dinasti Manchu dan mewujudkan republik di China.'
            ]
          },
          {
            title: 'Nasionalisme Empayar Uthmaniyah dan Mesir',
            bullets: [
              'Lahir daripada kesedaran mempertahankan sistem pemerintahan Islam dan agama Islam akibat ancaman imperialisme Barat pada abad ke-19, mencetuskan <mark class="kw">gerakan Pan-Islamisme</mark> dan <mark class="kw">gerakan Islah</mark>.'
            ],
            subBlocks: [
              {
                title: 'Gerakan Pan-Islamisme',
                items: [
                  'Tahun <mark class="kw">1883</mark>, <mark class="kw">Sayyid Jamal al-Din al-Afghani</mark> menubuhkan kumpulan <mark class="kw">al-Urwah al-Wuthqa</mark> (Ikatan yang Kuat) dan menerbitkan akhbar al-Urwah al-Wuthqa untuk menyeru penyatuan persaudaraan umat Islam menghalang peluasan kuasa Barat.',
                  'Tahun <mark class="kw">1914</mark>, empayar Uthmaniyah mengeluarkan <mark class="kw">fatwa</mark> menyeru umat Islam yang ditindas penjajah bangkit berjuang bersama empayar Uthmaniyah.',
                  'Digerakkan oleh pemerintah <mark class="kw">Khalifah Abdul Hamid II</mark> dan mendapat sokongan umat Islam termasuk di Tanah Melayu (contohnya kebangkitan <mark class="kw">Tok Janggut</mark> menentang British di Kelantan, 1915).'
                ]
              },
              {
                title: 'Gerakan Islah',
                items: [
                  'Gerakan pemulihan Islam yang dipelopori <mark class="kw">Sayyid Jamal al-Din al-Afghani</mark> dan <mark class="kw">Sheikh Muhammad Abduh</mark>.',
                  'Imperialisme Barat di Mesir membawa pertembungan kebudayaan Eropah-Amerika dengan budaya tempatan.',
                  'Menyeru umat Islam berpegang pada ajaran Islam sebenar berpandukan <mark class="kw">al-Quran dan Hadis</mark> serta memperbaiki kehidupan masyarakat bagi melepaskan diri daripada penjajahan.'
                ]
              }
            ]
          },
          {
            title: 'Nasionalisme di Jepun',
            bullets: [
              'Digerakkan pemerintah Jepun atas kesedaran mencapai kemajuan bagi mengelakkan ancaman imperialisme Barat.',
              '<mark class="kw">Maharaja Mikado Meiji</mark> melancarkan gerakan pemulihan Jepun menekankan pemodenan mengikut model Barat supaya dihormati kuasa Barat.',
              'Prinsip dan semangat <mark class="kw">bushido</mark> (sanggup menanggung risiko, bersungguh-sungguh mencapai cita-cita, sedia berkorban demi ketua dan negara) dijadikan asas nasionalisme semasa Pemulihan Meiji.',
              'Pemulihan Meiji menjadikan Jepun negara perindustrian dan kuasa tentera yang kuat di Asia pada awal abad ke-20; desakan ekonomi dan nasionalisme melampau golongan tentera kemudian menjadikan Jepun kuasa imperialisme di Asia.'
            ]
          }
        ]
      }
    ],
    quiz: [
      {
        q: 'Apakah prinsip perjuangan tanpa keganasan yang dijadikan pegangan Mahatma Gandhi di India?',
        options: ['Bushido', 'San Min Chu-i', 'Satyagraha', 'Pan-Islamisme'],
        answer: 2,
        exp: 'Mahatma Gandhi menjadikan satyagraha (berpegang teguh kepada kebenaran, tanpa keganasan) sebagai pegangan.'
      },
      {
        q: 'Siapakah yang mempelopori Tiga Prinsip Rakyat (San Min Chu-i) sehingga tercetusnya Revolusi China 1911?',
        options: ['Maharaja Mikado Meiji', 'Dr. Sun Yat Sen', 'Muhammad Ali Jinnah', 'Bal Gangadhar Tilak'],
        answer: 1,
        exp: 'Dr. Sun Yat Sen mengemukakan Tiga Prinsip Rakyat: nasionalisme, demokrasi, dan kebajikan sosial.'
      },
      {
        q: 'Apakah nama kumpulan dan akhbar yang ditubuhkan oleh Sayyid Jamal al-Din al-Afghani pada tahun 1883?',
        options: ['Al-Imam', 'al-Urwah al-Wuthqa', 'Brahmo Samaj', 'Kalayan'],
        answer: 1,
        exp: 'al-Urwah al-Wuthqa (Ikatan yang Kuat) menyeru penyatuan persaudaraan umat Islam menghalang peluasan kuasa Barat.'
      }
    ]
  },

  {
    id: 4,
    code: '2.4',
    scrollNum: '卷四',
    location: 'Abandoned Water Pavilion',
    locationCn: '寒江水榭',
    sceneType: 'pavilion',
    title: '2.4 Perkembangan Nasionalisme di Asia Tenggara',
    shortDesc: 'Perjuangan kemerdekaan di Filipina, Burma (Myanmar), Vietnam, Indonesia serta pemodenan kedaulatan di Thailand.',
    quote: '“Even still waters hide fierce currents beneath the moon.” — Shen Moyan',
    introDialogue: [
      { speaker: 'Narrator', side: 'none', text: 'Lantern light ripples over a silent lake. On a weathered bridge stands the Abandoned Water Pavilion.' },
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'The Fourth Scroll rests inside a lacquered chest. Its ink speaks of five southern realms fighting to guard their homeland.' }
    ],
    outroDialogue: [
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'Some fought with pens, some with revolution, and Thailand through diplomacy and reform. Wisdom takes many forms.' },
      { speaker: 'Lin Qingxuan', side: 'right', char: 'heroine-normal', text: 'The northern pass ahead is buried in snow. Let us rest briefly before ascending.' }
    ],
    sections: [
      {
        heading: 'Gambaran Umum Asia Tenggara',
        type: 'intro',
        text: 'Kebanyakan berakar umbi daripada gerakan membebaskan diri daripada kuasa Barat (seperti di <mark class="kw">Filipina, Burma/Myanmar, Vietnam, Indonesia</mark>), manakala di <mark class="kw">Thailand</mark> bersifat menuntut pembaharuan pentadbiran bagi mengekalkan kedaulatan negara daripada ancaman imperialisme.'
      },
      {
        heading: 'Nasionalisme di Lima Negara Asia Tenggara',
        type: 'accordions',
        cards: [
          {
            title: 'Nasionalisme di Filipina',
            bullets: [
              'Muncul untuk menghapuskan penjajahan asing; tokoh utama termasuk <mark class="kw">Jose Rizal, Andres Bonifacio, dan Emilio Aguinaldo</mark>.',
              'Peringkat awal berbentuk <mark class="kw">Gerakan Propaganda</mark> (dipimpin Jose Rizal) menuntut Filipina dijadikan sebahagian wilayah Sepanyol dengan hak sama rata; Rizal turut menubuhkan <mark class="kw">Liga Filipina (1892)</mark> mendesak perubahan politik, ekonomi, dan sosial.',
              'Kegagalan Gerakan Propaganda mencetuskan nasionalisme radikal: Bonifacio menubuhkan <mark class="kw">Katipunan</mark> untuk merdeka melalui revolusi dan menyebarkan idea revolusi melalui akhbar <mark class="kw">Kalayan</mark>.',
              'Bonifacio dan Aguinaldo memimpin Katipunan melancarkan <mark class="kw">Revolusi Filipina (1896)</mark> menyingkirkan Sepanyol namun gagal.',
              'Aguinaldo bekerjasama dengan Amerika Syarikat mengusir Sepanyol dan mengisytiharkan kemerdekaan Filipina (<mark class="kw">1899</mark>), tetapi tidak diiktiraf Amerika Syarikat sebaliknya diletakkan di bawah penguasaan Amerika Syarikat.',
              'Di bawah Amerika Syarikat, nasionalis beralih kepada diplomasi melalui parti politik sederhana; pendekatan kerjasama membolehkan <mark class="kw">Sergio Osmena</mark> (pemimpin Parti Nasionalis) dilantik menganggotai <mark class="kw">Dewan Perhimpunan Filipina (1907)</mark>, dan perjuangan menuntut kemerdekaan diteruskan hingga Perang Dunia Kedua.'
            ]
          },
          {
            title: 'Nasionalisme di Burma (Myanmar)',
            bullets: [
              'Manifestasi perjuangan golongan kelas menengah, <mark class="kw">sami Buddha (pongyi)</mark>, <mark class="kw">Thakin</mark> (siswazah universiti), dan petani menentang imperialisme British.',
              'Digerakkan golongan kelas menengah berpendidikan Barat kerana pengaruh British mengancam agama Buddha.',
              'Menubuhkan <mark class="kw">Persatuan Belia Buddha (1906)</mark> mengekalkan tradisi Buddha, pendidikan, dan kebudayaan Burma, menggunakan <mark class="kw">isu kasut</mark> (British memakai kasut memasuki kuil Buddha yang dianggap mencemari kesucian agama Buddha).',
              'Diambil alih pemimpin lebih radikal seperti <mark class="kw">U Ba Pe</mark>, dinamakan <mark class="kw">Majlis Persatuan Am Kesatuan Burma</mark> memperjuangkan isu bangsa Burma.',
              'Menjelang <mark class="kw">1920</mark>, <mark class="kw">Revolusi Pelajar</mark> menuntut penubuhan universiti; golongan sami Buddha menubuhkan <mark class="kw">Majlis Am Sangha Samagyi</mark> dan mencetuskan <mark class="kw">Pemberontakan Saya San (1930–1932)</mark> (diketuai Saya San, disokong petani terbeban cukai).',
              '<mark class="kw">Perlembagaan Burma 1935</mark> memisahkan Burma dengan India dan merangsang perjuangan berkerajaan sendiri.',
              'Golongan Thakin menubuhkan <mark class="kw">Parti Do Bama Asiayone</mark> (Kami Orang Burma); pemimpin seperti <mark class="kw">Aung San, Kyaw Nein, dan U Nu</mark> bergelar "Thakin" (tuan) menegaskan orang Burma mesti bertuankan orang Burma.',
              '<mark class="kw">Dr. Ba Maw</mark> memenangi pilihan raya 1937 dan dilantik menjadi Perdana Menteri pertama.'
            ]
          },
          {
            title: 'Nasionalisme di Vietnam',
            bullets: [
              'Muncul akibat perubahan sosiopolitik dan sosioekonomi selepas kedatangan Perancis.',
              'Dipelopori golongan bangsawan dan <mark class="kw">pegawai Mandarin</mark> (pembesar berpendidikan Confucius) yang memperjuangkan pemulihan sistem pemerintahan beraja, diikuti kemunculan golongan intelektual yang meningkatkan kesedaran politik dan gerakan anti-Perancis.',
              'Disalurkan melalui akhbar seperti <mark class="kw">Tribune Indige</mark> dan <mark class="kw">Cloche Felee</mark> mengkritik penindasan Perancis dan menuntut hak rakyat.',
              'Pada <mark class="kw">September 1945</mark>, <mark class="kw">Ho Chi Minh</mark> mengisytiharkan kemerdekaan <mark class="kw">Republik Demokratik Vietnam</mark> di Hanoi, Vietnam Utara, dan dilantik sebagai Presiden pertama.',
              'Vietnam Selatan (berpusat di Saigon) berada di bawah pengaruh Perancis dan Amerika Syarikat; gerakan menentang penjajahan Barat diteruskan hingga <mark class="kw">Republik Vietnam terbentuk pada tahun 1976</mark>.'
            ],
            subBlocks: [
              {
                title: 'Dua Aliran Ideologi Selepas Perang Dunia Pertama',
                items: [
                  '<strong>Nasionalisme:</strong> Dipimpin <mark class="kw">Viet Nam Quoc Dang Dang (VNQDD)</mark> / Parti Nasionalis Vietnam pimpinan <mark class="kw">Nguyen Thai Hoc</mark> (berteraskan demokrasi, nasionalisme, sosialisme); melancarkan pemberontakan tahun 1930 menentang Perancis dan menubuhkan kerajaan republik, namun dilumpuhkan oleh Perancis dengan penangkapan dan hukuman bunuh terhadap Nguyen Thai Hoc.',
                  '<strong>Komunisme:</strong> Diterajui <mark class="kw">Parti Komunis Vietnam (PKV)</mark> pimpinan <mark class="kw">Ho Chi Minh</mark>; revolusi menentang Perancis diteruskan melalui PKV.'
                ]
              }
            ]
          },
          {
            title: 'Nasionalisme di Indonesia',
            bullets: [
              'Pada awalnya berkisar <mark class="kw">isu pendidikan</mark> untuk mengubah nasib rakyat akibat dasar penjajah Belanda.',
              '<mark class="kw">Raden Adjeng Kartini</mark> mempelopori perjuangan memajukan pendidikan kaum wanita.',
              'Surat Kartini kepada rakan-rakannya di Eropah dibukukan dan diterbitkan sebagai <mark class="kw">Hilang Gelap Terbitlah Terang (1911)</mark>, kemudian diterjemahkan ke bahasa Inggeris sebagai <mark class="kw">Letters of a Javanese Princess</mark>.',
              'Surat Kartini mendedahkan dasar diskriminasi Belanda yang menindas dan membawa kemunduran kepada bangsa Indonesia.',
              'Kesedaran berkembang dengan pertubuhan tersusun seperti <mark class="kw">Muhammadiyah</mark> mempertahankan agama Islam daripada ancaman sekularisme Barat.',
              'Menjadi semakin radikal dengan parti politik memperjuangkan kemerdekaan seperti <mark class="kw">Sarekat Islam (SI)</mark>, <mark class="kw">Partai Komunis Indonesia (PKI)</mark>, dan <mark class="kw">Partai Nasionalis Indonesia (PNI)</mark> (berpengaruh di bawah kepimpinan <mark class="kw">Soekarno</mark>).',
              'Tahun <mark class="kw">1928</mark>, Kongres Pemuda Indonesia melahirkan ikrar <mark class="kw">"Sumpah Pemuda"</mark> (satu tanah air, satu bangsa, satu bahasa) sebagai tonggak nasionalisme.',
              'Soekarno mempelopori <mark class="kw">Permuafakatan Perhimpunan Politik Kebangsaan Indonesia (PPPKI)</mark>, iaitu gabungan organisasi dan parti politik yang memperjuangkan kemerdekaan Indonesia.'
            ]
          },
          {
            title: 'Nasionalisme di Thailand',
            bullets: [
              'Bertujuan <mark class="kw">mempertahankan kedaulatan negara</mark> dan menuntut penglibatan rakyat dalam pemerintahan, dipelopori Raja Thailand melalui diplomasi dan pemodenan.',
              '<mark class="kw">Raja Mongkut</mark> membina hubungan baik dengan kuasa Barat (British, Amerika Syarikat, Perancis) serta memulakan birokrasi Barat: membawa masuk <mark class="kw">80 penasihat Barat</mark> (kewangan, pelabuhan, polis dari Britain; kastam dari Amerika Syarikat; ketenteraan dari Perancis) untuk melatih pegawai tempatan, serta guru Barat (terutama British) bagi sistem pendidikan Barat, membentuk imej negara bersahabat dengan Barat.',
              'Diteruskan oleh puteranya, <mark class="kw">Raja Chulalongkorn</mark>, dengan pemodenan dan dasar terbuka supaya Thailand bebas daripada penjajahan kuasa Barat (khususnya British).',
              'Nasionalisme rakyat timbul semasa <mark class="kw">Raja Vajiravudh</mark> akibat kelemahan pentadbiran dan kegelisahan terhadap penguasaan politik oleh kerabat diraja.',
              '<mark class="kw">Nai Pridi Phanomyong</mark> dan <mark class="kw">Field Marshal Phibulsongkram</mark> menubuhkan <mark class="kw">Parti Rakyat</mark> dan melancarkan <mark class="kw">Revolusi Thai (1932)</mark> yang menamatkan raja berkuasa mutlak kepada <mark class="kw">raja berperlembagaan</mark> (raja di kedudukan tertinggi tanpa mencampuri pentadbiran yang dijalankan Perdana Menteri).',
              'Nasionalisme seterusnya berkisar ketidakpuasan hati terhadap penguasaan ekonomi oleh kapitalis Barat dan orang Cina; Perdana Menteri Phibulsongkram meluluskan undang-undang menyekat penguasaan ekonomi orang Cina dan menggalakkan penglibatan ekonomi peribumi.',
              'Semasa Perang Dunia Kedua, dasar bekerjasama dengan Jepun mengelakkan Thailand dijajah Jepun dan membolehkan Thailand memperoleh hak semula terhadap wilayah di Indochina serta negeri utara Tanah Melayu.'
            ]
          }
        ]
      }
    ],
    quiz: [
      {
        q: 'Apakah isu yang digunakan oleh Persatuan Belia Buddha (1906) di Burma untuk membangkitkan semangat nasionalisme?',
        options: ['Isu bahasa kebangsaan', 'Isu kasut (British memakai kasut memasuki kuil Buddha)', 'Isu cukai teh', 'Isu pemisahan Vietnam'],
        answer: 1,
        exp: 'British memakai kasut ketika memasuki kuil Buddha dianggap mencemari kesucian agama Buddha.'
      },
      {
        q: 'Apakah tiga ikrar utama dalam "Sumpah Pemuda" (1928) di Indonesia?',
        options: ['Kebebasan, persamaan, persaudaraan', 'Satu tanah air, satu bangsa, satu bahasa', 'Nasionalisme, demokrasi, kebajikan sosial', 'Raja, rakyat, undang-undang'],
        answer: 1,
        exp: 'Kongres Pemuda Indonesia 1928 melahirkan ikrar Sumpah Pemuda: satu tanah air, satu bangsa, satu bahasa.'
      },
      {
        q: 'Apakah kesan utama Revolusi Thai (1932) yang dilancarkan oleh Parti Rakyat?',
        options: ['Menjadikan Thailand tanah jajahan British', 'Menamatkan raja berkuasa mutlak kepada sistem raja berperlembagaan', 'Menyatukan Thailand dengan Vietnam', 'Menghapuskan jawatan Perdana Menteri'],
        answer: 1,
        exp: 'Revolusi Thai 1932 menukar pemerintahan raja berkuasa mutlak kepada raja berperlembagaan.'
      }
    ]
  },

  {
    id: 5,
    code: '2.5',
    scrollNum: '卷五',
    location: 'Snow-Covered Mountain Pass',
    locationCn: '飞雪古道',
    sceneType: 'snow',
    title: '2.5 Kesedaran Nasionalisme di Negara Kita',
    shortDesc: 'Susur galur perjuangan setempat sejak zaman Melaka hingga kebangkitan teratur melalui Islah, penulisan, dan persatuan.',
    quote: '“Cold wind cannot freeze a flame passed from generation to generation.” — Shen Moyan',
    introDialogue: [
      { speaker: 'Narrator', side: 'none', text: 'Snowflakes whip across the steep cliffs of the Snow-Covered Mountain Pass. A lone stone stele marks the resting place of ancient defenders.' },
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'The Fifth Scroll is bound in red silk. Here, the story turns closer to home—of warriors who stood against invaders and scholars who took up the pen when swords were suppressed.' }
    ],
    outroDialogue: [
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'When brute force crushed local uprisings, the struggle evolved into writing and associations. Persistence outlives tyranny.' }
    ],
    sections: [
      {
        heading: 'Perkembangan Kesedaran Nasionalisme di Tanah Air',
        type: 'accordions',
        cards: [
          {
            title: 'Sejarah Awal & Penentangan Setempat',
            bullets: [
              'Bermula sejak <mark class="kw">Kesultanan Melayu Melaka</mark> dan berkembang menghadapi ancaman Siam serta British oleh pejuang tempatan (contohnya <mark class="kw">Sultan Mahmud Shah</mark> tiga kali menyerang Portugis untuk mendapatkan Melaka; <mark class="kw">Sultan Abdullah Mukkaram Shah</mark> menentang SHTI mendapatkan semula Pulau Pinang).',
              'Penghujung abad ke-19 dan awal abad ke-20, perjuangan oleh <mark class="kw">Penghulu Dol Said, Dato\' Maharaja Lela, Pandak Lam, Dato\' Bahaman, Rentap, Mat Salleh, Tok Janggut, dan Haji Abdul Rahman Limbong</mark> bersifat setempat (menuntut kebebasan daripada ancaman luar dan mendaulatkan wilayah masing-masing), mendapat tindak balas keras penjajah sehingga memaksa perjuangan bergerak secara sederhana.'
            ]
          },
          {
            title: 'Gerakan Awal Abad ke-20 & Perkembangan Teratur',
            bullets: [
              'Dipelopori <mark class="kw">gerakan Islah</mark> oleh tokoh agama (<mark class="kw">Sheikh Muhammad Tahir Jalaluddin, Haji Abbas Mohd Taha, Syed Sheikh al-Hadi</mark>), diteruskan melalui penulisan kreatif dan akhbar oleh tokoh seperti <mark class="kw">Za\'ba, Muhammad Rakawi Yusuf, Abdul Rahim Kajai, Ibu Zain, dan Fatimah Yaakob</mark>.',
              'Pertubuhan sosioekonomi diperjuangkan golongan berpendidikan Inggeris dan Melayu (<mark class="kw">Ibrahim Haji Yaakob, Ishak Haji Muhammad, Ahmad Boestamam, Burhanuddin al-Helmi</mark>).',
              'Perjuangan mengkritik penjajah dan menyedarkan masyarakat tetap diteruskan walaupun berdepan <mark class="kw">kekangan kewangan, halangan undang-undang, dan pengawasan ketat pemerintah</mark>, bergerak secara teratur melalui penulisan dan berpersatuan.'
            ]
          }
        ]
      }
    ],
    quiz: [
      {
        q: 'Sultan manakah yang menyerang Portugis sebanyak tiga kali untuk mendapatkan semula Melaka?',
        options: ['Sultan Abdullah Mukkaram Shah', 'Sultan Mahmud Shah', 'Sultan Mansur Shah', 'Sultan Alauddin Riayat Shah'],
        answer: 1,
        exp: 'Sultan Mahmud Shah melancarkan serangan sebanyak tiga kali terhadap Portugis bagi mendapatkan kembali Melaka.'
      },
      {
        q: 'Mengapakah perjuangan nasionalisme pada awal abad ke-20 berubah menjadi lebih sederhana dan teratur melalui penulisan serta persatuan?',
        options: ['Penjajah menyerahkan kuasa secara sukarela', 'Penentangan setempat sebelumnya mendapat tindak balas keras daripada penjajah', 'Tiada lagi tokoh agama di Tanah Melayu', 'Semua akhbar diharamkan sepenuhnya'],
        answer: 1,
        exp: 'Tindak balas keras penjajah terhadap penentangan setempat memaksa perjuangan digerakkan secara sederhana dan teratur.'
      },
      {
        q: 'Antara berikut, siapakah tokoh agama yang mempelopori gerakan Islah di negara kita?',
        options: ['Rentap dan Mat Salleh', 'Sheikh Muhammad Tahir Jalaluddin, Haji Abbas Mohd Taha, dan Syed Sheikh al-Hadi', 'Jose Rizal dan Soekarno', 'Raja Mongkut dan Raja Chulalongkorn'],
        answer: 1,
        exp: 'Sheikh Muhammad Tahir Jalaluddin, Haji Abbas Mohd Taha, dan Syed Sheikh al-Hadi merupakan tokoh utama gerakan Islah.'
      }
    ]
  },

  {
    id: 6,
    code: '2.6',
    scrollNum: '卷六',
    location: 'Forgotten Ancient City',
    locationCn: '遗忘古城',
    sceneType: 'city',
    title: '2.6 Faktor Kemunculan Gerakan Nasionalisme',
    shortDesc: 'Enam faktor utama: peranan agama, penulisan kreatif, media cetak, pendidikan, golongan intelektual, serta pengaruh luar dan serantau.',
    quote: '“Every storm gathers from six winds before it breaks the sky.” — Shen Moyan',
    introDialogue: [
      { speaker: 'Narrator', side: 'none', text: 'Golden dusk settles over the broken ramparts of the Forgotten Ancient City. The Sixth Scroll rests atop a mossy sundial.' },
      { speaker: 'Lin Qingxuan', side: 'right', char: 'heroine-normal', text: 'Only one scroll remains after this… Moyan, the closer we get to Blood Moon Valley, the colder your gaze becomes.' },
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'I cannot turn back now, Qingxuan. Not after ten years. Let us uncover the six forces recorded here.' }
    ],
    outroDialogue: [
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'Faith, literature, printing presses, schools, intellectuals, and the winds of the wider world—six sparks that ignited a nation.' }
    ],
    sections: [
      {
        heading: 'Enam Faktor Kemunculan Gerakan Nasionalisme',
        type: 'accordions',
        cards: [
          {
            title: '1. Peranan Agama',
            content: 'Pelajar yang melanjutkan pelajaran di <mark class="kw">Mesir</mark> terdedah dengan falsafah <mark class="kw">gerakan Islah</mark> (<mark class="kw">Sayyid Jamal al-Din al-Afghani, Sheikh Muhammad Abduh, Rashid Rida</mark>) yang menyeru umat Islam kembali kepada ajaran Islam sebenar berpandukan <mark class="kw">al-Quran dan Hadis</mark> serta menentang imperialisme Barat.'
          },
          {
            title: '2. Penulisan Kreatif',
            content: 'Novel, cerpen, dan puisi mengungkap keperitan hidup rakyat dijajah serta menyedarkan kepentingan kebebasan — contohnya novel <mark class="kw">Melor Kuala Lumpur</mark> (Harun Aminurrashid), cerpen <mark class="kw">Cerita Awang Putat</mark> (Abdul Rahim Kajai), serta karya <mark class="kw">Pak Sako</mark> (<mark class="kw">Putera Gunung Tahan</mark> dan <mark class="kw">Anak Mat Lela Gila</mark>).'
          },
          {
            title: '3. Peranan Media Cetak',
            content: 'Akhbar dan majalah menyebarkan maklumat serta idea pembaharuan — contohnya <mark class="kw">Jawi Peranakan</mark> (menegur campur tangan British dalam hal agama Islam di Singapura dan isu bahasa Melayu), <mark class="kw">Sekola Melayu, Al-Imam, Pengasuh, Neracha</mark>, dan <mark class="kw">Fajar Sarawak</mark> (mengkritik dasar Brooke yang mengabaikan hak bumiputera Sarawak).'
          },
          {
            title: '4. Perkembangan Sistem Pendidikan',
            content: 'Abad ke-20 menyaksikan pendidikan moden Islam melalui madrasah (seperti <mark class="kw">Madrasah al-Attas</mark> di Johor Bahru, <mark class="kw">Madrasah al-Masyhur</mark> di Pulau Pinang, <mark class="kw">Madrasah al-Idrisiyah</mark> di Kuala Kangsar) yang menerima idea nasionalisme daripada Kaum Muda Sumatera Barat dan lulusan Mesir; institusi seperti <mark class="kw">Raffles Institution</mark>, <mark class="kw">Maktab Melayu Kuala Kangsar (MCKK)</mark>, dan <mark class="kw">Maktab Perguruan Sultan Idris (SITC)</mark> melahirkan pemimpin yang menuntut hak pendidikan, manakala pendedahan idea tokoh falsafah Islam dan Barat menunjukkan kelemahan bangsa dijajah serta mendesak pembaharuan British.'
          },
          {
            title: '5. Kemunculan Golongan Intelektual',
            content: 'Lahir lulusan Timur Tengah (seperti <mark class="kw">Syed Sheikh al-Hadi</mark>) serta intelektual lepasan pendidikan Inggeris dan Melayu (<mark class="kw">Abdul Kadir Adabi, Dato\' Undang Rembau Abdullah Haji Dahan, Mohamad Eunos Abdullah, Ustaz Abu Bakar Mohd Said, Ibrahim Haji Yaakob</mark>) yang menggunakan akhbar dan persatuan sosioekonomi serta politik untuk menyedarkan rakyat.'
          },
          {
            title: '6. Pengaruh Luar dan Serantau',
            bullets: [
              'Gerakan <mark class="kw">Pan-Islamisme</mark> (empayar Uthmaniyah) menyedarkan umat Islam bersatu menentang ancaman luar, manakala gerakan <mark class="kw">Islah</mark> (Mesir) menggesa pembaharuan progresif.',
              'Kejayaan <mark class="kw">Jepun menewaskan Rusia</mark> membuka mata rakyat tempatan memperjuangkan nasib mereka.',
              'Kejayaan <mark class="kw">Revolusi China</mark> pimpinan Dr. Sun Yat Sen menewaskan kerajaan Manchuria dan menubuhkan Republik China membangkitkan kesedaran nasionalisme.',
              'Perjuangan tanpa kekerasan <mark class="kw">Mahatma Gandhi</mark> di India menentang British menyemarakkan semangat nasionalisme.',
              'Perjuangan <mark class="kw">Jose Rizal</mark> (Filipina) dan <mark class="kw">Soekarno</mark> (Indonesia) membangkitkan usaha menentang penjajah di negara kita.'
            ]
          }
        ]
      }
    ],
    quiz: [
      {
        q: 'Akhbar manakah yang mengkritik dasar pemerintahan Brooke yang mengabaikan hak bumiputera di Sarawak?',
        options: ['Jawi Peranakan', 'Fajar Sarawak', 'Neracha', 'Sekola Melayu'],
        answer: 1,
        exp: 'Fajar Sarawak berperanan mengkritik dasar Brooke yang mengabaikan hak bumiputera Sarawak.'
      },
      {
        q: 'Apakah karya terkenal Pak Sako yang mendedahkan keperitan hidup rakyat dijajah?',
        options: ['Melor Kuala Lumpur', 'Putera Gunung Tahan dan Anak Mat Lela Gila', 'Hilang Gelap Terbitlah Terang', 'Cerita Awang Putat'],
        answer: 1,
        exp: 'Pak Sako (Ishak Haji Muhammad) menghasilkan novel Putera Gunung Tahan dan Anak Mat Lela Gila.'
      },
      {
        q: 'Peristiwa luar manakah yang membuka mata rakyat tempatan bahawa kuasa Barat boleh ditewaskan?',
        options: ['Revolusi Keagungan England', 'Kejayaan Jepun menewaskan Rusia', 'Perjanjian Belanda di Indonesia', 'Penubuhan Liga Filipina'],
        answer: 1,
        exp: 'Kejayaan Jepun menewaskan Rusia membuka mata rakyat tempatan untuk memperjuangkan nasib mereka.'
      }
    ]
  },

  {
    id: 7,
    code: '2.7',
    scrollNum: '卷七',
    location: 'The Blood Moon Valley',
    locationCn: '血月幽谷',
    sceneType: 'bloodmoon',
    title: '2.7 Perkembangan Nasionalisme',
    shortDesc: 'Perjuangan golongan intelektual (agama, Inggeris, Melayu), penulisan akhbar & karya kreatif, serta perjuangan melalui persatuan.',
    quote: '“The Seventh Scroll is in my hands. Beyond this valley awaits the man who turned my home to ash.” — Shen Moyan',
    introDialogue: [
      { speaker: 'Narrator', side: 'none', text: 'A crimson moon hangs heavy above the jagged cliffs of Blood Moon Valley. The air trembles with cold Qi.' },
      { speaker: 'Shen Moyan', side: 'left', char: 'hero-normal', text: 'Here lies the final chronicle—the full flowering of intellectuals, writers, and associations across our land.' },
      { speaker: 'Lin Qingxuan', side: 'right', char: 'heroine-normal', text: 'Moyan… once you unseal this Seventh Scroll, the path to Crimson Peak will open. Promise me you will not throw your life away.' }
    ],
    outroDialogue: [],
    sections: [
      {
        heading: '1. Perjuangan Golongan Intelektual',
        type: 'accordions',
        cards: [
          {
            title: 'Intelektual Berpendidikan Agama',
            bullets: [
              '<mark class="kw">Kaum Muda</mark> menyalurkan idea melalui gerakan Islah menjadikan agama Islam asas kemajuan dunia dan akhirat.',
              'Penubuhan madrasah (seperti <mark class="kw">Madrasah al-Attas</mark> di Johor, <mark class="kw">Madrasah al-Khairiah al-Islamiyah</mark> di Kedah, <mark class="kw">Maahad al-Ehya Assharif</mark> di Perak) menyebarkan fahaman Islah.',
              'Golongan wanita diberi peluang belajar di madrasah dan pelajarnya membawa kemajuan sikap serta pentafsiran terhadap Islam.',
              'Idea disalurkan dalam akhbar seperti <mark class="kw">Al-Imam, Al-Ikhwan, Neracha, dan Tunas Melayu</mark>.'
            ]
          },
          {
            title: 'Intelektual Berpendidikan Inggeris',
            bullets: [
              '<mark class="kw">Maktab Melayu Kuala Kangsar (MCKK)</mark> ditubuhkan tahun <mark class="kw">1905</mark>, melatih anak bangsawan untuk diserapkan dalam pentadbiran kerajaan British.',
              'Lepasan MCKK (seperti <mark class="kw">Raja Chulan Raja Abdullah, Mahmud Mat, Mohammad Eunos Abdullah, Raja Uda Raja Muhammad</mark>) menjadi pegawai kerajaan menuntut British memperbaiki taraf hidup orang Melayu dan menambah peluang pekerjaan dalam jabatan kerajaan.',
              'Idea dan tuntutan dibuat secara berbaik-baik dengan British melalui akhbar seperti <mark class="kw">Warta Malaya, Lembah Malaya, dan Utusan Melayu</mark>.'
            ]
          },
          {
            title: 'Intelektual Berpendidikan Melayu',
            bullets: [
              '<mark class="kw">Maktab Perguruan Sultan Idris (SITC)</mark> ditubuhkan tahun <mark class="kw">1922</mark>.',
              'Guru SITC (seperti <mark class="kw">O.T. Dussek, Abdul Hadi Hassan, Abdul Hadi Abdul Manan, Harun Aminurrashid</mark>) meniupkan kesedaran nasionalisme hingga melahirkan penulis dan nasionalis.',
              '<mark class="kw">Pejabat Karang Mengarang</mark> dengan Ketua Penterjemah <mark class="kw">Za\'ba</mark> menghasilkan buku berkualiti dan melahirkan nasionalis seperti <mark class="kw">Buyong Adil</mark> dan <mark class="kw">Abdul Hadi Hassan</mark>.',
              'Bahan bacaan dari Timur Tengah dan Indonesia, kurikulum mengutamakan Sejarah serta pendedahan keagungan empayar Melayu di Alam Melayu membangkitkan kesedaran pelajar SITC, di samping mata pelajaran <mark class="kw">Anyaman, Kesihatan, dan Sukan</mark>.',
              'Tahun <mark class="kw">1929</mark>, lahir <mark class="kw">Pertubuhan Ikatan Pemuda Pelajar</mark> dan <mark class="kw">Ikatan Semenanjung Borneo</mark> yang akhirnya membentuk persatuan radikal <mark class="kw">Kesatuan Melayu Muda</mark>.'
            ]
          }
        ]
      },
      {
        heading: '2. Perjuangan Melalui Penulisan',
        type: 'accordions',
        cards: [
          {
            title: 'Akhbar dan Majalah',
            bullets: [
              'Memaparkan isu hak dan masa depan bangsa, polemik <mark class="kw">Kaum Muda dengan Kaum Tua</mark>, serta isu pentadbiran, ekonomi, dan sosial; <mark class="kw">Syarikat Jelutong Press</mark> giat menerbitkan akhbar; <mark class="kw">Mohammad Eunos Abdullah</mark> menerajui Utusan Melayu dan Lembaga Melayu; akhbar lain termasuk <mark class="kw">Majalah Guru, Warta Malaya, Warta Jenaka, Fajar Sarawak, dan Majlis</mark>.',
              'Akhbar berbahasa Inggeris seperti <mark class="kw">The Malay Mail</mark> dan <mark class="kw">The Malaya Tribune</mark>.',
              'Pengarang seperti <mark class="kw">Muhammad Yusof Ahmad (Tok Kenali), Muhammad Yusof Abdul Hamid, Dato\' Onn Jaafar, dan Abdul Rahim Kajai</mark>.',
              'Di Sarawak, <mark class="kw">Fajar Sarawak</mark> ditulis oleh <mark class="kw">Muhammad Rakawi Yusuf, Muhammad Awi Anang, Muhd Daud Abdul Ghani, dan Haji Abdul Rahman Kassim</mark>.',
              'Di Sabah, isu pendidikan, tanah bumiputera, dan kewangan petani disuarakan oleh <mark class="kw">Ketua-ketua Anak Negeri</mark> dalam mesyuarat dan persatuan sosiobudaya.'
            ]
          },
          {
            title: 'Akhbar Masyarakat Cina dan India',
            bullets: [
              'Akhbar Cina seperti <mark class="kw">Lat Pau</mark> dan <mark class="kw">Modern Daily News</mark> cenderung menulis tentang negara China (mengekalkan identiti, memperjuangkan nasib wanita, menyemai cinta negara China); abad ke-20 <mark class="kw">Nanyang Tsung Hui Pao</mark> dan <mark class="kw">Chong Shin Yit Pao</mark> memuatkan soal monarki dan pergolakan politik di China; menjelang 1929 lebih bersifat antiimperialisme; tahun 1930-an <mark class="kw">Nanyang Siang Pao</mark> di Pulau Pinang memperjuangkan kesatuan sekerja dan keadilan sosioekonomi kelas bawahan.',
              'Akhbar India seperti <mark class="kw">Tamil Nesan</mark> dan <mark class="kw">Tamil Murasu</mark> memperjuangkan kepentingan politik dan sosial masyarakat India; <mark class="kw">The Indian</mark> dan <mark class="kw">Indian Pioneer</mark> memuatkan pemikiran serta kepentingan perpaduan kelas menengah India di Tanah Melayu; Tamil Nesan melaporkan perkembangan di India dan kepentingan sosiopolitik masyarakat India.'
            ]
          },
          {
            title: 'Karya Kreatif (Novel, Puisi & Cerpen)',
            bullets: [
              'Bertemakan semangat cinta akan negara dan perjuangan membela nasib bangsa.',
              '<strong>Novel:</strong> <mark class="kw">Mari Kita Berjuang</mark> (Abdullah Sidek — mengajak memerdekakan diri dari aspek ekonomi).',
              '<strong>Puisi:</strong> <mark class="kw">Angan-angan dengan Gurindam</mark> (Omar Mustaffa), <mark class="kw">Sedarlah</mark> (Mahmud Ahmadi), <mark class="kw">Semenanjung</mark> (Harun Aminurrashid), dan <mark class="kw">Serunai Pujangga</mark> (Abdul Samad Ahmad).',
              '<strong>Cerpen:</strong> <mark class="kw">Rumah Besar Tiang Sebatang</mark> (Ishak Haji Muhammad), <mark class="kw">Cerita Awang Putat</mark> (Abdul Rahim Kajai), dan <mark class="kw">Di Sini Kita Bukannya Orang Dagang</mark> (Shamsuddin Salleh).'
            ]
          }
        ]
      },
      {
        heading: '3. Perjuangan Melalui Persatuan',
        type: 'accordions',
        cards: [
          {
            title: 'Kesatuan Melayu Singapura (KMS)',
            content: 'Ditubuhkan tahun <mark class="kw">1926</mark>; menggalakkan ahli bergerak aktif dalam pentadbiran, memperjuangkan kepentingan orang Melayu dalam politik dan pendidikan serta mementingkan pelajaran teknik dan pengajian tinggi; kejayaannya mendorong persatuan negeri lain (<mark class="kw">Persatuan Melayu Pahang, Persatuan Melayu Selangor, Persatuan Melayu Negeri Sembilan</mark>); bekerjasama dengan British meminta lebih banyak peluang dalam pentadbiran kerajaan.'
          },
          {
            title: 'Persaudaraan Sahabat Pena (PASPAM)',
            content: 'Bermula di Pulau Pinang tahun <mark class="kw">1934</mark> menggalakkan ahli bersatu dan bertukar pendapat; tahun 1934–1939 mengadakan perhimpunan tahunan di seluruh Tanah Melayu dan menghimpunkan wakil persatuan Melayu dari <mark class="kw">Brunei, Labuan, dan Sarawak</mark>; <mark class="kw">Muhammad Rakawi Yusuf</mark> mengasaskan PASPAM cawangan Kuching serta menjalin hubungan baik dengan KMS, manakala <mark class="kw">Johari Anang</mark> mengasaskan <mark class="kw">Persatuan Melayu Sarawak (PMS)</mark> pada 1939; tahun 1939, cawangan PASPAM ditubuhkan di <mark class="kw">Jesselton (Kota Kinabalu), Tawau, dan Labuan</mark> (ahli terdiri daripada guru sekolah Melayu, pegawai rendah kerajaan, peniaga seperti <mark class="kw">Mohammad Yaakob, Mohammad Shamsudin Osman, dan Zakaria Gunn</mark>).'
          },
          {
            title: 'Kesatuan Melayu Muda (KMM)',
            content: 'Ditubuhkan hasil idea <mark class="kw">Ibrahim Haji Yaakob</mark> pada <mark class="kw">Mei 1937</mark> dan didaftarkan tahun <mark class="kw">1938</mark>; berjuang melalui akhbar <mark class="kw">Majlis</mark> dan ingin mewujudkan gagasan <mark class="kw">Melayu Raya</mark> (gabungan Tanah Melayu dengan Indonesia); dianggap radikal kerana menyuarakan penentangan dan membangkitkan anti-British melalui penulisan dalam akhbar dan majalah.'
          },
          {
            title: 'Persatuan Masyarakat Cina dan India',
            bullets: [
              'Sebelum Perang Dunia Kedua, <mark class="kw">Dr. Sun Yat Sen</mark> melawat Negeri-negeri Melayu Bersekutu mendapatkan sokongan pemimpin Cina menentang kerajaan Manchuria di China.',
              'Masyarakat Cina di Negeri-negeri Selat / Cina Peranakan dan lulusan Inggeris seperti <mark class="kw">Tan Jiak Kim</mark> menubuhkan <mark class="kw">Persatuan Orang Cina Peranakan British (SCBA)</mark> di Negeri-negeri Selat (menggalakkan pelajaran tinggi dan teknikal), dan tahun <mark class="kw">1915 Tan Cheng Lock</mark> menubuhkan cawangan SCBA di Melaka menuntut peluang berkhidmat dalam perkhidmatan kerajaan.',
              'Masyarakat India menubuhkan <mark class="kw">Persatuan India Taiping</mark> dan <mark class="kw">Persatuan India Pulau Pinang</mark>; tahun <mark class="kw">1927 Persidangan India Se-Malaya</mark> diadakan di Kuala Lumpur; <mark class="kw">G.V. Thaver</mark> menubuhkan <mark class="kw">Malayan Indian Association (MIA)</mark> bagi masyarakat India kelahiran Tanah Melayu; <mark class="kw">Oktober 1936, Dr. A.M. Soosay</mark> menubuhkan <mark class="kw">Central India Association of Malaya (CIAM)</mark> (menggabungkan 12 persatuan India dan 4 dewan perniagaan), disemarakkan dengan lawatan <mark class="kw">Pandit Jawaharlal Nehru</mark> ke Tanah Melayu tahun 1937.',
              'Masyarakat Sikh (anggota pasukan keselamatan) menjadikan berek polis, kuarters kerajaan, dan gurdwara sebagai tempat aktiviti sosial dan keagamaan; tahun <mark class="kw">1902, Khalsa Diwan Malaya</mark> ditubuhkan di Taiping, Perak menjaga kepentingan masyarakat Sikh; masyarakat India-Muslim terlibat dalam perniagaan dan pentadbiran seperti <mark class="kw">Sir Hussein Hasanal Abdoolcader</mark> (ahli Majlis Perundangan Negeri-negeri Selat / SSLC).'
            ]
          }
        ]
      }
    ],
    quiz: [
      {
        q: 'Apakah gagasan perjuangan Kesatuan Melayu Muda (KMM) pimpinan Ibrahim Haji Yaakob?',
        options: ['Pembentukan SCBA', 'Mewujudkan gagasan Melayu Raya (gabungan Tanah Melayu dengan Indonesia)', 'Bekerjasama rapat dengan pentadbiran British', 'Menubuhkan Majlis Perundangan Negeri-negeri Selat'],
        answer: 1,
        exp: 'KMM berjuang melalui akhbar Majlis dan ingin mewujudkan gagasan Melayu Raya.'
      },
      {
        q: 'Siapakah Ketua Penterjemah di Pejabat Karang Mengarang SITC yang menghasilkan buku berkualiti?',
        options: ['O.T. Dussek', "Za'ba", 'Tan Cheng Lock', 'Dr. A.M. Soosay'],
        answer: 1,
        exp: "Za'ba merupakan Ketua Penterjemah di Pejabat Karang Mengarang SITC."
      },
      {
        q: 'Apakah persatuan yang ditubuhkan oleh Dr. A.M. Soosay pada Oktober 1936 dengan menggabungkan 12 persatuan India dan 4 dewan perniagaan?',
        options: ['Malayan Indian Association (MIA)', 'Khalsa Diwan Malaya', 'Central India Association of Malaya (CIAM)', 'Persatuan India Taiping'],
        answer: 2,
        exp: 'Dr. A.M. Soosay menubuhkan Central India Association of Malaya (CIAM) pada Oktober 1936.'
      }
    ]
  }
];

/* =========================================================================
   6. STORY SCRIPTS & FINAL BOSS QUESTIONS
   ========================================================================= */
const PROLOGUE_STEPS = [
  {
    scene: 'village',
    speaker: 'Narrator',
    portrait: '',
    text: 'Ten years ago, nestled among jade mountains and whispering bamboo groves, stood Qinghe Village—a sanctuary of scholars and quiet swordsmen.'
  },
  {
    scene: 'burning',
    speaker: 'Narrator',
    portrait: 'villain-normal',
    text: 'Then came the crimson night. Beneath a shadowed banner, a figure in obsidian and scarlet descended upon the valley. Fire swallowed every lantern and rooftop.'
  },
  {
    scene: 'burning',
    speaker: 'Lord Xue Ming (Shadowed Voice)',
    portrait: 'villain-normal',
    text: '“Burn the archives. Scatter the Seven Scrolls to the edges of the Jianghu. Leave no heir to remember what was written!”'
  },
  {
    scene: 'burning',
    speaker: 'Young Shen Moyan',
    portrait: 'hero-normal',
    text: '“Master! No—!” Through blinding smoke, the elder pushed a cold steel blade into my hands and barred the door behind me. That night, I lost everything.'
  },
  {
    scene: 'bamboo',
    yearCard: true,
    speaker: 'Narrator',
    portrait: 'hero-normal',
    text: 'Years later… Shen Moyan emerges from solitude—sharp-eyed, silent as winter ink, carrying the blade of a vanished village.'
  },
  {
    scene: 'bamboo',
    speaker: 'Shen Moyan',
    portrait: 'hero-battle',
    drawSword: true,
    text: '“Seven Scrolls guard the path to Crimson Peak. I will reclaim every truth he tried to bury—and face the man who burned my home.”'
  }
];

const CHAPTER7_EMOTIONAL_SCRIPT = [
  {
    speaker: 'Narrator',
    heroActive: false,
    compActive: true,
    text: 'As the Seventh Scroll seals with a golden pulse, the crimson gate beyond Blood Moon Valley groans open. Cold mist swirls around Lin Qingxuan’s shoulders as tears slip down her pale cheeks.'
  },
  {
    speaker: 'Lin Qingxuan',
    heroActive: false,
    compActive: true,
    text: '“After everything we’ve endured… must you really walk this path alone?”'
  },
  {
    speaker: 'Shen Moyan',
    heroActive: true,
    compActive: false,
    text: '“Qingxuan… Xue Ming’s blade does not spare the innocent. If I let you climb Crimson Peak beside me, I could not bear losing the last light left from Qinghe.”'
  },
  {
    speaker: 'Lin Qingxuan',
    heroActive: false,
    compActive: true,
    text: '“Then swear to me, Shen Moyan—use every ounce of wisdom from the Seven Scrolls, defeat him, and return alive. I will be waiting beneath the bamboo hill.”'
  }
];

const BOSS_INTRO_SCRIPT = [
  {
    speaker: 'Lord Xue Ming',
    active: 'villain',
    text: '“At last, the lone stray of Qinghe Village climbs Crimson Peak. Ten years of wandering, and you still cling to dead scrolls?”'
  },
  {
    speaker: 'Shen Moyan',
    active: 'hero',
    text: '“You burned our village to silence the awakening of a people. Every name, every sacrifice in these seven scrolls still breathes.”'
  },
  {
    speaker: 'Narrator',
    active: 'none',
    flashback: true,
    text: 'A searing flash of memory erupts—flames devouring bamboo roofs, his master’s final stand, and Xue Ming’s cold silhouette amidst falling embers.'
  },
  {
    speaker: 'Lord Xue Ming',
    active: 'villain',
    text: '“History belongs only to the ruthless! Draw your sword, boy—let us see if knowledge can withstand my Blood Demon Blade!”'
  },
  {
    speaker: 'Shen Moyan',
    active: 'hero',
    drawSword: true,
    text: '“For Qinghe Village. For those who never bowed to tyranny. Come!”'
  }
];

const BOSS_QUESTIONS = [
  {
    tag: 'Scroll I · 2.1 Maksud Nasionalisme',
    q: 'Siapakah tokoh yang mentakrifkan nasionalisme sebagai usaha menzahirkan bangsa yang tegap, kuat, dan berdiri di atas kaki sendiri?',
    options: ["Dato' Onn Jaafar", 'Hans Kohn', 'Profesor William R. Roff', 'Dr. R. Suntharalingam'],
    answer: 0
  },
  {
    tag: 'Scroll I · 2.1 Maksud Nasionalisme',
    q: 'Menurut Dr. R. Suntharalingam, nasionalisme merupakan fenomena sejagat yang…',
    options: ['Mengembalikan sistem beraja mutlak', 'Mengiktiraf hak setiap bangsa menubuhkan negara sendiri dan memindahkan kedaulatan kepada rakyat', 'Menghapuskan bahasa dan adat resam', 'Menyerahkan ekonomi kepada kuasa asing'],
    answer: 1
  },
  {
    tag: 'Scroll II · 2.2 Nasionalisme di Barat',
    q: 'Apakah dokumen penting yang digubal selepas Revolusi Keagungan England (1688) bagi memberi keutamaan kepada parlimen menggubal undang-undang dan mengutip cukai?',
    options: ['The Social Contract', 'Bill of Rights', 'Perisytiharan Kemerdekaan', 'Perlembagaan 1935'],
    answer: 1
  },
  {
    tag: 'Scroll II · 2.2 Nasionalisme di Barat',
    q: 'Siapakah penulis Perisytiharan Kemerdekaan Amerika pada Julai 1776?',
    options: ['George Washington', 'Voltaire', 'Thomas Jefferson', 'William of Orange'],
    answer: 2
  },
  {
    tag: 'Scroll II · 2.2 Nasionalisme di Barat',
    q: 'Dalam Revolusi Perancis (1789), golongan revolusioner menggempur penjara mana bagi membebaskan tahanan politik?',
    options: ['Penjara Bastile', 'Penjara London', 'Penjara Saigon', 'Penjara Manchuria'],
    answer: 0
  },
  {
    tag: 'Scroll III · 2.3 Nasionalisme di Asia',
    q: 'Siapakah yang dilantik sebagai Gabenor Jeneral pertama Pakistan apabila Pakistan merdeka pada 14 Ogos 1947?',
    options: ['Jawaharlal Nehru', 'Mahatma Gandhi', 'Muhammad Ali Jinnah', 'Bipin Chandra Pal'],
    answer: 2
  },
  {
    tag: 'Scroll III · 2.3 Nasionalisme di Asia',
    q: 'Apakah semangat yang dijadikan asas nasionalisme semasa Pemulihan Meiji di Jepun?',
    options: ['Satyagraha', 'Bushido', 'San Min Chu-i', 'Mandarin'],
    answer: 1
  },
  {
    tag: 'Scroll IV · 2.4 Nasionalisme di Asia Tenggara',
    q: 'Siapakah yang menubuhkan Katipunan dan menyebarkan idea revolusi melalui akhbar Kalayan di Filipina?',
    options: ['Jose Rizal', 'Andres Bonifacio', 'Sergio Osmena', 'Dr. Ba Maw'],
    answer: 1
  },
  {
    tag: 'Scroll IV · 2.4 Nasionalisme di Asia Tenggara',
    q: 'Apakah tajuk buku himpunan surat Raden Adjeng Kartini yang diterbitkan pada tahun 1911?',
    options: ['Mari Kita Berjuang', 'Hilang Gelap Terbitlah Terang', 'Putera Gunung Tahan', 'Melor Kuala Lumpur'],
    answer: 1
  },
  {
    tag: 'Scroll IV · 2.4 Nasionalisme di Asia Tenggara',
    q: 'Raja Thailand manakah yang membawa masuk 80 penasihat Barat bagi memulakan birokrasi Barat dan memelihara kedaulatan negara?',
    options: ['Raja Vajiravudh', 'Raja Mongkut', 'Field Marshal Phibulsongkram', 'Nai Pridi Phanomyong'],
    answer: 1
  },
  {
    tag: 'Scroll V · 2.5 Kesedaran di Negara Kita',
    q: 'Sultan manakah yang menentang Syarikat Hindia Timur Inggeris (SHTI) bagi mendapatkan semula Pulau Pinang?',
    options: ['Sultan Mahmud Shah', 'Sultan Abdullah Mukkaram Shah', 'Raja Chulan', 'Khalifah Abdul Hamid II'],
    answer: 1
  },
  {
    tag: 'Scroll VI · 2.6 Faktor Kemunculan',
    q: 'Siapakah penulis novel Melor Kuala Lumpur?',
    options: ['Abdul Rahim Kajai', 'Harun Aminurrashid', 'Abdullah Sidek', 'Shamsuddin Salleh'],
    answer: 1
  },
  {
    tag: 'Scroll VII · 2.7 Perkembangan Nasionalisme',
    q: 'Pada tahun bilakah Maktab Perguruan Sultan Idris (SITC) ditubuhkan?',
    options: ['1905', '1922', '1926', '1934'],
    answer: 1
  },
  {
    tag: 'Scroll VII · 2.7 Perkembangan Nasionalisme',
    q: 'Apakah persatuan masyarakat Sikh yang ditubuhkan pada tahun 1902 di Taiping, Perak?',
    options: ['Khalsa Diwan Malaya', 'SCBA', 'PASPAM', 'CIAM'],
    answer: 0
  }
];

/* =========================================================================
   7. PERSISTENT STATE (LOCALSTORAGE)
   ========================================================================= */
const defaultState = () => ({
  prologueSeen: false,
  completedChapters: [],
  ch7EmotionalSeen: false,
  bossDefeated: false
});

let gameState = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultState();
    const p = JSON.parse(raw);
    return {
      prologueSeen: Boolean(p.prologueSeen),
      completedChapters: Array.isArray(p.completedChapters) ? p.completedChapters : [],
      ch7EmotionalSeen: Boolean(p.ch7EmotionalSeen),
      bossDefeated: Boolean(p.bossDefeated)
    };
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(gameState));
}

function resetState() {
  gameState = defaultState();
  saveState();
}

function isChapterUnlocked(id) {
  if (id === 1) return true;
  return gameState.completedChapters.includes(id - 1) || gameState.completedChapters.includes(id);
}

function allChaptersCompleted() {
  return CHAPTERS_DATA.every(ch => gameState.completedChapters.includes(ch.id));
}

/* =========================================================================
   8. SCREEN SWITCHING & ATMOSPHERIC PARTICLE ENGINE
   ========================================================================= */
let activeParticleTheme = 'leaves';

function switchScreen(screenId, hudTitle = '', mood = null) {
  Typewriter.stop();
  const curtain = document.getElementById('transition-curtain');
  curtain.classList.add('active');
  setTimeout(() => {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
    const hud = document.getElementById('hud-bar');
    hud.classList.toggle('hidden', screenId === 'screen-title');
    if (hudTitle) document.getElementById('hud-location').textContent = hudTitle;
    if (mood) audio.setMood(mood);
    window.scrollTo({ top: 0, behavior: 'instant' });
    curtain.classList.remove('active');
  }, 300);
}

function initParticles() {
  const canvas = document.getElementById('particle-canvas');
  const ctx = canvas.getContext('2d');
  const particles = [];

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  for (let i = 0; i < 46; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: 2.5 + Math.random() * 5,
      vx: -0.5 + Math.random(),
      vy: 0.45 + Math.random() * 1.15,
      rot: Math.random() * Math.PI * 2,
      vrot: -0.025 + Math.random() * 0.05,
      alpha: 0.25 + Math.random() * 0.55
    });
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.x += p.vx;
      p.y += activeParticleTheme === 'embers' ? -p.vy * 1.45 : p.vy;
      p.rot += p.vrot;

      if (p.y > canvas.height + 14) { p.y = -10; p.x = Math.random() * canvas.width; }
      if (p.y < -14) { p.y = canvas.height + 10; p.x = Math.random() * canvas.width; }
      if (p.x > canvas.width + 14) p.x = -10;
      if (p.x < -14) p.x = canvas.width + 10;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;

      if (activeParticleTheme === 'snow') {
        ctx.fillStyle = '#edf6fc';
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeParticleTheme === 'embers') {
        ctx.fillStyle = '#ff6e42';
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.52, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeParticleTheme === 'petals') {
        ctx.fillStyle = '#f5bfd2';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.size > 5 ? '#4c8c68' : '#dfc075';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.45, p.size * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    requestAnimationFrame(tick);
  }
  tick();
}

/* =========================================================================
   9. PROLOGUE CONTROLLER
   ========================================================================= */
let prologueIdx = 0;

function startPrologue() {
  prologueIdx = 0;
  activeParticleTheme = 'leaves';
  switchScreen('screen-prologue', 'Prologue: Fall of Qinghe Village', 'emotional');
  setTimeout(renderPrologueStep, 320);
}

function renderPrologueStep() {
  const step = PROLOGUE_STEPS[prologueIdx];
  const backdrop = document.getElementById('prologue-backdrop');
  const portrait = document.getElementById('prologue-portrait');
  const yearCard = document.getElementById('prologue-year-card');
  const fireFx = document.getElementById('fire-flicker');

  backdrop.innerHTML = renderSceneHTML(step.scene, true);
  activeParticleTheme = step.scene === 'burning' ? 'embers' : 'leaves';
  fireFx.classList.toggle('hidden', step.scene !== 'burning');

  portrait.innerHTML = step.portrait ? renderCharHTML(step.portrait) : '';
  if (step.drawSword) audio.sfxSwordDraw();

  if (step.yearCard) {
    yearCard.classList.remove('hidden');
    setTimeout(() => yearCard.classList.add('hidden'), 1750);
  } else {
    yearCard.classList.add('hidden');
  }

  document.getElementById('prologue-speaker').textContent = step.speaker;
  document.getElementById('prologue-step-indicator').textContent = `${prologueIdx + 1} / ${PROLOGUE_STEPS.length}`;
  Typewriter.start(document.getElementById('prologue-text'), step.text, 22);
}

function advancePrologue() {
  if (Typewriter.isTyping) {
    Typewriter.finish();
    return;
  }
  audio.sfxClick();
  if (prologueIdx < PROLOGUE_STEPS.length - 1) {
    prologueIdx++;
    renderPrologueStep();
  } else {
    finishPrologue();
  }
}

function finishPrologue() {
  Typewriter.stop();
  document.getElementById('fire-flicker').classList.add('hidden');
  gameState.prologueSeen = true;
  saveState();
  openWorldMap();
}

/* =========================================================================
   10. JIANGHU WORLD MAP CONTROLLER
   ========================================================================= */
function openWorldMap() {
  activeParticleTheme = 'leaves';
  renderWorldMap();
  switchScreen('screen-map', 'Jianghu World Map', 'explore');
}

function renderWorldMap() {
  const completedCount = gameState.completedChapters.length;
  document.getElementById('map-progress-text').textContent = `${completedCount} / 7`;
  document.getElementById('map-progress-fill').style.width = `${(completedCount / 7) * 100}%`;

  const grid = document.getElementById('chapters-grid');
  grid.innerHTML = '';

  CHAPTERS_DATA.forEach(ch => {
    const unlocked = isChapterUnlocked(ch.id);
    const done = gameState.completedChapters.includes(ch.id);
    const card = document.createElement('div');
    card.className = `chapter-card ${done ? 'completed' : ''} ${!unlocked ? 'locked' : ''}`;

    const badgeText = done ? '✓ Scroll Mastered' : (unlocked ? '◆ Unlocked' : '🔒 Sealed');
    const btnLabel = done ? 'Revisit Scroll' : (unlocked ? 'Enter Realm' : 'Locked');

    card.innerHTML = `
      <div class="chapter-card-art">
        ${renderSceneHTML(ch.sceneType, false)}
        <span class="chapter-card-badge">${badgeText}</span>
      </div>
      <div class="chapter-card-body">
        <span class="chapter-card-cn">Chapter ${ch.id} · ${ch.locationCn}</span>
        <h3>${ch.location}</h3>
        <p class="chapter-card-topic">${ch.title}</p>
        <p class="chapter-card-desc">${ch.shortDesc}</p>
        <button class="btn-wuxia small ${done ? 'secondary' : 'primary'}" ${!unlocked ? 'disabled' : ''}>
          <span>${btnLabel}</span>
        </button>
      </div>
    `;

    const btn = card.querySelector('button');
    if (unlocked) {
      btn.addEventListener('click', () => {
        audio.sfxClick();
        openChapter(ch.id);
      });
    }
    grid.appendChild(card);
  });

  const bossUnlocked = allChaptersCompleted();
  const bossCard = document.getElementById('boss-gate-card');
  const bossBtn = document.getElementById('btn-enter-boss');
  const bossBadge = document.getElementById('boss-gate-badge');
  const bossDesc = document.getElementById('boss-gate-desc');

  bossCard.classList.toggle('locked', !bossUnlocked);
  bossCard.classList.toggle('unlocked', bossUnlocked);
  bossBtn.disabled = !bossUnlocked;

  if (bossUnlocked) {
    bossBadge.textContent = gameState.bossDefeated ? '✦ VICTORY ACHIEVED (REPLAYABLE)' : '⚔ BLOOD SEAL BROKEN';
    bossDesc.textContent = gameState.bossDefeated
      ? 'You have avenged Qinghe Village. Re-enter Crimson Peak anytime to replay the final duel.'
      : 'All seven scrolls are mastered. Climb Crimson Peak and confront Lord Xue Ming!';
    bossBtn.querySelector('span').textContent = gameState.bossDefeated ? 'Replay Final Battle' : 'Confront the Villain';
  } else {
    bossBadge.textContent = '🔒 SEALED REALM';
    bossDesc.textContent = `Complete all 7 scrolls to break the Blood Seal (${completedCount}/7 mastered).`;
    bossBtn.querySelector('span').textContent = 'Confront the Villain';
  }
}

/* =========================================================================
   11. CHAPTER SCENE, SCROLL READER & COMPREHENSION TRIAL
   ========================================================================= */
let activeChapter = null;
let vnMode = 'intro';
let vnIdx = 0;

function openChapter(chapterId) {
  activeChapter = CHAPTERS_DATA.find(c => c.id === chapterId);
  if (!activeChapter) return;

  activeParticleTheme =
    activeChapter.sceneType === 'snow' ? 'snow' :
    activeChapter.sceneType === 'bloodmoon' ? 'embers' :
    activeChapter.sceneType === 'pavilion' ? 'petals' : 'leaves';

  document.getElementById('chapter-scene-art').innerHTML = renderSceneHTML(activeChapter.sceneType, true);
  document.getElementById('chapter-loc-cn').textContent = `${activeChapter.scrollNum} · ${activeChapter.locationCn}`;
  document.getElementById('chapter-loc-title').textContent = `Chapter ${activeChapter.id}: ${activeChapter.location}`;
  document.getElementById('chapter-subtopic-badge').textContent = activeChapter.title;

  document.getElementById('scroll-seal-num').textContent = activeChapter.scrollNum;
  document.getElementById('scroll-title').textContent = activeChapter.title;
  document.getElementById('scroll-quote').textContent = activeChapter.quote;

  renderScrollNotes(activeChapter);
  renderChapterTrial(activeChapter);
  updateChapterCompletionUI();

  vnMode = 'intro';
  vnIdx = 0;
  setChapterTab('story');

  const mood = activeChapter.id === 7 ? 'emotional' : 'explore';
  switchScreen('screen-chapter', `Ch.${activeChapter.id}: ${activeChapter.location}`, mood);
  setTimeout(() => renderVNDialogue(true), 320);
}

function setChapterTab(tabName) {
  if (tabName !== 'story') Typewriter.stop();
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.chapter-panel').forEach(p => p.classList.remove('active'));
  document.getElementById(`tab-${tabName}`).classList.add('active');
  document.getElementById(`panel-${tabName}`).classList.add('active');
}

function renderVNDialogue(firstEntry = false) {
  const script = vnMode === 'intro' ? activeChapter.introDialogue : activeChapter.outroDialogue;
  if (!script || script.length === 0) {
    setChapterTab('scroll');
    return;
  }
  const line = script[vnIdx];
  const leftEl = document.getElementById('vn-left-char');
  const rightEl = document.getElementById('vn-right-char');
  const hasCompanion = script.some(l => l.side === 'right');

  leftEl.innerHTML = renderCharHTML('hero-normal');
  rightEl.innerHTML = hasCompanion ? renderCharHTML('heroine-normal') : '';

  leftEl.classList.remove('enter-left');
  rightEl.classList.remove('enter-right');
  if (firstEntry) {
    leftEl.classList.add('enter-left');
    if (hasCompanion) rightEl.classList.add('enter-right');
  }

  leftEl.classList.toggle('speaking', line.side === 'left');
  rightEl.classList.toggle('speaking', line.side === 'right');

  document.getElementById('vn-speaker').textContent = line.speaker;
  document.getElementById('vn-counter').textContent = `${vnIdx + 1} / ${script.length}`;
  document.getElementById('btn-vn-skip').style.display = vnMode === 'intro' ? 'inline-block' : 'none';
  Typewriter.start(document.getElementById('vn-text'), line.text, 22);
}

function advanceVNDialogue() {
  if (Typewriter.isTyping) {
    Typewriter.finish();
    return;
  }
  audio.sfxClick();
  const script = vnMode === 'intro' ? activeChapter.introDialogue : activeChapter.outroDialogue;
  if (vnIdx < script.length - 1) {
    vnIdx++;
    renderVNDialogue(false);
  } else if (vnMode === 'intro') {
    setChapterTab('scroll');
  } else {
    openWorldMap();
  }
}

function renderScrollNotes(chapter) {
  const container = document.getElementById('scroll-content');
  container.innerHTML = '';

  chapter.sections.forEach(sec => {
    const secEl = document.createElement('section');
    secEl.className = 'note-section';

    const h = document.createElement('h4');
    h.className = 'note-section-heading';
    h.textContent = sec.heading;
    secEl.appendChild(h);

    if (sec.type === 'intro') {
      const box = document.createElement('div');
      box.className = 'note-intro-card';
      box.innerHTML = sec.text;
      secEl.appendChild(box);
    } else if (sec.type === 'list') {
      const box = document.createElement('div');
      box.className = 'note-intro-card';
      box.innerHTML = `<ul class="scroll-list">${sec.items.map(i => `<li>${i}</li>`).join('')}</ul>`;
      secEl.appendChild(box);
    } else if (sec.type === 'accordions') {
      const grid = document.createElement('div');
      grid.className = 'note-cards-grid';
      sec.cards.forEach((c, idx) => {
        const card = document.createElement('div');
        card.className = `accordion-card ${idx < 2 ? 'open' : ''}`;

        let innerHTML = '';
        if (c.content) innerHTML += `<p>${c.content}</p>`;
        if (c.bullets) {
          innerHTML += `<ul class="scroll-list">${c.bullets.map(b => `<li>${b}</li>`).join('')}</ul>`;
        }
        if (c.subBlocks) {
          c.subBlocks.forEach(sb => {
            innerHTML += `
              <div class="sub-block">
                <strong class="sub-title">${sb.title}</strong>
                <ul class="scroll-list">${sb.items.map(it => `<li>${it}</li>`).join('')}</ul>
              </div>
            `;
          });
        }

        card.innerHTML = `
          <button class="accordion-trigger" type="button">
            <span>${c.title}</span>
            <span class="accordion-icon">▼</span>
          </button>
          <div class="accordion-body">${innerHTML}</div>
        `;
        card.querySelector('.accordion-trigger').addEventListener('click', () => {
          audio.sfxClick();
          card.classList.toggle('open');
        });
        grid.appendChild(card);
      });
      secEl.appendChild(grid);
    }
    container.appendChild(secEl);
  });
}

function renderChapterTrial(chapter) {
  document.getElementById('trial-title').textContent = `Uji Pemahaman — ${chapter.title}`;
  const body = document.getElementById('trial-body');
  const resultBox = document.getElementById('trial-result');
  body.innerHTML = '';
  resultBox.classList.add('hidden');

  let answered = 0;
  let score = 0;

  chapter.quiz.forEach((qItem, qIdx) => {
    const itemEl = document.createElement('div');
    itemEl.className = 'quiz-item';
    itemEl.innerHTML = `
      <p class="quiz-q">${qIdx + 1}. ${qItem.q}</p>
      <div class="quiz-opts"></div>
      <p class="quiz-feedback"></p>
    `;
    const optsWrap = itemEl.querySelector('.quiz-opts');
    const fb = itemEl.querySelector('.quiz-feedback');

    qItem.options.forEach((optText, oIdx) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-opt-btn';
      btn.textContent = `${String.fromCharCode(65 + oIdx)}. ${optText}`;
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const allBtns = optsWrap.querySelectorAll('button');
        allBtns.forEach(b => (b.disabled = true));
        answered++;

        if (oIdx === qItem.answer) {
          score++;
          btn.classList.add('correct');
          audio.sfxClick();
          fb.textContent = `✓ Tepat! ${qItem.exp}`;
        } else {
          btn.classList.add('wrong');
          allBtns[qItem.answer].classList.add('correct');
          audio.sfxSwordClash(false);
          fb.textContent = `✕ Kurang tepat. ${qItem.exp}`;
        }

        if (answered === chapter.quiz.length) {
          resultBox.classList.remove('hidden');
          resultBox.innerHTML = `
            <h4>Skor Ujian Gulungan: ${score} / ${chapter.quiz.length}</h4>
            <p>${score === chapter.quiz.length ? 'Luar biasa! Ilmu gulungan ini telah sebati dengan jiwa pedang anda.' : 'Bagus! Semak semula gulungan jika perlu, atau teruskan menyempurnakan bab ini.'}</p>
          `;
        }
      });
      optsWrap.appendChild(btn);
    });
    body.appendChild(itemEl);
  });
}

function updateChapterCompletionUI() {
  const done = gameState.completedChapters.includes(activeChapter.id);
  const label = document.getElementById('complete-btn-label');
  const note = document.getElementById('chapter-status-note');
  if (done) {
    label.textContent = activeChapter.id === 7 ? 'Replay Final Chapter Scene' : '✓ Scroll Mastered — Proceed';
    note.textContent = 'This scroll is already recorded in your memory. Progress is safely saved.';
  } else {
    label.textContent = activeChapter.id === 7
      ? 'Seal Seventh Scroll & Unseal Crimson Peak'
      : 'Seal Scroll & Complete Chapter';
    note.textContent = '';
  }
}

function completeCurrentChapter() {
  audio.sfxSwordDraw();
  if (!gameState.completedChapters.includes(activeChapter.id)) {
    gameState.completedChapters.push(activeChapter.id);
    saveState();
  }
  updateChapterCompletionUI();

  if (activeChapter.id === 7) {
    startChapter7EmotionalScene();
    return;
  }

  vnMode = 'outro';
  vnIdx = 0;
  setChapterTab('story');
  renderVNDialogue(true);
}

window.addEventListener('scroll', () => {
  const panel = document.getElementById('panel-scroll');
  if (!panel || !panel.classList.contains('active')) return;
  const scrollTop = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 100;
  document.getElementById('scroll-read-pct').textContent = `${pct}%`;
  document.getElementById('scroll-read-fill').style.width = `${pct}%`;
});

/* =========================================================================
   12. SPECIAL CHAPTER 7 EMOTIONAL SCENE (LIN QINGXUAN CRYING)
   ========================================================================= */
let emoIdx = 0;

function startChapter7EmotionalScene() {
  emoIdx = 0;
  activeParticleTheme = 'embers';
  document.getElementById('emotional-backdrop').innerHTML = renderSceneHTML('bloodmoon', true);
  switchScreen('screen-emotional', 'Farewell at Blood Moon Valley', 'emotional');
  setTimeout(renderEmotionalStep, 320);
}

function renderEmotionalStep() {
  const step = CHAPTER7_EMOTIONAL_SCRIPT[emoIdx];
  const heroEl = document.getElementById('emo-hero');
  const compEl = document.getElementById('emo-companion');

  heroEl.innerHTML = renderCharHTML('hero-normal');
  compEl.innerHTML = renderCharHTML('heroine-cry', 'crying-tremble');
  heroEl.classList.toggle('speaking', step.heroActive);
  compEl.classList.toggle('speaking', step.compActive);

  document.getElementById('emo-speaker').textContent = step.speaker;
  document.getElementById('emo-counter').textContent = `${emoIdx + 1} / ${CHAPTER7_EMOTIONAL_SCRIPT.length}`;
  Typewriter.start(document.getElementById('emo-text'), step.text, 26);
}

function advanceEmotionalScene() {
  if (Typewriter.isTyping) {
    Typewriter.finish();
    return;
  }
  audio.sfxClick();
  if (emoIdx < CHAPTER7_EMOTIONAL_SCRIPT.length - 1) {
    emoIdx++;
    renderEmotionalStep();
  } else {
    gameState.ch7EmotionalSeen = true;
    saveState();
    openWorldMap();
  }
}

/* =========================================================================
   13. FINAL BOSS BATTLE ENGINE (LORD XUE MING)
   ========================================================================= */
let bossIntroIdx = 0;
let heroHP = 100;
let villainHP = 140;
let bossQueue = [];
let bossQIdx = 0;
let combatLocked = false;

function startBossSequence() {
  bossIntroIdx = 0;
  activeParticleTheme = 'embers';
  document.getElementById('boss-backdrop').innerHTML = renderSceneHTML('bloodmoon', true);
  document.getElementById('flashback-bg').innerHTML = renderSceneHTML('burning', true);
  document.getElementById('boss-intro-stage').classList.remove('hidden');
  document.getElementById('boss-combat-stage').classList.add('hidden');
  document.getElementById('boss-defeat-stage').classList.add('hidden');
  document.getElementById('boss-victory-stage').classList.add('hidden');

  switchScreen('screen-boss', 'Crimson Peak — Final Confrontation', 'battle');
  setTimeout(renderBossIntroStep, 320);
}

function renderBossIntroStep() {
  const step = BOSS_INTRO_SCRIPT[bossIntroIdx];
  const heroEl = document.getElementById('boss-intro-hero');
  const vilEl = document.getElementById('boss-intro-villain');

  heroEl.innerHTML = renderCharHTML(step.drawSword ? 'hero-battle' : 'hero-normal');
  vilEl.innerHTML = renderCharHTML('villain-normal');
  heroEl.classList.toggle('speaking', step.active === 'hero');
  vilEl.classList.toggle('speaking', step.active === 'villain');

  if (step.drawSword) {
    audio.sfxSwordDraw();
    triggerSpeedLines();
  }

  if (step.flashback) {
    const fb = document.getElementById('flashback-overlay');
    fb.classList.remove('hidden');
    setTimeout(() => fb.classList.add('hidden'), 1900);
  }

  document.getElementById('boss-intro-speaker').textContent = step.speaker;
  document.getElementById('boss-intro-counter').textContent = `${bossIntroIdx + 1} / ${BOSS_INTRO_SCRIPT.length}`;
  Typewriter.start(document.getElementById('boss-intro-text'), step.text, 22);
}

function advanceBossIntro() {
  if (Typewriter.isTyping) {
    Typewriter.finish();
    return;
  }
  audio.sfxClick();
  if (bossIntroIdx < BOSS_INTRO_SCRIPT.length - 1) {
    bossIntroIdx++;
    renderBossIntroStep();
  } else {
    beginBossCombat();
  }
}

function beginBossCombat() {
  Typewriter.stop();
  heroHP = 100;
  villainHP = 140;
  combatLocked = false;
  bossQueue = [...BOSS_QUESTIONS].sort(() => Math.random() - 0.5);
  bossQIdx = 0;

  document.getElementById('boss-intro-stage').classList.add('hidden');
  document.getElementById('boss-defeat-stage').classList.add('hidden');
  document.getElementById('boss-victory-stage').classList.add('hidden');
  document.getElementById('boss-combat-stage').classList.remove('hidden');

  document.getElementById('combat-hero-wrap').innerHTML = renderCharHTML('hero-battle');
  document.getElementById('combat-villain-wrap').innerHTML = renderCharHTML('villain-battle');
  document.getElementById('combat-banner').textContent = 'Steel Meets Shadow!';
  document.getElementById('combat-log').textContent = 'Answer using the Seven Scrolls to strike Lord Xue Ming!';

  updateHPBars();
  renderBossQuestion();
}

function updateHPBars() {
  document.getElementById('hero-hp-text').textContent = `${Math.max(0, heroHP)} / 100 HP`;
  document.getElementById('hero-hp-fill').style.width = `${Math.max(0, heroHP)}%`;
  document.getElementById('villain-hp-text').textContent = `${Math.max(0, villainHP)} / 140 HP`;
  document.getElementById('villain-hp-fill').style.width = `${Math.max(0, (villainHP / 140) * 100)}%`;
}

function renderBossQuestion() {
  if (bossQIdx >= bossQueue.length) {
    bossQueue = [...BOSS_QUESTIONS].sort(() => Math.random() - 0.5);
    bossQIdx = 0;
  }
  const qObj = bossQueue[bossQIdx];
  document.getElementById('combat-q-tag').textContent = qObj.tag;
  document.getElementById('combat-question').textContent = qObj.q;

  const optsEl = document.getElementById('combat-options');
  optsEl.innerHTML = '';

  qObj.options.forEach((opt, idx) => {
    const btn = document.createElement('button');
    btn.className = 'quiz-opt-btn';
    btn.textContent = `${String.fromCharCode(65 + idx)}. ${opt}`;
    btn.addEventListener('click', () => handleBossAnswer(idx, qObj.answer, btn));
    optsEl.appendChild(btn);
  });
}

function triggerSlashEffect(type) {
  const fx = document.getElementById('slash-fx');
  fx.className = 'slash-fx';
  void fx.offsetWidth;
  fx.classList.add(type);
}

function triggerSpeedLines() {
  const sl = document.getElementById('speed-lines');
  sl.classList.remove('active');
  void sl.offsetWidth;
  sl.classList.add('active');
}

function showFloatingDamage(targetId, text, cls) {
  const el = document.getElementById(targetId);
  el.textContent = text;
  el.className = 'dmg-float';
  void el.offsetWidth;
  el.classList.add(cls);
}

function handleBossAnswer(chosen, correct, btnEl) {
  if (combatLocked) return;
  combatLocked = true;

  const allBtns = document.querySelectorAll('#combat-options button');
  allBtns.forEach(b => (b.disabled = true));

  const heroWrap = document.getElementById('combat-hero-wrap');
  const vilWrap = document.getElementById('combat-villain-wrap');
  const arena = document.getElementById('combat-arena');
  const banner = document.getElementById('combat-banner');
  const log = document.getElementById('combat-log');

  if (chosen === correct) {
    btnEl.classList.add('correct');
    const isFinisher = villainHP - 20 <= 0;
    villainHP -= 20;

    heroWrap.classList.add('attack-right');
    vilWrap.classList.add('hit-shake');
    arena.classList.add('arena-shake');
    triggerSpeedLines();

    if (isFinisher) {
      audio.sfxSwordClash(true);
      triggerSlashEffect('finisher-slash');
      showFloatingDamage('villain-dmg-float', 'FINISHER! -20', 'show-villain-dmg');
      banner.textContent = '✦ SEVEN SCROLLS HEAVENLY SLASH! ✦';
      log.textContent = 'Your final technique shatters Lord Xue Ming’s dark blade!';
    } else {
      audio.sfxSwordClash(false);
      triggerSlashEffect('hero-slash');
      showFloatingDamage('villain-dmg-float', '-20 HP', 'show-villain-dmg');
      banner.textContent = 'Azure Bamboo Strike! (-20 HP)';
      log.textContent = 'Direct hit! Lord Xue Ming staggers back in disbelief.';
    }
  } else {
    btnEl.classList.add('wrong');
    allBtns[correct].classList.add('correct');
    heroHP -= 25;

    vilWrap.classList.add('attack-left');
    heroWrap.classList.add('hit-shake');
    arena.classList.add('arena-shake');
    audio.sfxSwordClash(true);
    triggerSlashEffect('villain-slash');
    showFloatingDamage('hero-dmg-float', '-25 HP', 'show-hero-dmg');
    banner.textContent = 'Blood Demon Counterattack! (-25 HP)';
    log.textContent = 'Your guard falters—Lord Xue Ming slashes through your stance!';
  }

  updateHPBars();

  setTimeout(() => {
    heroWrap.classList.remove('attack-right', 'hit-shake');
    vilWrap.classList.remove('attack-left', 'hit-shake');
    arena.classList.remove('arena-shake');

    if (villainHP <= 0) {
      showBossVictory();
    } else if (heroHP <= 0) {
      showBossDefeat();
    } else {
      bossQIdx++;
      combatLocked = false;
      renderBossQuestion();
    }
  }, 1150);
}

function showBossDefeat() {
  document.getElementById('boss-combat-stage').classList.add('hidden');
  document.getElementById('boss-defeat-stage').classList.remove('hidden');
  audio.setMood('emotional');
}

function showBossVictory() {
  gameState.bossDefeated = true;
  saveState();
  activeParticleTheme = 'petals';
  document.getElementById('boss-backdrop').innerHTML = renderSceneHTML('village', true);
  document.getElementById('boss-combat-stage').classList.add('hidden');
  document.getElementById('boss-victory-stage').classList.remove('hidden');
  document.getElementById('victory-portraits').innerHTML =
    renderCharHTML('hero-normal') + renderCharHTML('heroine-normal');
  audio.setMood('victory');
}

/* =========================================================================
   14. EVENT LISTENERS & APP INITIALIZATION
   ========================================================================= */
function initApp() {
  document.getElementById('title-bg-art').innerHTML = renderSceneHTML('title', true);
  initParticles();

  if (gameState.prologueSeen || gameState.completedChapters.length > 0) {
    document.getElementById('btn-continue-journey').classList.remove('hidden');
    document.getElementById('saved-count').textContent = gameState.completedChapters.length;
  }

  // Title Buttons
  document.getElementById('btn-enter-journey').addEventListener('click', () => {
    audio.initSynth();
    audio.sfxSwordDraw();
    if (gameState.prologueSeen) openWorldMap();
    else startPrologue();
  });

  document.getElementById('btn-continue-journey').addEventListener('click', () => {
    audio.initSynth();
    audio.sfxClick();
    openWorldMap();
  });

  // HUD Controls
  document.getElementById('btn-home-map').addEventListener('click', () => {
    audio.sfxClick();
    openWorldMap();
  });
  document.getElementById('btn-audio-toggle').addEventListener('click', (e) => {
    const on = audio.toggle();
    e.currentTarget.textContent = on ? '🔊' : '🔇';
  });
  document.getElementById('volume-slider').addEventListener('input', (e) => {
    audio.setVolume(e.target.value);
  });

  // Prologue Controls (Button + Click-to-Advance Dialogue Box)
  document.getElementById('btn-prologue-next').addEventListener('click', (e) => {
    e.stopPropagation();
    advancePrologue();
  });
  document.getElementById('prologue-dialogue-box').addEventListener('click', advancePrologue);
  document.getElementById('btn-skip-prologue').addEventListener('click', (e) => {
    e.stopPropagation();
    audio.sfxClick();
    finishPrologue();
  });

  // Map Utility Buttons
  document.getElementById('btn-replay-prologue').addEventListener('click', () => {
    audio.sfxClick();
    startPrologue();
  });
  document.getElementById('btn-reset-progress').addEventListener('click', () => {
    audio.sfxClick();
    document.getElementById('modal-overlay').classList.remove('hidden');
  });
  document.getElementById('modal-cancel').addEventListener('click', () => {
    audio.sfxClick();
    document.getElementById('modal-overlay').classList.add('hidden');
  });
  document.getElementById('modal-confirm').addEventListener('click', () => {
    audio.sfxClick();
    resetState();
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('btn-continue-journey').classList.add('hidden');
    renderWorldMap();
  });
  document.getElementById('btn-enter-boss').addEventListener('click', () => {
    if (!allChaptersCompleted()) return;
    audio.sfxSwordDraw();
    startBossSequence();
  });

  // Chapter Tabs & Dialogue Controls
  document.getElementById('tab-story').addEventListener('click', () => { audio.sfxClick(); setChapterTab('story'); });
  document.getElementById('tab-scroll').addEventListener('click', () => { audio.sfxClick(); setChapterTab('scroll'); });
  document.getElementById('tab-trial').addEventListener('click', () => { audio.sfxClick(); setChapterTab('trial'); });

  document.getElementById('btn-vn-next').addEventListener('click', (e) => {
    e.stopPropagation();
    advanceVNDialogue();
  });
  document.getElementById('vn-dialogue-box').addEventListener('click', advanceVNDialogue);
  document.getElementById('btn-vn-skip').addEventListener('click', (e) => {
    e.stopPropagation();
    audio.sfxClick();
    setChapterTab('scroll');
  });

  document.getElementById('btn-expand-all').addEventListener('click', () => {
    audio.sfxClick();
    document.querySelectorAll('#scroll-content .accordion-card').forEach(c => c.classList.add('open'));
  });
  document.getElementById('btn-collapse-all').addEventListener('click', () => {
    audio.sfxClick();
    document.querySelectorAll('#scroll-content .accordion-card').forEach(c => c.classList.remove('open'));
  });
  document.getElementById('btn-go-trial').addEventListener('click', () => {
    audio.sfxClick();
    setChapterTab('trial');
    window.scrollTo({ top: 180, behavior: 'smooth' });
  });
  document.getElementById('btn-complete-chapter').addEventListener('click', completeCurrentChapter);

  // Chapter 7 Emotional Scene Controls
  document.getElementById('btn-emo-next').addEventListener('click', (e) => {
    e.stopPropagation();
    advanceEmotionalScene();
  });
  document.getElementById('emo-dialogue-box').addEventListener('click', advanceEmotionalScene);

  // Boss Battle Controls
  document.getElementById('btn-boss-intro-next').addEventListener('click', (e) => {
    e.stopPropagation();
    advanceBossIntro();
  });
  document.getElementById('boss-intro-box').addEventListener('click', advanceBossIntro);

  document.getElementById('btn-retry-boss').addEventListener('click', () => {
    audio.sfxSwordDraw();
    audio.setMood('battle');
    beginBossCombat();
  });
  document.getElementById('btn-defeat-map').addEventListener('click', () => {
    audio.sfxClick();
    openWorldMap();
  });
  document.getElementById('btn-replay-boss-win').addEventListener('click', () => {
    audio.sfxSwordDraw();
    startBossSequence();
  });
  document.getElementById('btn-victory-map').addEventListener('click', () => {
    audio.sfxClick();
    openWorldMap();
  });
  document.getElementById('btn-restart-all').addEventListener('click', () => {
    audio.sfxClick();
    resetState();
    startPrologue();
  });
}

document.addEventListener('DOMContentLoaded', initApp);
/* === AUTO-BUANG LATAR PUTIH WATAK (TAMPAL DI BAWAH SEKALI SCRIPT.JS) === */
function autoRemoveWhiteBg(imgEl) {
  if (!imgEl || imgEl.dataset.bgCleaned) return;
  const run = () => {
    try {
      const w = imgEl.naturalWidth, h = imgEl.naturalHeight;
      if (!w || !h) return;
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(imgEl, 0, 0);
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const visited = new Uint8Array(w * h);
      const stack = [0, w - 1, (h - 1) * w, h * w - 1];

      while (stack.length) {
        const idx = stack.pop();
        if (visited[idx]) continue;
        visited[idx] = 1;
        const p = idx * 4;
        if (d[p] > 238 && d[p + 1] > 238 && d[p + 2] > 238) {
          d[p + 3] = 0;
          const x = idx % w, y = (idx / w) | 0;
          if (x > 0) stack.push(idx - 1);
          if (x < w - 1) stack.push(idx + 1);
          if (y > 0) stack.push(idx - w);
          if (y < h - 1) stack.push(idx + w);
        }
      }
      ctx.putImageData(imgData, 0, 0);
      imgEl.dataset.bgCleaned = '1';
      imgEl.src = canvas.toDataURL('image/png');
    } catch (_) {}
  };
  if (imgEl.complete) run();
  else imgEl.addEventListener('load', run, { once: true });
}

new MutationObserver(() => {
  document.querySelectorAll('img.char-sprite').forEach(autoRemoveWhiteBg);
}).observe(document.body, { childList: true, subtree: true });
