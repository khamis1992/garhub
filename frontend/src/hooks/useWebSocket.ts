import { useState, useEffect, useCallback, useRef } from 'react';
import apiClient from '@/services/api';

interface WebSocketMessage {
  type: string;
  payload: any;
  id?: string;
  timestamp: number;
  channel?: string;
}

interface WebSocketState {
  connected: boolean;
  connecting: boolean;
  error: string | null;
  reconnectAttempts: number;
}

interface UseWebSocketOptions {
  autoConnect?: boolean;
  reconnectAttempts?: number;
  reconnectDelay?: number;
  heartbeatInterval?: number;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: any) => void;
  onMessage?: (message: WebSocketMessage) => void;
}

interface UseWebSocketReturn {
  connected: boolean;
  connecting: boolean;
  error: string | null;
  reconnectAttempts: number;
  connect: () => Promise<void>;
  disconnect: () => void;
  send: (message: WebSocketMessage) => Promise<any>;
  subscribe: (channel: string, callback: (data: any) => void) => void;
  unsubscribe: (channel: string) => void;
  getConnectionState: () => string;
}

export function useWebSocket(options: UseWebSocketOptions = {}): UseWebSocketReturn {
  const {
    autoConnect = true,
    reconnectAttempts = 5,
    reconnectDelay = 3000,
    heartbeatInterval = 30000,
    onConnect,
    onDisconnect,
    onError,
    onMessage,
  } = options;

  const [state, setState] = useState<WebSocketState>({
    connected: false,
    connecting: false,
    error: null,
    reconnectAttempts: 0,
  });

  const subscriptions = useRef<Map<string, Set<(data: any) => void>>>(new Map());
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(async () => {
    if (state.connected || state.connecting) {
      return;
    }

    setState(prev => ({ ...prev, connecting: true, error: null }));

    try {
      await apiClient.connectWebSocket();

      setState(prev => ({
        ...prev,
        connected: true,
        connecting: false,
        error: null,
        reconnectAttempts: 0,
      }));

      onConnect?.();

      // Start heartbeat
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
      }

      heartbeatIntervalRef.current = setInterval(() => {
        if (apiClient.isWebSocketConnected()) {
          apiClient.sendWebSocketMessage({
            type: 'ping',
            payload: {},
            timestamp: Date.now(),
          }).catch((error) => {
            console.error('Heartbeat failed:', error);
          });
        }
      }, heartbeatInterval);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Connection failed';

      setState(prev => ({
        ...prev,
        connected: false,
        connecting: false,
        error: errorMessage,
        reconnectAttempts: prev.reconnectAttempts + 1,
      }));

      onError?.(error);

      // Auto-reconnect
      if (state.reconnectAttempts < reconnectAttempts) {
        setTimeout(() => {
          connect();
        }, reconnectDelay);
      }
    }
  }, [state.connected, state.connecting, state.reconnectAttempts, onConnect, onError, reconnectAttempts, reconnectDelay, heartbeatInterval]);

  const disconnect = useCallback(() => {
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }

    apiClient.disconnectWebSocket();

    setState({
      connected: false,
      connecting: false,
      error: null,
      reconnectAttempts: 0,
    });

    onDisconnect?.();
  }, [onDisconnect]);

  const send = useCallback(async (message: WebSocketMessage): Promise<any> => {
    if (!state.connected) {
      throw new Error('WebSocket is not connected');
    }

    try {
      return await apiClient.sendWebSocketMessage(message);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Send failed';

      setState(prev => ({
        ...prev,
        error: errorMessage,
      }));

      onError?.(error);
      throw error;
    }
  }, [state.connected, onError]);

  const subscribe = useCallback((channel: string, callback: (data: any) => void) => {
    if (!subscriptions.current.has(channel)) {
      subscriptions.current.set(channel, new Set());
    }

    subscriptions.current.get(channel)?.add(callback);

    // Subscribe to channel via WebSocket
    if (state.connected) {
      apiClient.subscribeToUpdates(channel, callback);
    }

    // Return unsubscribe function
    return () => {
      const channelCallbacks = subscriptions.current.get(channel);
      if (channelCallbacks) {
        channelCallbacks.delete(callback);
        if (channelCallbacks.size === 0) {
          subscriptions.current.delete(channel);
        }
      }

      if (state.connected) {
        apiClient.unsubscribeFromUpdates(channel);
      }
    };
  }, [state.connected]);

  const unsubscribe = useCallback((channel: string) => {
    const channelCallbacks = subscriptions.current.get(channel);
    if (channelCallbacks) {
      channelCallbacks.clear();
    }
    subscriptions.current.delete(channel);

    if (state.connected) {
      apiClient.unsubscribeFromUpdates(channel);
    }
  }, [state.connected]);

  const getConnectionState = useCallback(() => {
    return apiClient.getWebSocketState();
  }, []);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  // Handle global WebSocket messages
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      try {
        const message: WebSocketMessage = JSON.parse(event.data);

        // Call global message handler
        onMessage?.(message);

        // Route message to channel subscribers
        if (message.channel && subscriptions.current.has(message.channel)) {
          const channelCallbacks = subscriptions.current.get(message.channel);
          if (channelCallbacks) {
            channelCallbacks.forEach(callback => {
              try {
                callback(message.payload);
              } catch (error) {
                console.error('Error in WebSocket callback:', error);
              }
            });
          }
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    // Note: This is a simplified approach. In a real implementation,
    // you'd need to properly hook into the WebSocket instance's message handler
  }, [onMessage]);

  return {
    connected: state.connected,
    connecting: state.connecting,
    error: state.error,
    reconnectAttempts: state.reconnectAttempts,
    connect,
    disconnect,
    send,
    subscribe,
    unsubscribe,
    getConnectionState,
  };
}

