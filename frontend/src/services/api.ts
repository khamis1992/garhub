import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { API_ENDPOINTS, WEBSOCKET_CONFIG, STORAGE_KEYS } from '@/utils/constants';
import type {
  ApiResponse,
  ApiError,
  ApiClientConfig,
  WebSocketConfig,
  WebSocketMessage,
  WebSocketResponse,
} from '@/types/api';

class ApiClient {
  private instance: AxiosInstance;
  private config: ApiClientConfig;
  private ws?: WebSocket;
  private wsConfig: WebSocketConfig;
  private wsCallbacks: Map<string, (data: any) => void> = new Map();
  private wsReconnectAttempts = 0;
  private wsHeartbeatInterval?: NodeJS.Timeout;

  constructor(config: Partial<ApiClientConfig> = {}) {
    this.config = {
      baseURL: process.env.VITE_API_BASE_URL || 'http://localhost:3005',
      timeout: 30000,
      retries: 3,
      retryDelay: 1000,
      ...config,
    };

    this.instance = axios.create({
      baseURL: this.config.baseURL,
      timeout: this.config.timeout,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.wsConfig = {
      url: WEBSOCKET_CONFIG.URL,
      reconnectAttempts: WEBSOCKET_CONFIG.RECONNECT_ATTEMPTS,
      reconnectDelay: WEBSOCKET_CONFIG.RECONNECT_DELAY,
      heartbeatInterval: WEBSOCKET_CONFIG.HEARTBEAT_INTERVAL,
      heartbeatTimeout: WEBSOCKET_CONFIG.HEARTBEAT_TIMEOUT,
      maxMessageSize: WEBSOCKET_CONFIG.MAX_MESSAGE_SIZE,
      compression: true,
    };

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor
    this.instance.interceptors.request.use(
      (config) => {
        // Add auth token
        const token = this.getAuthToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        // Add request ID for tracking
        config.headers['X-Request-ID'] = this.generateRequestId();

        // Apply request interceptor if provided
        if (this.config.interceptors?.request) {
          return this.config.interceptors.request(config);
        }

        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.instance.interceptors.response.use(
      (response: AxiosResponse) => {
        // Apply response interceptor if provided
        if (this.config.interceptors?.response) {
          return this.config.interceptors.response(response);
        }

        return response;
      },
      async (error: AxiosError) => {
        const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

        // Handle 401 unauthorized
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            await this.refreshAuthToken();
            const token = this.getAuthToken();
            if (token && originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return this.instance(originalRequest);
          } catch (refreshError) {
            // Refresh failed, redirect to login
            this.handleAuthError();
            return Promise.reject(refreshError);
          }
        }

        // Apply error interceptor if provided
        if (this.config.interceptors?.error) {
          return this.config.interceptors.error(error);
        }

        return Promise.reject(this.formatError(error));
      }
    );
  }

  private getAuthToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  }

  private async refreshAuthToken(): Promise<void> {
    const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    try {
      const response = await axios.post(`${API_ENDPOINTS.AUTH.BASE}/auth/refresh`, {
        refreshToken,
      });

      const { accessToken, refreshToken: newRefreshToken } = response.data;
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, accessToken);
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, newRefreshToken);

      if (this.config.onAuthRefresh) {
        this.config.onAuthRefresh(accessToken);
      }
    } catch (error) {
      throw error;
    }
  }

  private handleAuthError(): void {
    // Clear tokens
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);

