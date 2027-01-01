import { hub, type HubVoice } from './hub';
import { localVoice, offlinePlay } from './offline';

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
  /** The player's choice in the hub, which replaces the one saved here. */
  private shared: HubVoice | undefined;
  follow(voice: HubVoice) { this.shared = voice; }

  refresh() {
    if (hub) {
      // The hub remembers a position as well as a name, so keep to its list and order.
      const all = speechSynthesis.getVoices?.() ?? [], english = all.filter(v => /^en(-|$)/.test(v.lang) || /english/i.test(v.name));
      this.available = english.length ? english : all.slice(0, 1);
      return;
    }
    this.available = (speechSynthesis.getVoices?.() ?? [])
      .filter(v => /^en(-|_|$)/i.test(v.lang))
      .sort((a, b) => a.name.localeCompare(b.name) || a.lang.localeCompare(b.lang));
  }

  get current() {
    if (hub) {
      const { name, index } = this.shared ?? { name: null, index: 0 }, list = this.available;
      return list.find(v => v.name === name) ?? (name ? list[0] : list[index] ?? list[0]);
    }
    const target = this.saved;
    if (!target) return undefined;
    const matches = this.available.filter(v => v.name === target.name && v.lang === target.lang);
    return matches.find(v => v.voiceURI === target.voiceURI)
      ?? (matches.length === 1 ? matches[0] : undefined);
  }

  // This is a temporary playback decision, not a change to the player's saved voice.
  get local() {
    const all = typeof speechSynthesis === 'undefined' ? [] : speechSynthesis.getVoices?.() ?? [];
    return localVoice(all, this.current);
  }

  get label() {
    if (offlinePlay()) {
      const local = this.local;
      const preferred = this.current?.name ?? 'Browser default';
      return local ? (local.name === preferred ? local.name : local.name + ' · Offline voice')
        : 'Offline speech unavailable';
    }
    if (hub) return this.current?.name ?? 'Browser default';
    if (!this.saved) return this.available.length ? 'Browser default' : 'Browser default · No English voices listed';
    const label = this.saved.name + ' (' + this.saved.lang + ')';
    return this.current ? label : label + ' unavailable · Using browser default';
  }

  step(direction: number) {
    if (!this.available.length) return;
    if (hub) {
      const count = this.available.length, index = (this.available.indexOf(this.current!) + direction + count) % count;
      this.shared = { name: this.available[index].name, index };
      hub.voiceChanged(this.shared);
      return;
    }
    const list = [undefined, ...this.available];
    const voice = list[(list.indexOf(this.current) + direction + list.length) % list.length];
    this.saved = voice && {name: voice.name, lang: voice.lang, voiceURI: voice.voiceURI};
    try {
      if (this.saved) localStorage.setItem(key, JSON.stringify(this.saved));
      else localStorage.removeItem(key);
    } catch { /* Session-only selection. */ }
  }
}
