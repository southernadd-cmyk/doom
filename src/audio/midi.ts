export interface Note { readonly at: number; readonly length: number; readonly pitch: number; readonly volume: number; readonly channel: number; readonly program: number }

/** Reads a standard MIDI file into timed notes. Unsupported events are skipped. */
export function parseMidi(buffer: ArrayBuffer): { notes: Note[]; duration: number } {
  const data = new DataView(buffer);
  let at = 0;
  const text = (n: number) => { let s = ''; while (n--) s += String.fromCharCode(data.getUint8(at++)); return s; };
  if (text(4) !== 'MThd') throw new Error('Not a MIDI file');
  const headerEnd = at + 4 + data.getUint32(at), tracks = data.getUint16(at + 6), division = data.getUint16(at + 8);
  if (division & 0x8000) throw new Error('Unsupported MIDI timing');
  at = headerEnd;
  const events: { tick: number; order: number; kind: number; channel: number; a: number; b: number }[] = [];
  for (let track = 0; track < tracks && at + 8 <= data.byteLength; track++) {
    const tag = text(4), end = at + 4 + data.getUint32(at);
    at += 4;
    let tick = 0, status = 0;
    const variable = () => { let v = 0, byte; do { byte = data.getUint8(at++); v = v << 7 | byte & 127; } while (byte & 128); return v; };
    while (tag === 'MTrk' && at < end) {
      tick += variable();
      let byte = data.getUint8(at);
      if (byte & 128) at++; else byte = status;
      if (byte === 0xff) {
        const type = data.getUint8(at++), length = variable();
        if (type === 0x51) events.push({ tick, order: events.length, kind: 0x51, channel: 0, a: data.getUint8(at) << 16 | data.getUint16(at + 1), b: 0 });
        at += length;
      } else if (byte >= 0xf0) at += variable();
      else {
        status = byte;
        const kind = byte >> 4, a = data.getUint8(at++), b = kind === 12 || kind === 13 ? 0 : data.getUint8(at++);
        events.push({ tick, order: events.length, kind, channel: byte & 15, a, b });
      }
    }
    at = end;
  }
  events.sort((x, y) => x.tick - y.tick || x.order - y.order);
  const notes: Note[] = [], held = new Map<number, { at: number; volume: number }>();
  const programs = Array<number>(16).fill(0), levels = Array<number>(16).fill(100);
  let tempo = 500000, tick = 0, now = 0;
  for (const e of events) {
    now += (e.tick - tick) * tempo / division / 1e6;
    tick = e.tick;
    const id = e.channel * 128 + e.a;
    if (e.kind === 0x51) tempo = e.a;
    else if (e.kind === 12) programs[e.channel] = e.a;
    else if (e.kind === 11 && e.a === 7) levels[e.channel] = e.b;
    else if (e.kind === 8 || e.kind === 9) {
      const start = held.get(id);
      if (start) {
        notes.push({ at: start.at, length: now - start.at, pitch: e.a, volume: start.volume, channel: e.channel, program: programs[e.channel] });
        held.delete(id);
      }
      if (e.kind === 9 && e.b) held.set(id, { at: now, volume: e.b / 127 * levels[e.channel] / 127 });
    }
  }
  return { notes: notes.sort((x, y) => x.at - y.at), duration: now };
}
