import {createSimulation} from './online';

async function request(path, options = {}) {
  const r = await fetch('/api/' + path, {...options, signal: AbortSignal.timeout(6000)});
  const result = await r.json();
  if (!r.ok) throw {detail: result.detail};
  return result;
}
// ONLINE is set in build.mjs.
export const read = ONLINE ? createSimulation().read : request;
