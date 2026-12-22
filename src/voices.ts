const key = 'hell-descent:voice:v1';
type Identity = Pick<SpeechSynthesisVoice, 'name' | 'voiceURI' | 'lang'>;

function read(): Identity | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (value && ['name', 'voiceURI', 'lang'].every(k => typeof value[k] === 'string')) {
      return value;
    }
  } catch { /* Keep the browser default when storage is unavailable. */ }
}

// Browser voice objects and their order can change after speech has started.
export class Voices {
  private saved = read();
  private available: SpeechSynthesisVoice[] = [];

  refresh() {
    this.available = (speechSynthesis.getVoices?.() ?? [])
      .filter(v => /^en(-|_|$)/i.test(v.lang))
      .sort((a, b) => a.name.localeCompare(b.name) || a.lang.localeCompare(b.lang));
  }

  get current() {
    const target = this.saved;
    if (!target) return undefined;
    const matches = this.available.filter(v => v.name === target.name && v.lang === target.lang);
    return matches.find(v => v.voiceURI === target.voiceURI)
      ?? (matches.length === 1 ? matches[0] : undefined);
  }

  get label() {
    if (!this.saved) return this.available.length ? 'Browser default' : 'Browser default · No English voices listed';
    const label = this.saved.name + ' (' + this.saved.lang + ')';
    return this.current ? label : label + ' unavailable · Using browser default';
  }

  step(direction: number) {
    if (!this.available.length) return;
    const list = [undefined, ...this.available];
    const voice = list[(list.indexOf(this.current) + direction + list.length) % list.length];
    this.saved = voice && {name: voice.name, lang: voice.lang, voiceURI: voice.voiceURI};
    try {
      if (this.saved) localStorage.setItem(key, JSON.stringify(this.saved));
      else localStorage.removeItem(key);
    } catch { /* Session-only selection. */ }
  }
}