    // Redirect to login
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }

    if (this.config.onAuthError) {
      this.config.onAuthError();
    }
  }

  private generateRequestId(): string {
    return Math.random().toString(36).substr(2, 9);
  }

  private formatError(error: AxiosError): ApiError {
    return {
      code: error.response?.status?.toString() || 'UNKNOWN_ERROR',
      message: error.response?.data?.message || error.message || 'An error occurred',
      details: error.response?.data,
      field: error.response?.data?.field,
      timestamp: new Date().toISOString(),
      requestId: error.config?.headers?.['X-Request-ID'],
    };
  }

  // HTTP Methods
  async get<T = any>(
    url: string,
    params?: Record<string, any>,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    try {
      const response = await this.instance.get<ApiResponse<T>>(url, {
        params,
        ...config,
      });
      return response.data;
    } catch (error) {
      throw this.formatError(error as AxiosError);
    }
  }

  async post<T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    try {
      const response = await this.instance.post<ApiResponse<T>>(url, data, config);
      return response.data;
    } catch (error) {
      throw this.formatError(error as AxiosError);
    }
  }

  async put<T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    try {
      const response = await this.instance.put<ApiResponse<T>>(url, data, config);
      return response.data;
    } catch (error) {
      throw this.formatError(error as AxiosError);
    }
  }

  async patch<T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    try {
      const response = await this.instance.patch<ApiResponse<T>>(url, data, config);
      return response.data;
    } catch (error) {
      throw this.formatError(error as AxiosError);
    }
  }

  async delete<T = any>(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    try {
      const response = await this.instance.delete<ApiResponse<T>>(url, config);
      return response.data;
    } catch (error) {
      throw this.formatError(error as AxiosError);
    }
  }

  // File upload
  async upload<T = any>(
    url: string,
    file: File,
    onProgress?: (progress: number) => void,
    additionalData?: Record<string, any>
  ): Promise<ApiResponse<T>> {
    const formData = new FormData();
    formData.append('file', file);

    if (additionalData) {
      Object.entries(additionalData).forEach(([key, value]) => {
        formData.append(key, value);
      });
    }

    try {
      const response = await this.instance.post<ApiResponse<T>>(url, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            onProgress(progress);
          }
        },
      });

      return response.data;
    } catch (error) {
      throw this.formatError(error as AxiosError);
    }
  }

  // Download file
  async download(url: string, filename?: string): Promise<void> {
    try {
      const response = await this.instance.get(url, {
        responseType: 'blob',
      });

      const blob = new Blob([response.data]);
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename || 'download';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      throw this.formatError(error as AxiosError);
    }
  }

  // WebSocket methods
  connectWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const token = this.getAuthToken();
        const wsUrl = `${this.wsConfig.url}?token=${token}`;

        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.wsReconnectAttempts = 0;
          this.startHeartbeat();
          resolve();
        };

        this.ws.onmessage = (event) => {
          this.handleWebSocketMessage(event);
        };

        this.ws.onclose = () => {
          console.log('WebSocket disconnected');
          this.stopHeartbeat();
          this.handleWebSocketReconnect();
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  private handleWebSocketMessage(event: MessageEvent): void {
    try {
      const message: WebSocketResponse = JSON.parse(event.data);

      if (message.id && this.wsCallbacks.has(message.id)) {
        const callback = this.wsCallbacks.get(message.id);
        if (callback) {
          callback(message);
          this.wsCallbacks.delete(message.id);
        }
      }

      // Handle general message types
      switch (message.type) {
        case 'pong':
          // Heartbeat response
          break;
        case 'inventory_update':
          // Handle inventory updates
          break;
        case 'price_update':
          // Handle price updates
          break;
        case 'order_update':
          // Handle order updates
          break;
        default:
          console.log('WebSocket message:', message);
      }
    } catch (error) {
      console.error('Error parsing WebSocket message:', error);
    }
  }

  private handleWebSocketReconnect(): void {
    if (this.wsReconnectAttempts < this.wsConfig.reconnectAttempts) {
      this.wsReconnectAttempts++;
      console.log(`Attempting to reconnect (${this.wsReconnectAttempts}/${this.wsConfig.reconnectAttempts})`);

      setTimeout(() => {
        this.connectWebSocket().catch(console.error);
      }, this.wsConfig.reconnectDelay);
    }
  }

  private startHeartbeat(): void {
    this.wsHeartbeatInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.sendWebSocketMessage({
          type: 'ping',
          payload: {},
          timestamp: Date.now(),
        });
      }
    }, this.wsConfig.heartbeatInterval);
  }

  private stopHeartbeat(): void {
    if (this.wsHeartbeatInterval) {
      clearInterval(this.wsHeartbeatInterval);
      this.wsHeartbeatInterval = undefined;
    }
  }

  sendWebSocketMessage(message: WebSocketMessage): Promise<WebSocketResponse> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket is not connected'));
        return;
      }

      const messageId = message.id || this.generateRequestId();
      const messageWithId = { ...message, id: messageId };

      // Store callback for response
      this.wsCallbacks.set(messageId, (response: WebSocketResponse) => {
        if (response.success) {
          resolve(response);
        } else {
          reject(new Error(response.error || 'WebSocket request failed'));
        }
      });

      // Send message
      this.ws.send(JSON.stringify(messageWithId));

      // Set timeout for response
      setTimeout(() => {
        if (this.wsCallbacks.has(messageId)) {
          this.wsCallbacks.delete(messageId);
          reject(new Error('WebSocket request timeout'));
        }
      }, 30000);
    });
  }

  subscribeToUpdates(type: string, callback: (data: any) => void): void {
    this.sendWebSocketMessage({
      type: 'subscribe',
      payload: { type },
      timestamp: Date.now(),
    }).then(() => {
      this.wsCallbacks.set(`subscribe_${type}`, callback);
    }).catch(console.error);
  }

  unsubscribeFromUpdates(type: string): void {
    this.sendWebSocketMessage({
      type: 'unsubscribe',
      payload: { type },
      timestamp: Date.now(),
    }).then(() => {
      this.wsCallbacks.delete(`subscribe_${type}`);
    }).catch(console.error);
  }

  disconnectWebSocket(): void {
    this.stopHeartbeat();
    if (this.ws) {
      this.ws.close();
      this.ws = undefined;
    }
    this.wsCallbacks.clear();
  }

  // Utility methods
  isWebSocketConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  getWebSocketState(): string {
    if (!this.ws) return 'DISCONNECTED';

    switch (this.ws.readyState) {
      case WebSocket.CONNECTING:
        return 'CONNECTING';
      case WebSocket.OPEN:
        return 'OPEN';
      case WebSocket.CLOSING:
        return 'CLOSING';
      case WebSocket.CLOSED:
        return 'CLOSED';
      default:
        return 'UNKNOWN';
    }
  }

  // Health check
  async healthCheck(): Promise<boolean> {
    try {
      await this.get('/health');
      return true;
    } catch (error) {
      console.error('Health check failed:', error);
      return false;
    }
  }

  // Cancel request
  cancelRequest(requestId: string): void {
    // This would need to be implemented with a request cancel token system
    // For now, it's a placeholder
    console.log(`Cancelling request: ${requestId}`);
  }

  // Set authentication token
  setAuthToken(token: string): void {
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
  }

  // Clear authentication
  clearAuth(): void {
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    this.disconnectWebSocket();
  }

  // Update configuration
  updateConfig(newConfig: Partial<ApiClientConfig>): void {
    this.config = { ...this.config, ...newConfig };

    // Update axios instance configuration
    if (newConfig.baseURL) {
      this.instance.defaults.baseURL = newConfig.baseURL;
    }
    if (newConfig.timeout) {
      this.instance.defaults.timeout = newConfig.timeout;
    }
  }
}

// Create singleton instance
const apiClient = new ApiClient();

export default apiClient;
export { ApiClient };