// Turns queue items into sound files on the phone. Each file is made the
// first time it's needed and kept in the app's cache folder; if the phone
// clears the cache, they're simply made again.
import { Directory, File, Paths } from 'expo-file-system';
import { BELL_MS, END_MS, Item } from './sit';
import { bellWav, silenceWav } from './wav';

const dir = new Directory(Paths.cache, 'sounds-v1'); // raise v1 if the sounds change

function fileFor(name: string, make: () => Uint8Array): string {
  if (!dir.exists) dir.create({ intermediates: true });
  const file = new File(dir, name);
  if (!file.exists) {
    // Write under a temporary name, then rename, so a half-written file
    // (if the app is closed mid-way) is never used.
    const tmp = new File(dir, name + '.part');
    if (tmp.exists) tmp.delete();
    tmp.create();
    tmp.writeSync(make());
    tmp.rename(name);
  }
  return new File(dir, name).uri;
}

export function uriFor(item: Item): string {
  if (item.kind === 'bell') return fileFor('bell.wav', () => bellWav([0], BELL_MS / 1000));
  if (item.kind === 'end') return fileFor('end.wav', () => bellWav([0, 4, 8], END_MS / 1000));
  return fileFor(`silence-${item.ms}.wav`, () => silenceWav(item.ms));
}

