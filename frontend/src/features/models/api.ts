export type Protocol = 'openai' | 'anthropic';

export interface ModelConfig {
  id: string;
  name: string;
  protocol: Protocol;
  baseUrl: string;
  model: string;
  hasKey: boolean;
  supportsImages: boolean;
}

export type ModelInput = Omit<ModelConfig, 'id' | 'hasKey'> & { apiKey?: string };

export function modelTarget({ id, protocol, baseUrl, model }: ModelConfig) {
  return { providerId: id, protocol, baseUrl, model };
}

export async function api<T>(path: string, { method = 'GET', body, signal }: {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
} = {}): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    signal,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw new Error(data?.error || '本地 API 无法响应。请确认工作台服务器正在运行。');
  return data;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请重试。';
}

export function isLoopback(baseUrl: string): boolean {
  const host = new URL(baseUrl).hostname;
  return ['localhost', '[::1]'].includes(host) || host.startsWith('127.') && /^127(?:\.\d{1,3}){3}$/.test(host);
}
