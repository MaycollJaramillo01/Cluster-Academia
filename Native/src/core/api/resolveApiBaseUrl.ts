import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * En un teléfono, localhost es el propio aparato. Metro ya publicó la IP de
 * esta Mac (hostUri). Si la API está en localhost, reutilizamos ese host y
 * dejamos el puerto configurado (3000). En web no hace falta: el navegador
 * corre en la misma máquina que Next.
 */
export function resolveApiBaseUrl(configured: string): string {
  const trimmed = configured.trim().replace(/\/+$/, '');
  if (!trimmed || Platform.OS === 'web') return trimmed;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return trimmed;
  }
  if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') return trimmed;

  const hostUri = Constants.expoConfig?.hostUri || '';
  const host = hostUri.split(':')[0]?.trim() || '';
  if (!host || host === 'localhost' || host === '127.0.0.1') return trimmed;

  url.hostname = host;
  return url.toString().replace(/\/+$/, '');
}