// Hook for real-time inventory updates
export function useInventoryUpdates(dealerId?: string) {
  const [inventoryUpdates, setInventoryUpdates] = useState<any[]>([]);
  const channel = dealerId ? `inventory_dealer_${dealerId}` : 'inventory_global';

  const { connected, subscribe, unsubscribe } = useWebSocket({
    autoConnect: true,
    onMessage: (message) => {
      if (message.type === 'inventory_update' && message.channel === channel) {
        setInventoryUpdates(prev => [message.payload, ...prev].slice(0, 100)); // Keep last 100 updates
      }
    },
  });

  useEffect(() => {
    if (connected) {
      const unsubscribeFn = subscribe(channel, (data) => {
        setInventoryUpdates(prev => [data, ...prev].slice(0, 100));
      });

      return () => {
        unsubscribeFn();
      };
    }
  }, [connected, channel, subscribe]);

  const clearUpdates = useCallback(() => {
    setInventoryUpdates([]);
  }, []);

  return {
    inventoryUpdates,
    connected,
    clearUpdates,
  };
}

// Hook for real-time notifications
export function useNotifications(userId?: string) {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const channel = userId ? `notifications_user_${userId}` : 'notifications_global';

  const { connected, send, subscribe, unsubscribe } = useWebSocket({
    autoConnect: true,
    onMessage: (message) => {
      if (message.type === 'notification' && message.channel === channel) {
        const notification = message.payload;
        setNotifications(prev => [notification, ...prev]);

        if (!notification.read) {
          setUnreadCount(prev => prev + 1);
        }

        // Show browser notification if permission is granted
        if (Notification.permission === 'granted' && !document.hidden) {
          new Notification(notification.title, {
            body: notification.message,
            icon: '/favicon.ico',
            tag: notification.id,
          });
        }
      }
    },
  });

  useEffect(() => {
    if (connected) {
      const unsubscribeFn = subscribe(channel, (data) => {
        setNotifications(prev => [data, ...prev]);
        if (!data.read) {
          setUnreadCount(prev => prev + 1);
        }
      });

      return () => {
        unsubscribeFn();
      };
    }
  }, [connected, channel, subscribe]);

  const markAsRead = useCallback(async (notificationId: string) => {
    try {
      await send({
        type: 'mark_notification_read',
        payload: { notificationId },
        timestamp: Date.now(),
      });

      setNotifications(prev =>
        prev.map(notification =>
          notification.id === notificationId
            ? { ...notification, read: true }
            : notification
        )
      );

      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  }, [send]);

  const markAllAsRead = useCallback(async () => {
    try {
      await send({
        type: 'mark_all_notifications_read',
        payload: {},
        timestamp: Date.now(),
      });

      setNotifications(prev =>
        prev.map(notification => ({ ...notification, read: true }))
      );

      setUnreadCount(0);
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  }, [send]);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  return {
    notifications,
    unreadCount,
    connected,
    markAsRead,
    markAllAsRead,
    clearNotifications,
  };
}

// Hook for real-time order updates
export function useOrderUpdates(userId?: string) {
  const [orderUpdates, setOrderUpdates] = useState<any[]>([]);
  const channel = userId ? `orders_user_${userId}` : 'orders_global';

  const { connected, subscribe, unsubscribe } = useWebSocket({
    autoConnect: true,
    onMessage: (message) => {
      if (message.type === 'order_update' && message.channel === channel) {
        setOrderUpdates(prev => [message.payload, ...prev].slice(0, 50)); // Keep last 50 updates
      }
    },
  });

  useEffect(() => {
    if (connected) {
      const unsubscribeFn = subscribe(channel, (data) => {
        setOrderUpdates(prev => [data, ...prev].slice(0, 50));
      });

      return () => {
        unsubscribeFn();
      };
    }
  }, [connected, channel, subscribe]);

  const clearUpdates = useCallback(() => {
    setOrderUpdates([]);
  }, []);

  return {
    orderUpdates,
    connected,
    clearUpdates,
  };
}

// Hook for real-time price updates
export function usePriceUpdates(partIds: string[] = []) {
  const [priceUpdates, setPriceUpdates] = useState<Record<string, any>>({});

  const { connected, send, subscribe, unsubscribe } = useWebSocket({
    autoConnect: true,
    onMessage: (message) => {
      if (message.type === 'price_update') {
        const { partId, price, oldPrice } = message.payload;

        if (partIds.includes(partId)) {
          setPriceUpdates(prev => ({
            ...prev,
            [partId]: {
              price,
              oldPrice,
              timestamp: Date.now(),
            },
          }));
        }
      }
    },
  });

  useEffect(() => {
    if (connected && partIds.length > 0) {
      // Subscribe to price updates for specific parts
      const unsubscribeFn = subscribe('price_updates', (data) => {
        if (partIds.includes(data.partId)) {
          setPriceUpdates(prev => ({
            ...prev,
            [data.partId]: {
              price: data.price,
              oldPrice: data.oldPrice,
              timestamp: Date.now(),
            },
          }));
        }
      });

      // Register interest in these parts
      send({
        type: 'subscribe_price_updates',
        payload: { partIds },
        timestamp: Date.now(),
      });

      return () => {
        unsubscribeFn();
        send({
          type: 'unsubscribe_price_updates',
          payload: { partIds },
          timestamp: Date.now(),
        });
      };
    }
  }, [connected, partIds, send, subscribe]);

  const getPriceUpdate = useCallback((partId: string) => {
    return priceUpdates[partId] || null;
  }, [priceUpdates]);

  const clearPriceUpdate = useCallback((partId: string) => {
    setPriceUpdates(prev => {
      const { [partId]: removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const clearAllPriceUpdates = useCallback(() => {
    setPriceUpdates({});
  }, []);

  return {
    priceUpdates,
    getPriceUpdate,
    connected,
    clearPriceUpdate,
    clearAllPriceUpdates,
  };
}