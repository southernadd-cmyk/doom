// A pinned Hub download is offline even if the device reports a live
// connection. A previously loaded normal game also avoids remote speech
// when the device actually goes offline.
export function offlinePlay(search = typeof location === 'undefined' ? '' : location.search,
  online = typeof navigator === 'undefined' ? true : navigator.onLine !== false): boolean {
  return new URLSearchParams(search).get('hubOffline') === '1' || !online;
}

/** Never send offline utterances to an unspecified/device-default or remote voice. */
export function localVoice<T extends { name: string; lang: string; localService?: boolean }>(voices: readonly T[], preferred?: T): T | undefined {
  const local = voices.filter(v => v.localService === true);
  return local.find(v => preferred && v.name === preferred.name && v.lang === preferred.lang)
    ?? local.find(v => /^en(-|_|$)/i.test(v.lang) || /english/i.test(v.name))
    ?? local[0];
}
