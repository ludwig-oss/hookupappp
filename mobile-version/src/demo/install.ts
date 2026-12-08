import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { isDemoMode } from './mode';
import { respondToDemo } from './respond';

let installed = false;

/**
 * While Demo Mode is on, every axios call is answered locally.
 * Production requests are unchanged when Demo Mode is off.
 */
export function installDemoTransport(): void {
  if (installed) return;
  installed = true;
  axios.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    if (!isDemoMode()) return config;
    config.adapter = async () => {
      const result = respondToDemo(config);
      const response = {
        data: result.data,
        status: result.status,
        statusText: result.status >= 400 ? 'Error' : 'OK',
        headers: {},
        config,
      } as AxiosResponse;
      if (result.status >= 400) {
        const error = new AxiosError(
          typeof result.data === 'object' && result.data && 'error' in result.data
            ? String((result.data as { error?: string }).error || 'Demo error')
            : 'Demo error',
          String(result.status),
          config,
          null,
          response
        );
        throw error;
      }
      return response;
    };
    return config;
  });
}
