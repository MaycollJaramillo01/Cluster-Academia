export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 500, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface ApiRequestOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
  raw?: boolean;
}

export class ApiClient {
  private readonly baseUrl: string;
  private tokenGetter: () => string | null;
  private unauthorizedHandler: (() => void) | null = null;

  constructor(baseUrl: string, tokenGetter: () => string | null = () => null) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.tokenGetter = tokenGetter;
  }

  get isConfigured(): boolean {
    return this.baseUrl.length > 0;
  }

  setTokenGetter(getter: () => string | null): void {
    this.tokenGetter = getter;
  }

  setUnauthorizedHandler(handler: (() => void) | null): void {
    this.unauthorizedHandler = handler;
  }

  async get<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    return this.request<T>('GET', path, undefined, options);
  }

  async post<T>(path: string, body?: unknown, options?: ApiRequestOptions): Promise<T> {
    return this.request<T>('POST', path, body, options);
  }

  async patch<T>(path: string, body?: unknown, options?: ApiRequestOptions): Promise<T> {
    return this.request<T>('PATCH', path, body, options);
  }

  async delete<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    return this.request<T>('DELETE', path, undefined, options);
  }

  async upload<T>(path: string, form: FormData, options?: ApiRequestOptions): Promise<T> {
    return this.request<T>('POST', path, form, { ...options, raw: true });
  }

  get base(): string {
    return this.baseUrl;
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ): Promise<T> {
    if (!this.isConfigured) {
      throw new ApiError('EXPO_PUBLIC_API_URL no está configurada', 0, 'API_UNCONFIGURED');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 45_000);
    const token = this.tokenGetter();
    const raw = Boolean(options?.raw);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    };

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : raw ? (body as FormData) : JSON.stringify(body),
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json') ? await response.json() : await response.text();

      if (!response.ok) {
        if (response.status === 401 && token && this.unauthorizedHandler) {
          this.unauthorizedHandler();
        }
        const message =
          typeof payload === 'object' && payload && 'error' in payload
            ? String((payload as { error: unknown }).error)
            : `Error HTTP ${response.status}`;
        throw new ApiError(message, response.status, 'HTTP_ERROR');
      }
      return payload as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof Error && error.name === 'AbortError') {
        throw new ApiError('La solicitud tardó demasiado. Intenta nuevamente.', 408, 'TIMEOUT');
      }
      throw new ApiError('No pudimos conectar con el servidor.', 0, 'NETWORK_ERROR');
    } finally {
      clearTimeout(timeout);
    }
  }
}
