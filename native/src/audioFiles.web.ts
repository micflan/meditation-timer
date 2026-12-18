// Web preview only (npx expo start --web): the same sounds, kept in memory
// as blob URLs instead of files. The phone apps use audioFiles.ts.
import { BELL_MS, END_MS, Item } from './sit';
import { bellWav, silenceWav } from './wav';

const made = new Map<string, string>();
function urlFor(name: string, make: () => Uint8Array): string {
  if (!made.has(name)) made.set(name, URL.createObjectURL(new Blob([make() as BlobPart], { type: 'audio/wav' })));
  return made.get(name)!;
}

export function uriFor(item: Item): string {
  if (item.kind === 'bell') return urlFor('bell', () => bellWav([0], BELL_MS / 1000));
  if (item.kind === 'end') return urlFor('end', () => bellWav([0, 4, 8], END_MS / 1000));
  return urlFor('silence-' + item.ms, () => silenceWav(item.ms));
}
