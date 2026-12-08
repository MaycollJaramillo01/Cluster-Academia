import { Linking, Platform } from 'react-native';
import { services } from '@/core/services/ServiceRegistry';
import { useAuthStore } from '@/state/useAuthStore';

export async function openDownload(path: string, filename: string) {
  if (!path) throw new Error('Este material no tiene archivo.');
  if (!path.startsWith('/api/')) {
    await Linking.openURL(path);
    return;
  }
  const token = useAuthStore.getState().token;
  const response = await fetch(`${services.api.base}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error('No se pudo descargar el archivo.');
  if (Platform.OS === 'web') {
    const blob = await response.blob();
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(href);
    return;
  }
  const FileSystem = await import('expo-file-system/legacy');
  const Sharing = await import('expo-sharing');
  const target = `${FileSystem.cacheDirectory}${filename.replace(/[^\w.-]+/g, '-')}`;
  const file = await FileSystem.downloadAsync(`${services.api.base}${path}`, target, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri);
  else await Linking.openURL(file.uri);
}
