import type { Sound } from '../core/rules';
import { parseMidi, type Note } from './midi';

const base = import.meta.env.BASE_URL + 'assets/freedoom/';
const voices: Record<string, { wake?: string; kill?: string; attack?: string }> = {
  husk: { wake: 'posit1', kill: 'podth1', attack: 'claw' }, bailiff: { wake: 'posit1', kill: 'podth1', attack: 'shotgn' },
  steward: { wake: 'posit1', kill: 'podth1', attack: 'pistol' }, gunner: { wake: 'posit1', kill: 'podth1', attack: 'shotgn' },
  weaver: { wake: 'bgsit1', kill: 'bgdth1', attack: 'firsht' }, ember: { wake: 'dmpain', kill: 'firsht', attack: 'claw' },
  borer: { wake: 'sgtsit', kill: 'sgtdth', attack: 'sgtatk' }, shade: { wake: 'sgtsit', kill: 'sgtdth', attack: 'sgtatk' },
  skitter: { wake: 'bgsit1', kill: 'bgdth1', attack: 'plasma' }, drifter: { wake: 'cacsit', kill: 'cacdth', attack: 'firsht' },
  tangle: { wake: 'bgsit1', kill: 'sgtdth', attack: 'rlaunc' }, brood: { wake: 'cacsit', kill: 'cacdth', attack: 'dmpain' },
  mender: { wake: 'brssit', kill: 'brsdth', attack: 'telept' }, stoker: { wake: 'brssit', kill: 'brsdth', attack: 'firsht' },
  smelter: { wake: 'brssit', kill: 'brsdth', attack: 'firsht' }, bellower: { wake: 'cacsit', kill: 'brsdth', attack: 'rlaunc' },
  loom: { wake: 'cybsit', kill: 'cybdth', attack: 'shotgn' }, choir: { wake: 'cacsit', kill: 'cacdth', attack: 'telept' },
  undertow: { wake: 'cybsit', kill: 'cybdth', attack: 'rlaunc' },
};
const effects: Record<string, string> = {
  door: 'doropn', item: 'itemup', weapon: 'wpnup', power: 'getpow', switch: 'swtchn', deny: 'noway', hurt: 'plpain', die: 'pldeth',
  explode: 'barexp', lift: 'pstart', secret: 'tink', 'fire:fists': 'punch', 'fire:pistol': 'pistol', 'fire:scattergun': 'shotgn',
  'fire:repeater': 'pistol', 'fire:launcher': 'rlaunc', 'fire:lance': 'plasma',
};
function fileFor(sound: Sound): string | undefined {
  const [verb, who] = sound.split(':');
  if (verb === 'hit') return 'popain';
  return effects[sound] ?? voices[who]?.[verb as 'wake'];
}

/** Effects and a small synthesiser for the MIDI score. Everything here is optional to play. */
export class GameAudio {
  private context?: AudioContext;
  private effectsGain?: GainNode;
  private musicGain?: GainNode;
  private noise?: AudioBuffer;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private wanted = '';
  private playing = '';
  private timer?: number;
  private song = 0;
  private levels = { sound: 75, music: 50 };
  private quiet = false;

