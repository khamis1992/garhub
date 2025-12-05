// Generic API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: ApiError;
  message?: string;
  meta?: ResponseMeta;
}

export interface ApiError {
  code: string;
  message: string;
  details?: any;
  field?: string;
  timestamp: string;
  requestId?: string;
}

export interface ResponseMeta {
  page?: number;
  limit?: number;
  totalCount?: number;
  totalPages?: number;
  hasMore?: boolean;
  searchTime?: number;
  cache?: {
    hit: boolean;
    ttl?: number;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// HTTP Methods
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

// Request Configuration
export interface RequestConfig {
  method: HttpMethod;
  url: string;
  data?: any;
  params?: Record<string, any>;
  headers?: Record<string, string>;
  timeout?: number;
  retries?: number;
  cache?: boolean;
  cacheTTL?: number;
}

// API Client Configuration
export interface ApiClientConfig {
  baseURL: string;
  timeout: number;
  retries: number;
  retryDelay: number;
  authToken?: string;
  refreshToken?: string;
  onAuthRefresh?: (newToken: string) => void;
  onAuthError?: () => void;
  interceptors?: {
    request?: (config: RequestConfig) => RequestConfig;
    response?: (response: any) => any;
    error?: (error: any) => any;
  };
  cache?: {
    enabled: boolean;
    ttl: number;
    maxSize: number;
  };
  rateLimit?: {
    enabled: boolean;
    requestsPerSecond: number;
    maxBurst: number;
  };
}

// WebSocket Configuration
export interface WebSocketConfig {
  url: string;
  protocols?: string[];
  reconnectAttempts: number;
  reconnectDelay: number;
  heartbeatInterval: number;
  heartbeatTimeout: number;
  maxMessageSize: number;
  compression: boolean;
}

// WebSocket Message Types
export interface WebSocketMessage {
  type: string;
  payload: any;
  id?: string;
  timestamp: number;
  channel?: string;
}

export interface WebSocketResponse {
  type: string;
  success: boolean;
  data?: any;
  error?: string;
  id?: string;
  timestamp: number;
}

// File Upload Types
export interface FileUploadRequest {
  file: File;
  field?: string;
  metadata?: Record<string, any>;
  onProgress?: (progress: number) => void;
  onSuccess?: (response: any) => void;
  onError?: (error: any) => void;
}

export interface FileUploadResponse {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  thumbnailUrl?: string;
  metadata: Record<string, any>;
  uploadedAt: string;
}

// Export/Import Types
export interface ExportRequest {
  format: 'csv' | 'xlsx' | 'json' | 'pdf';
  filters?: Record<string, any>;
  columns?: string[];
  sort?: Record<string, 'asc' | 'desc'>;
  limit?: number;
}

export interface ExportResponse {
  id: string;
  downloadUrl: string;
  filename: string;
  format: string;
  size: number;
  expiresAt: string;
  createdAt: string;
}

export interface ImportRequest {
  file: File;
  format: 'csv' | 'xlsx' | 'json';
  mapping?: Record<string, string>;
  options?: {
    skipDuplicates: boolean;
    updateExisting: boolean;
    validateOnly: boolean;
  };
}

export interface ImportResponse {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  totalRows: number;
  processedRows: number;
  successfulRows: number;
  failedRows: number;
  errors: ImportError[];
  createdAt: string;
  completedAt?: string;
}

export interface ImportError {
  row: number;
  field?: string;
  message: string;
  value?: any;
}

// Search Types
export interface SearchRequest {
  query: string;
  filters?: SearchFilter[];
  sort?: SortOption[];
  page?: number;
  limit?: number;
  facets?: string[];
  highlight?: boolean;
  suggest?: boolean;
}

export interface SearchFilter {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'contains' | 'startsWith' | 'endsWith' | 'exists';
  value: any;
  boost?: number;
}

export interface SortOption {
  field: string;
  order: 'asc' | 'desc';
  mode?: 'min' | 'max' | 'sum' | 'avg';
}

export interface SearchResponse<T> {
  results: T[];
  totalCount: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
  searchTime: number;
  facets?: SearchFacet[];
  suggestions?: string[];
  highlights?: Record<string, string[]>;
  aggregations?: Record<string, any>;
}

export interface SearchFacet {
  field: string;
  label: string;
  type: 'terms' | 'range' | 'date_range' | 'histogram';
  values: FacetValue[];
}

export interface FacetValue {
  key: string;
  count: number;
  selected?: boolean;
  from?: number | string;
  to?: number | string;
}

// Notification Types
export interface NotificationRequest {
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  duration?: number;
  action?: NotificationAction;
  icon?: string;
  sound?: string;
}

export interface NotificationAction {
  label: string;
  action: string;
  url?: string;
  style?: 'primary' | 'secondary' | 'danger';
}

export interface NotificationResponse {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  expiresAt?: string;
  action?: NotificationAction;
}

// Analytics Types
export interface AnalyticsEvent {
  event: string;
  properties?: Record<string, any>;
  userId?: string;
  sessionId?: string;
  timestamp: number;
  url?: string;
  userAgent?: string;
  referrer?: string;
}

export interface AnalyticsResponse {
  success: boolean;
  events: number;
  processed: number;
  failed: number;
  errors?: string[];
}

// Health Check Types
export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  version: string;
  services: ServiceHealth[];
  metrics?: {
    memory: MemoryMetrics;
    cpu: CpuMetrics;
    disk: DiskMetrics;
    network: NetworkMetrics;
  };
}

export interface ServiceHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  responseTime: number;
  lastCheck: string;
  error?: string;
}

export interface MemoryMetrics {
  used: number;
  total: number;
  percentage: number;
  heap: {
    used: number;
    total: number;
    percentage: number;
  };
}

export interface CpuMetrics {
  usage: number;
  loadAverage: number[];
  cores: number;
}

export interface DiskMetrics {
  used: number;
  total: number;
  percentage: number;
  path: string;
}

export interface NetworkMetrics {
  bytesIn: number;
  bytesOut: number;
  packetsIn: number;
  packetsOut: number;
}

// Rate Limiting Types
export interface RateLimitResponse {
  limit: number;
  remaining: number;
  reset: number;
  retryAfter?: number;
  scope: string;
}

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  message?: string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  keyGenerator?: (req: any) => string;
  handler?: (req: any, res: any) => void;
}

// Cache Types
export interface CacheEntry<T> {
  key: string;
  value: T;
  expiresAt: number;
  createdAt: number;
  accessedAt: number;
  accessCount: number;
  size: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  size: number;
  maxSize: number;
  evictions: number;
}

// Error Types
export interface ValidationError extends ApiError {
  field: string;
  value: any;
  constraint: string;
}

export interface AuthenticationError extends ApiError {
  type: 'unauthorized' | 'forbidden' | 'token_expired' | 'invalid_token';
  retry: boolean;
}

export interface RateLimitError extends ApiError {
  retryAfter: number;
  limit: number;
  remaining: number;
  reset: number;
}

export interface NetworkError extends ApiError {
  code: 'NETWORK_ERROR' | 'TIMEOUT' | 'CONNECTION_REFUSED' | 'DNS_ERROR';
  retry: boolean;
  attempt: number;
  maxAttempts: number;
}