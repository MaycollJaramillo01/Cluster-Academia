import type { ApiClient } from '../api/ApiClient';

export abstract class BaseService {
  protected readonly api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  protected async withFallback<T>(remote: () => Promise<T>, local: () => Promise<T> | T): Promise<T> {
    if (!this.api.isConfigured) {
      await new Promise((resolve) => setTimeout(resolve, 260));
      return local();
    }
    return remote();
  }
}
