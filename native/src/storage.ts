// Settings and the log, saved on the phone. The log never leaves the
// phone except when you export a backup.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { cleanSettings, cleanSits, dayKey, Settings, Sit } from './sit';

const SETTINGS = 'settings';
const SITS = 'sits';

export async function loadSettings(): Promise<Settings> {
  try { return cleanSettings(JSON.parse((await AsyncStorage.getItem(SETTINGS)) || 'null')); }
  catch { return cleanSettings(null); }
}
export function saveSettings(s: Settings) {
  AsyncStorage.setItem(SETTINGS, JSON.stringify(s)).catch(() => {});
}

export async function loadSits(): Promise<Sit[]> {
  try { return cleanSits(JSON.parse((await AsyncStorage.getItem(SITS)) || '[]')); }
  catch { return []; }
}
export async function saveSits(sits: Sit[]): Promise<boolean> {
  try { await AsyncStorage.setItem(SITS, JSON.stringify(sits)); return true; }
  catch { return false; }
}

// Backup: the same file format as the web app, so a log can move between them.
export async function exportSits(sits: Sit[]) {
  const name = 'sits-' + dayKey(Date.now()) + '.json';
  const text = JSON.stringify(sits, null, 1);
  if (Platform.OS === 'web') {           // web preview: an ordinary download
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name;
    a.click();
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save your log' });
}

// Restore: returns the sits in a chosen backup file, or null if cancelled.
// Throws if the file isn't a log backup.
export async function pickBackup(): Promise<Sit[] | null> {
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (picked.canceled) return null;
  const list = JSON.parse(await picked.result.text());
  if (!Array.isArray(list)) throw new Error('not a log');
  return cleanSits(list);
}
