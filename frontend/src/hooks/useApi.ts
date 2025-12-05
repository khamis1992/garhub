import { useState, useEffect, useCallback, useRef } from 'react';
import apiClient from '@/services/api';
import type { ApiResponse } from '@/types/api';

interface UseApiOptions {
  immediate?: boolean;
  onSuccess?: (data: any) => void;
  onError?: (error: any) => void;
  retries?: number;
  retryDelay?: number;
  cache?: boolean;
  cacheTTL?: number;
}

interface UseApiState<T> {
  data: T | null;
  loading: boolean;
  error: any;
  called: boolean;
}

interface UseApiReturn<T> extends UseApiState<T> {
  execute: (...args: any[]) => Promise<T | null>;
  reset: () => void;
}

export function useApi<T = any>(
  apiCall: (...args: any[]) => Promise<ApiResponse<T>>,
  options: UseApiOptions = {}
): UseApiReturn<T> {
  const {
    immediate = false,
    onSuccess,
    onError,
    retries = 0,
    retryDelay = 1000,
    cache = false,
    cacheTTL = 300000, // 5 minutes
  } = options;

  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: false,
    error: null,
    called: false,
  });

  const cacheRef = useRef<Map<string, { data: T; timestamp: number }>>(new Map());
  const retryCountRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const generateCacheKey = useCallback((args: any[]) => {
    return JSON.stringify(args);
  }, []);

  const isCacheValid = useCallback((timestamp: number) => {
    return Date.now() - timestamp < cacheTTL;
  }, [cacheTTL]);

  const execute = useCallback(
    async (...args: any[]): Promise<T | null> => {
      // Cancel previous request if it exists
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      // Create new abort controller
      abortControllerRef.current = new AbortController();

      setState(prev => ({ ...prev, loading: true, error: null }));

      try {
        let data: T | null = null;

        // Check cache first
        if (cache) {
          const cacheKey = generateCacheKey(args);
          const cached = cacheRef.current.get(cacheKey);

          if (cached && isCacheValid(cached.timestamp)) {
            data = cached.data;
            setState({
              data,
              loading: false,
              error: null,
              called: true,
            });
            onSuccess?.(data);
            return data;
          }
        }

        // Execute API call
        const response = await apiCall(...args);

        if (response.success && response.data) {
          data = response.data;

          // Update cache
          if (cache) {
            const cacheKey = generateCacheKey(args);
            cacheRef.current.set(cacheKey, {
              data,
              timestamp: Date.now(),
            });
          }

          setState({
            data,
            loading: false,
            error: null,
            called: true,
          });

          retryCountRef.current = 0;
          onSuccess?.(data);
          return data;
        } else {
          throw new Error(response.message || 'API call failed');
        }
      } catch (error: any) {
        // Handle retry logic
        if (retryCountRef.current < retries && error.name !== 'AbortError') {
          retryCountRef.current++;
          setState(prev => ({ ...prev, loading: true }));

          await new Promise(resolve => setTimeout(resolve, retryDelay));
          return execute(...args);
        }

        const errorObj = {
          message: error.message || 'An error occurred',
          code: error.code || 'UNKNOWN_ERROR',
          details: error.details || null,
        };

        setState({
          data: null,
          loading: false,
          error: errorObj,
          called: true,
        });

        onError?.(errorObj);
        return null;
      }
    },
    [apiCall, cache, cacheTTL, generateCacheKey, isCacheValid, onSuccess, onError, retries, retryDelay]
  );

  const reset = useCallback(() => {
    abortControllerRef.current?.abort();
    retryCountRef.current = 0;
    setState({
      data: null,
      loading: false,
      error: null,
      called: false,
    });
  }, []);

  // Execute immediately if requested
  useEffect(() => {
    if (immediate) {
      execute();
    }

    return () => {
      abortControllerRef.current?.abort();
    };
  }, [immediate, execute]);

  return {
    ...state,
    execute,
    reset,
  };
}