  /** Browsers only allow sound after a key press or click. */
  unlock() {
    if (!this.context) {
      try { this.context = new AudioContext(); } catch { return; }
      this.effectsGain = this.context.createGain();
      this.musicGain = this.context.createGain();
      const limiter = this.context.createDynamicsCompressor();
      this.effectsGain.connect(limiter);
      this.musicGain.connect(limiter);
      limiter.connect(this.context.destination);
      this.noise = this.context.createBuffer(1, this.context.sampleRate / 2, this.context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.mix();
    }
    if (this.context.state === 'suspended' && !document.hidden) void this.context.resume();
    if (this.wanted !== this.playing) void this.start();
  }
  volumes(sound: number, music: number) {
    const silent = !this.levels.music;
    this.levels = { sound, music };
    this.mix();
    if (this.context && silent !== !music) { this.playing = ''; void this.start(); }
  }
  /** Drops the music under speech so spoken information stays clear. */
  duck(quiet: boolean) { this.quiet = quiet; this.mix(); }
  pause(hidden: boolean) { if (hidden) void this.context?.suspend(); else if (this.context) void this.context.resume(); }
  private mix() {
    if (!this.context) return;
    this.effectsGain!.gain.setTargetAtTime(this.levels.sound / 100 * (this.quiet ? 0.6 : 0.9), this.context.currentTime, 0.05);
    this.musicGain!.gain.setTargetAtTime(this.levels.music / 100 * (this.quiet ? 0.12 : 0.4), this.context.currentTime, 0.12);
  }
  play(sounds: readonly Sound[]) {
    if (!this.context || !this.levels.sound) return;
    const files = [...new Set(sounds.map(fileFor).filter(f => f !== undefined))].slice(0, 5);
    files.forEach((file, i) => {
      let buffer = this.buffers.get(file);
      if (!buffer) {
        buffer = fetch(`${base}sounds/ds${file}.wav`).then(r => r.arrayBuffer()).then(b => this.context!.decodeAudioData(b));
        this.buffers.set(file, buffer);
      }
      buffer.then(b => {
        const source = this.context!.createBufferSource();
        source.buffer = b;
        source.connect(this.effectsGain!);
        source.start(this.context!.currentTime + i * 0.13);
      }).catch(() => { this.buffers.delete(file); });
    });
  }
  music(name: string) { this.wanted = name; if (this.context) void this.start(); }
  private async start() {
    const name = this.wanted, song = ++this.song;
    if (name === this.playing) return;
    clearInterval(this.timer);
    this.playing = name;
    if (!this.levels.music) return;
    try {
      const { notes, duration } = parseMidi(await (await fetch(`${base}music/${name}.mid`)).arrayBuffer());
      if (song !== this.song || !notes.length) return;
      let next = 0, origin = this.context!.currentTime + 0.15;
      const ahead = () => {
        const until = this.context!.currentTime + 0.6;
        while (origin + notes[next].at < until) {
          if (origin + notes[next].at > this.context!.currentTime - 0.05) this.note(notes[next], origin + notes[next].at);
          if (++next === notes.length) { next = 0; origin += Math.max(duration, 1); }
        }
      };
      ahead();
      this.timer = window.setInterval(ahead, 200);
    } catch { if (song === this.song) this.playing = ''; }
  }
  private note(n: Note, at: number) {
    const context = this.context!, gain = context.createGain(), length = Math.min(4, Math.max(0.06, n.length));
    const start = Math.max(at, context.currentTime);
    gain.connect(this.musicGain!);
    if (n.channel === 9) {
      const source = context.createBufferSource(), filter = context.createBiquadFilter();
      const low = n.pitch <= 36, snare = n.pitch >= 37 && n.pitch <= 40, decay = low ? 0.16 : snare ? 0.14 : n.pitch >= 49 ? 0.3 : 0.05;
      source.buffer = this.noise!;
      filter.type = low ? 'lowpass' : snare ? 'bandpass' : 'highpass';
      filter.frequency.value = low ? 140 : snare ? 1700 : 6500;
      gain.gain.setValueAtTime(n.volume * (low ? 1.6 : snare ? 0.6 : 0.16), start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + decay);
      source.connect(filter).connect(gain);
      source.start(start);
      source.stop(start + decay);
      return;
    }
    const family = n.program >> 3, tone = context.createOscillator(), filter = context.createBiquadFilter();
    const pad = family === 5 || family === 6 || family === 11 || family === 12, bass = family === 4;
    tone.type = bass ? 'triangle' : pad ? 'sine' : family === 3 || family === 7 ? 'sawtooth' : 'square';
    tone.frequency.value = 440 * 2 ** ((n.pitch - 69) / 12);
    filter.type = 'lowpass';
    filter.frequency.value = bass ? 900 : 2400;
    const loud = n.volume * (bass ? 0.42 : pad ? 0.22 : 0.12), attack = pad ? 0.08 : 0.008;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(loud, start + attack);
    gain.gain.setTargetAtTime(loud * 0.5, start + attack, 0.25);
    gain.gain.setTargetAtTime(0, start + length, 0.05);
    tone.connect(filter).connect(gain);
    tone.start(start);
    tone.stop(start + length + 0.3);
  }
}
