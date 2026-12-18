
/**
 * POKER — AUDIO SYSTEM
 * Efeitos sonoros sintetizados com Web Audio API.
 * Sem dependências ou arquivos externos.
 */

export class PokerAudio {
  constructor() {
    this.context = null;
    this.enabled = true;
    this.masterVolume = 0.35;
    this.initialized = false;
  }

  /**
   * Inicializa o áudio após a primeira interação do usuário.
   * Necessário para respeitar as políticas dos navegadores.
   */
  init() {
    if (this.initialized) {
      if (this.context?.state === "suspended") {
        this.context.resume();
      }
      return;
    }

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      console.warn("Web Audio API não disponível.");
      return;
    }

    this.context = new AudioContextClass();
    this.initialized = true;

    if (this.context.state === "suspended") {
      this.context.resume();
    }
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  setVolume(value) {
    this.masterVolume = Math.max(0, Math.min(1, value));
  }

  _ready() {
    if (!this.enabled || !this.context) return false;

    if (this.context.state === "suspended") {
      this.context.resume();
    }

    return true;
  }

  _tone({
    frequency = 440,
    endFrequency = null,
    duration = 0.12,
    type = "sine",
    volume = 0.25,
    delay = 0
  } = {}) {
    if (!this._ready()) return;

    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);

    if (endFrequency !== null) {
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(1, endFrequency),
        start + duration
      );
    }

    const peak = volume * this.masterVolume;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, peak),
      start + 0.012
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      start + duration
    );

    oscillator.connect(gain);
    gain.connect(ctx.destination);

    oscillator.start(start);
    oscillator.stop(start + duration + 0.025);
  }

  _noise({ duration = 0.12, volume = 0.2, frequency = 1200 } = {}) {
    if (!this._ready()) return;

    const ctx = this.context;
    const frameCount = Math.max(
      1,
      Math.floor(ctx.sampleRate * duration)
    );

    const buffer = ctx.createBuffer(
      1,
      frameCount,
      ctx.sampleRate
    );

    const data = buffer.getChannelData(0);

    for (let i = 0; i < frameCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    filter.type = "lowpass";
    filter.frequency.value = frequency;

    gain.gain.setValueAtTime(
      volume * this.masterVolume,
      ctx.currentTime
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      ctx.currentTime + duration
    );

    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start();
    source.stop(ctx.currentTime + duration);
  }

  /**
   * Som de carta sendo distribuída.
   */
  card() {
    this._noise({
      duration: 0.10,
      volume: 0.22,
      frequency: 1800
    });

    this._tone({
      frequency: 520,
      endFrequency: 390,
      duration: 0.07,
      volume: 0.10,
      type: "triangle"
    });
  }

  /**
   * Distribuição de várias cartas.
   */
  deal(count = 2, interval = 0.18) {
    for (let i = 0; i < count; i++) {
      this._noise({
        duration: 0.10,
        volume: 0.20,
        frequency: 1800
      });

      this._tone({
        frequency: 500,
        endFrequency: 380,
        duration: 0.07,
        volume: 0.08,
        type: "triangle",
        delay: i * interval
      });
    }
  }

  /**
   * Som de fichas.
   */
  chip() {
    this._tone({
      frequency: 1250,
      endFrequency: 850,
      duration: 0.075,
      volume: 0.22,
      type: "triangle"
    });

    this._tone({
      frequency: 1850,
      endFrequency: 1250,
      duration: 0.055,
      volume: 0.12,
      type: "sine",
      delay: 0.035
    });
  }

  /**
   * Pequeno conjunto de fichas sendo colocado na mesa.
   */
  chips(count = 3) {
    for (let i = 0; i < count; i++) {
      this._tone({
        frequency: 1100 + Math.random() * 350,
        endFrequency: 750,
        duration: 0.065,
        volume: 0.15,
        type: "triangle",
        delay: i * 0.075
      });
    }
  }

  /**
   * Clique de interface.
   */
  click() {
    this._tone({
      frequency: 720,
      endFrequency: 580,
      duration: 0.055,
      volume: 0.12,
      type: "sine"
    });
  }

  /**
   * Confirmação de ação.
   */
  confirm() {
    this._tone({
      frequency: 620,
      duration: 0.09,
      volume: 0.14,
      type: "sine"
    });

    this._tone({
      frequency: 880,
      duration: 0.10,
      volume: 0.10,
      type: "sine",
      delay: 0.07
    });
  }

  /**
   * Alerta de tempo.
   */
  alert() {
    this._tone({
      frequency: 780,
      duration: 0.12,
      volume: 0.18,
      type: "sine"
    });

    this._tone({
      frequency: 780,
      duration: 0.12,
      volume: 0.18,
      type: "sine",
      delay: 0.18
    });
  }

  /**
   * Vitória / mão vencedora.
   */
  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((frequency, index) => {
      this._tone({
        frequency,
        duration: 0.32,
        volume: 0.20,
        type: "sine",
        delay: index * 0.13
      });
    });

    this._tone({
      frequency: 1046.5,
      endFrequency: 1318.5,
      duration: 0.45,
      volume: 0.12,
      type: "triangle",
      delay: 0.55
    });
  }

  /**
   * Derrota / mão perdida.
   */
  lose() {
    this._tone({
      frequency: 440,
      endFrequency: 330,
      duration: 0.25,
      volume: 0.16,
      type: "triangle"
    });

    this._tone({
      frequency: 330,
      endFrequency: 220,
      duration: 0.35,
      volume: 0.13,
      type: "triangle",
      delay: 0.22
    });
  }

  /**
   * Som de embaralhamento.
   */
  shuffle() {
    this._noise({
      duration: 0.38,
      volume: 0.14,
      frequency: 2400
    });
  }

  /**
   * Som genérico por nome.
   */
  play(name) {
    const sounds = {
      card: () => this.card(),
      deal: () => this.deal(),
      chip: () => this.chip(),
      chips: () => this.chips(),
      click: () => this.click(),
      confirm: () => this.confirm(),
      alert: () => this.alert(),
      win: () => this.win(),
      lose: () => this.lose(),
      shuffle: () => this.shuffle()
    };

    sounds[name]?.();
  }
}

export const pokerAudio = new PokerAudio();