// Hook for pagination
export function usePaginatedApi<T = any>(
  apiCall: (page: number, limit: number, ...args: any[]) => Promise<ApiResponse<{ data: T[]; totalCount: number }>>,
  options: UseApiOptions & { initialPage?: number; initialLimit?: number } = {}
) {
  const {
    initialPage = 1,
    initialLimit = 20,
    ...apiOptions
  } = options;

  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);
  const [allData, setAllData] = useState<T[]>([]);

  const {
    data,
    loading,
    error,
    execute,
    reset,
  } = useApi(apiCall, {
    ...apiOptions,
    onSuccess: (responseData) => {
      if (responseData && 'data' in responseData) {
        if (page === 1) {
          setAllData(responseData.data);
        } else {
          setAllData(prev => [...prev, ...responseData.data]);
        }
      }
      apiOptions.onSuccess?.(responseData);
    },
  });

  const loadPage = useCallback((newPage: number, newLimit?: number) => {
    const actualLimit = newLimit || limit;
    setPage(newPage);
    setLimit(actualLimit);
    return execute(newPage, actualLimit);
  }, [execute, limit]);

  const loadMore = useCallback(() => {
    return loadPage(page + 1);
  }, [loadPage, page]);

  const refresh = useCallback(() => {
    setAllData([]);
    return loadPage(1);
  }, [loadPage]);

  const resetPagination = useCallback(() => {
    setAllData([]);
    setPage(1);
    reset();
  }, [reset]);

  const totalCount = data && 'totalCount' in data ? data.totalCount : 0;
  const hasMore = allData.length < totalCount;
  const totalPages = Math.ceil(totalCount / limit);

  return {
    data: allData,
    totalCount,
    currentPage: page,
    totalPages,
    limit,
    loading,
    error,
    hasMore,
    loadPage,
    loadMore,
    refresh,
    resetPagination,
    setLimit,
  };
}

// Hook for file upload
export function useFileUpload(
  uploadCall: (file: File, onProgress?: (progress: number) => void, ...args: any[]) => Promise<ApiResponse<any>>,
  options: UseApiOptions & {}
) {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const {
    data,
    loading,
    error,
    execute,
    reset,
  } = useApi(uploadCall, {
    ...options,
    onSuccess: (responseData) => {
      setProgress(100);
      setUploading(false);
      options.onSuccess?.(responseData);
    },
    onError: (error) => {
      setUploading(false);
      setProgress(0);
      options.onError?.(error);
    },
  });

  const uploadFile = useCallback(
    async (file: File, ...args: any[]) => {
      setProgress(0);
      setUploading(true);

      try {
        return await execute(file, (progress) => {
          setProgress(progress);
        }, ...args);
      } catch (error) {
        setUploading(false);
        setProgress(0);
        throw error;
      }
    },
    [execute]
  );

  const resetUpload = useCallback(() => {
    setProgress(0);
    setUploading(false);
    reset();
  }, [reset]);

  return {
    data,
    progress,
    uploading: uploading || loading,
    error,
    uploadFile,
    resetUpload,
  };
}

// Hook for real-time data
export function useRealtimeData<T = any>(
  channel: string,
  initialData: T | null = null
) {
  const [data, setData] = useState<T | null>(initialData);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<any>(null);

  useEffect(() => {
    // Connect to WebSocket channel
    const connect = async () => {
      try {
        await apiClient.connectWebSocket();
        setConnected(true);

        // Subscribe to channel
        apiClient.subscribeToUpdates(channel, (newData: T) => {
          setData(newData);
          setError(null);
        });
      } catch (err) {
        setError(err);
        setConnected(false);
      }
    };

    connect();

    // Cleanup
    return () => {
      apiClient.unsubscribeFromUpdates(channel);
      // Don't disconnect WebSocket as other components might be using it
    };
  }, [channel]);

  const sendData = useCallback(
    async (message: any) => {
      try {
        return await apiClient.sendWebSocketMessage({
          type: 'data',
          channel,
          payload: message,
          timestamp: Date.now(),
        });
      } catch (err) {
        setError(err);
        throw err;
      }
    },
    [channel]
  );

  return {
    data,
    connected,
    error,
    sendData,
  };
}

// Hook for debounced API calls
export function useDebouncedApi<T = any>(
  apiCall: (...args: any[]) => Promise<ApiResponse<T>>,
  delay: number = 300,
  options: UseApiOptions = {}
) {
  const [debouncedArgs, setDebouncedArgs] = useState<any[]>([]);
  const timeoutRef = useRef<NodeJS.Timeout>();

  const {
    data,
    loading,
    error,
    execute,
    reset,
  } = useApi(apiCall, options);

  const debouncedExecute = useCallback(
    (...args: any[]) => {
      setDebouncedArgs(args);

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        execute(...args);
      }, delay);
    },
    [execute, delay]
  );

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return {
    data,
    loading,
    error,
    execute: debouncedExecute,
    reset,
  };
}