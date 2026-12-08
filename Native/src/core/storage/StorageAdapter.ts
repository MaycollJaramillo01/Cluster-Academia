import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export class StorageAdapter {
  private readonly prefix: string;

  constructor(prefix = 'cluster_academia:') {
    this.prefix = prefix;
  }

  private key(name: string): string {
    return `${this.prefix}${name}`;
  }

  async getItem(name: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      try {
        return typeof window !== 'undefined' ? window.localStorage.getItem(this.key(name)) : null;
      } catch {
        return null;
      }
    }
    try {
      return await AsyncStorage.getItem(this.key(name));
    } catch {
      return null;
    }
  }

  async setItem(name: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined') window.localStorage.setItem(this.key(name), value);
      } catch {
        // Ignorar errores de cuota o modo privado.
      }
      return;
    }
    try {
      await AsyncStorage.setItem(this.key(name), value);
    } catch {
      // Ignorar errores de almacenamiento nativo.
    }
  }

  async removeItem(name: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined') window.localStorage.removeItem(this.key(name));
      } catch {
        // noop
      }
      return;
    }
    try {
      await AsyncStorage.removeItem(this.key(name));
    } catch {
      // noop
    }
  }
}
