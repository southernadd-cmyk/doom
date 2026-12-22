import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fromHub, savePrefix, toHub } from './hub';

const player = 'a1'.repeat(16);

describe('hub settings', () => {
  it('translates the hub\'s messages', () => {
    expect(fromHub({ type: 'narbe-scan-settings-changed', settings: { autoScan: false, scanInterval: 4000, inputSensitivity: 200, spaceBrake: true, waitForSpeech: true, parking: 'chosen', loopsBeforeParking: 3 } }))
      .toEqual({ automatic: false, interval: 4, filter: 200, brake: true, wait: true, parking: 'Chosen', loops: 3 });
    expect(fromHub({ type: 'narbe-voice-settings-changed', settings: { ttsEnabled: true, rate: 1.1, pitch: 0, volume: 0.7 } }))
      .toEqual({ speech: true, rate: 1.1, pitch: 0, volume: 70 });
    expect(fromHub({ type: 'switch-hub-display-settings-changed', settings: { highContrast: true, largeText: false, reducedMotion: true, highlight: 'pink' } }))
      .toEqual({ highContrast: true, largeText: false, reducedMotion: true, highlight: 'pink' });
  });
  it('leaves out anything invalid without losing the rest', () => {
    expect(fromHub({ type: 'narbe-scan-settings-changed', settings: { scanInterval: 1, parking: 'x', autoScan: 'yes', loopsBeforeParking: 2 } })).toEqual({ loops: 2 });
    for (const bad of [null, undefined, 'text', {}, { type: 'other', settings: { autoScan: true } }, { type: 'narbe-scan-settings-changed' }]) expect(fromHub(bad)).toEqual({});
  });
  it('reports changes in the hub\'s terms, except those only the hub may make', () => {
    expect(toHub('interval', 3)).toEqual({ type: 'narbe-scan-settings-changed', settings: { scanInterval: 3000 } });
    expect(toHub('parking', 'Auto')).toEqual({ type: 'narbe-scan-settings-changed', settings: { parking: 'auto' } });
    expect(toHub('volume', 25)).toEqual({ type: 'narbe-voice-settings-changed', settings: { volume: 0.25 } });
    for (const key of ['highContrast', 'highlight', 'sound', 'music']) expect(toHub(key, true)).toBeUndefined();
  });
});

describe('hub saves', () => {
  it('keeps each player apart and refuses malformed launches', () => {
    expect(savePrefix('', false)).toBeUndefined();
    expect(savePrefix('', true)).toBeUndefined();
    expect(savePrefix('?hubProfile=' + player, true)).toBe(`switch-hub-save-v1:${player}:hell-descent:`);
    expect(savePrefix('?hubProfile=' + player, false)).toBeNull();
    for (const bad of ['', 'abc', player.toUpperCase(), `${player}&hubProfile=${player}`]) expect(savePrefix('?hubProfile=' + bad, true)).toBeNull();
  });
});

describe('hub.config.json', () => {
  const manifest = JSON.parse(readFileSync('public/hub.config.json', 'utf8'));
  it('describes the game within the hub\'s limits', () => {
    expect(manifest).toMatchObject({ schemaVersion: 1, id: 'hell-descent', launchPath: './', profileSaves: 1, standalone: true });
    expect(manifest.description.length).toBeLessThanOrEqual(200);
    expect(readFileSync('public/' + manifest.image).toString('ascii', 8, 12)).toBe('WEBP');
  });
  it('is listed for players in the Switch Game Hub only', () => {
    // Setting switch to false takes the game off the hub without a hub release.
    expect(manifest.hubs).toEqual({ switch: true, benny: false });
  });
});
