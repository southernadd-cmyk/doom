import { describe, expect, it } from 'vitest';
import { localVoice, offlinePlay } from './offline';

describe('offline-only speech playback', () => {
  it('recognises explicit Hub download even when the network is marked online', () => {
    expect(offlinePlay('?hubOffline=1&hubOfflineVersion=abc', true)).toBe(true);
    expect(offlinePlay('?hubProfile=abc', false)).toBe(true);
    expect(offlinePlay('?hubOffline=0', true)).toBe(false);
    expect(offlinePlay('', true)).toBe(false);
  });
  it('uses the chosen local voice, otherwise local English, otherwise any local voice', () => {
    const cloud = {name:'Cloud', lang:'en-GB', localService:false};
    const unknown = {name:'Unspecified', lang:'en-GB'};
    const fr = {name:'Local FR', lang:'fr-FR', localService:true};
    const en = {name:'Local English', lang:'en-GB', localService:true};
    const list = [cloud, unknown, fr, en];
    expect(localVoice(list, cloud)).toBe(en);
    expect(localVoice(list, fr)).toBe(fr);
    expect(localVoice([cloud, unknown, fr], cloud)).toBe(fr);
    expect(localVoice([cloud, unknown])).toBeUndefined();
  });
});
