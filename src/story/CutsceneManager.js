import { CHARACTERS, CUTSCENES, RADIO_COMMS } from './StoryData.js';
import { sounds } from '../audio/SoundEffects.js';

export class CutsceneManager {
  constructor(game) {
    this.game = game;
    this.activeCutscene = null;
    this.beatIndex = 0;
    this.fullText = '';
    this.visibleChars = 0;
    this.typeTimer = 0;
    this.onComplete = null;

    this.radioQueue = [];
    this.activeRadio = null;
    this.radioTimer = 0;
    this.triggeredComms = new Set();

    // Persistent unlocked story chapters / seen intro flag
    this.unlockedCutscenes = new Set(
      JSON.parse(localStorage.getItem('wartower_story_unlocked') || '["INTRO"]')
    );
    this.introSeen = localStorage.getItem('wartower_intro_seen') === 'true';

    this.bindControls();
  }

  bindControls() {
    this.keyHandler = (e) => {
      if (!this.activeCutscene) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        this.advance();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.skip();
      }
    };
    window.addEventListener('keydown', this.keyHandler, true);

    const btnNext = document.getElementById('btn-cutscene-next');
    const btnSkip = document.getElementById('btn-cutscene-skip');
    if (btnNext) btnNext.addEventListener('click', () => this.advance());
    if (btnSkip) btnSkip.addEventListener('click', () => this.skip());
  }

  saveUnlocked(id) {
    this.unlockedCutscenes.add(id);
    localStorage.setItem('wartower_story_unlocked', JSON.stringify([...this.unlockedCutscenes]));
    if (id === 'INTRO') {
      this.introSeen = true;
      localStorage.setItem('wartower_intro_seen', 'true');
    }
  }

  play(cutsceneId, onComplete = null) {
    const data = CUTSCENES[cutsceneId];
    if (!data) {
      if (onComplete) onComplete();
      return false;
    }

    this.saveUnlocked(cutsceneId);
    this.activeCutscene = data;
    this.beatIndex = 0;
    this.onComplete = onComplete;
    this.game.state = 'CUTSCENE';

    // Blur any focused button to stop accidental re-trigger
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }

    const overlay = document.getElementById('cutscene-overlay');
    const stageBg = document.getElementById('cutscene-backdrop');
    const titleTag = document.getElementById('cutscene-act-title');
    const bossSplash = document.getElementById('cutscene-boss-splash');
    const rewardsRow = document.getElementById('cutscene-rewards-row');

    if (overlay) {
      overlay.classList.remove('hidden');
      overlay.classList.add('active');
      overlay.dataset.mode = data.mode || 'FULLSCREEN_ART';
    }

    if (stageBg) {
      if (data.backdrop && data.mode === 'FULLSCREEN_ART') {
        stageBg.style.backgroundImage = `url('${data.backdrop}')`;
        stageBg.style.display = 'block';
      } else {
        stageBg.style.backgroundImage = 'none';
        stageBg.style.display = 'none';
      }
    }

    if (titleTag) titleTag.innerText = data.title || 'TRANSMISSION';

    // Boss Intro Splash Banner
    if (bossSplash) {
      if (data.bossSplash) {
        bossSplash.classList.remove('hidden');
        const codeEl = document.getElementById('splash-boss-code');
        const nameEl = document.getElementById('splash-boss-name');
        const subEl = document.getElementById('splash-boss-sub');
        if (codeEl) codeEl.innerText = data.bossSplash.code;
        if (nameEl) nameEl.innerText = data.bossSplash.name;
        if (subEl) subEl.innerText = data.bossSplash.subtitle;
        sounds.playBossTelegraph();
      } else {
        bossSplash.classList.add('hidden');
      }
    }

    // Victory Rewards Row
    if (rewardsRow) {
      if (data.rewards && data.rewards.length > 0) {
        rewardsRow.classList.remove('hidden');
        rewardsRow.innerHTML = data.rewards
          .map((r) => `<span class="comms-reward-item">✓ ${r}</span>`)
          .join('');
      } else {
        rewardsRow.classList.add('hidden');
        rewardsRow.innerHTML = '';
      }
    }

    this.renderBeat();
    return true;
  }

  renderBeat() {
    if (!this.activeCutscene) return;
    const beat = this.activeCutscene.beats[this.beatIndex];
    if (!beat) {
      this.finish();
      return;
    }

    const char = CHARACTERS[beat.speaker] || CHARACTERS.VANCE;
    const portraitImg = document.getElementById('cutscene-portrait');
    const speakerName = document.getElementById('cutscene-speaker-name');
    const speakerRole = document.getElementById('cutscene-speaker-role');
    const headerEl = document.getElementById('cutscene-beat-header');
    const textEl = document.getElementById('cutscene-dialogue-text');
    const dotsEl = document.getElementById('cutscene-beat-dots');
    const boxEl = document.getElementById('cutscene-dialogue-card');

    if (portraitImg) {
      portraitImg.src = char.portrait;
      portraitImg.alt = char.name;
    }
    if (speakerName) {
      speakerName.innerText = char.name;
      speakerName.style.color = char.color;
    }
    if (speakerRole) speakerRole.innerText = char.role;
    if (headerEl) headerEl.innerText = beat.header || '';
    if (boxEl) boxEl.style.borderColor = char.color;

    this.fullText = beat.text;
    this.visibleChars = 0;
    this.typeTimer = 0;
    if (textEl) textEl.innerText = '';

    if (dotsEl) {
      dotsEl.innerHTML = this.activeCutscene.beats
        .map((_, idx) => `<span class="beat-dot ${idx === this.beatIndex ? 'active' : (idx < this.beatIndex ? 'done' : '')}"></span>`)
        .join('');
    }
  }

  update(dt) {
    // 1. Update Cutscene Typewriter
    if (this.activeCutscene) {
      if (this.visibleChars < this.fullText.length) {
        this.typeTimer += dt;
        const charsPerSec = 58;
        const step = Math.floor(this.typeTimer * charsPerSec);
        if (step > 0) {
          this.typeTimer = 0;
          const prev = this.visibleChars;
          this.visibleChars = Math.min(this.fullText.length, this.visibleChars + step);
          const textEl = document.getElementById('cutscene-dialogue-text');
          if (textEl) textEl.innerText = this.fullText.slice(0, this.visibleChars);
          if (Math.floor(this.visibleChars / 4) > Math.floor(prev / 4)) {
            sounds.playRadioChirp();
          }
        }
      }
      return;
    }

    // 2. Update Non-Blocking Live Radio Comms Toast during gameplay
    if (this.activeRadio) {
      this.radioTimer -= dt;
      if (this.radioTimer <= 0) {
        this.hideRadioToast();
      }
    } else if (this.radioQueue.length > 0) {
      this.showRadioToast(this.radioQueue.shift());
    }
  }

  advance() {
    if (!this.activeCutscene) return;
    if (this.visibleChars < this.fullText.length) {
      // Finish typing current beat instantly
      this.visibleChars = this.fullText.length;
      const textEl = document.getElementById('cutscene-dialogue-text');
      if (textEl) textEl.innerText = this.fullText;
      return;
    }
    this.beatIndex++;
    if (this.beatIndex >= this.activeCutscene.beats.length) {
      this.finish();
    } else {
      this.renderBeat();
    }
  }

  skip() {
    if (!this.activeCutscene) return;
    this.finish();
  }

  finish() {
    const cb = this.onComplete;
    this.activeCutscene = null;
    this.onComplete = null;

    const overlay = document.getElementById('cutscene-overlay');
    if (overlay) {
      overlay.classList.remove('active');
      overlay.classList.add('hidden');
    }

    if (this.game.canvas && this.game.canvas.focus) {
      this.game.canvas.focus();
    }
    if (cb) cb();
  }

  // Non-blocking Live Radio Comms
  resetRunComms() {
    this.triggeredComms.clear();
    this.radioQueue = [];
    this.hideRadioToast();
  }

  checkFloorComms(floor) {
    for (const comm of RADIO_COMMS) {
      if (floor >= comm.floor && !this.triggeredComms.has(comm.floor)) {
        // Don't flood older comms when fast-deploying at higher checkpoints
        if (floor - comm.floor <= 4) {
          this.triggeredComms.add(comm.floor);
          this.radioQueue.push(comm);
        } else {
          this.triggeredComms.add(comm.floor);
        }
      }
    }
  }

  showRadioToast(comm) {
    this.activeRadio = comm;
    this.radioTimer = 5.4;
    const char = CHARACTERS[comm.speaker] || CHARACTERS.VANCE;
    const toast = document.getElementById('radio-comms-toast');
    const img = document.getElementById('radio-portrait');
    const name = document.getElementById('radio-speaker-name');
    const msg = document.getElementById('radio-message');
    if (img) img.src = char.portrait;
    if (name) {
      name.innerText = char.name;
      name.style.color = char.color;
    }
    if (msg) msg.innerText = comm.text;
    if (toast) {
      toast.style.borderLeftColor = char.color;
      toast.classList.remove('hidden');
      toast.classList.add('active');
    }
    sounds.playRadioChirp();
  }

  hideRadioToast() {
    this.activeRadio = null;
    const toast = document.getElementById('radio-comms-toast');
    if (toast) {
      toast.classList.remove('active');
      toast.classList.add('hidden');
    }
  }
}
