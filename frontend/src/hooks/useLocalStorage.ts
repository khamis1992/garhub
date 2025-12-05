import { useState, useEffect, useCallback } from 'react';

interface UseLocalStorageOptions<T> {
  serializer?: {
    read: (value: string) => T;
    write: (value: T) => string;
  };
  onError?: (error: Error) => void;
}

interface UseLocalStorageReturn<T> {
  value: T;
  setValue: (value: T | ((prev: T) => T)) => void;
  removeValue: () => void;
  loading: boolean;
  error: Error | null;
}

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  options: UseLocalStorageOptions<T> = {}
): UseLocalStorageReturn<T> {
  const {
    serializer = {
      read: (value: string) => {
        try {
          return JSON.parse(value);
        } catch {
          return value as T;
        }
      },
      write: (value: T) => JSON.stringify(value),
    },
    onError,
  } = options;

  const [value, setValueState] = useState<T>(initialValue);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Read value from localStorage
  useEffect(() => {
    try {
      if (typeof window === 'undefined') {
        setLoading(false);
        return;
      }

      const item = window.localStorage.getItem(key);

      if (item !== null) {
        const parsedValue = serializer.read(item);
        setValueState(parsedValue);
      } else {
        setValueState(initialValue);
      }

      setLoading(false);
      setError(null);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to read from localStorage');
      setError(error);
      setLoading(false);
      onError?.(error);
    }
  }, [key, initialValue, serializer, onError]);

  // Write value to localStorage
  const setValue = useCallback(
    (newValue: T | ((prev: T) => T)) => {
      try {
        if (typeof window === 'undefined') {
          return;
        }

        const valueToStore = newValue instanceof Function ? newValue(value) : newValue;
        const serializedValue = serializer.write(valueToStore);

        window.localStorage.setItem(key, serializedValue);
        setValueState(valueToStore);
        setError(null);
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to write to localStorage');
        setError(error);
        onError?.(error);
      }
    },
    [key, value, serializer, onError]
  );

  // Remove value from localStorage
  const removeValue = useCallback(() => {
    try {
      if (typeof window === 'undefined') {
        return;
      }

      window.localStorage.removeItem(key);
      setValueState(initialValue);
      setError(null);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to remove from localStorage');
      setError(error);
      onError?.(error);
    }
  }, [key, initialValue, onError]);

  return {
    value,
    setValue,
    removeValue,
    loading,
    error,
  };
}

// Hook for managing array in localStorage
export function useLocalStorageArray<T>(
  key: string,
  initialArray: T[] = [],
  options: UseLocalStorageOptions<T[]> = {}
) {
  const { value, setValue, removeValue, loading, error } = useLocalStorage<T[]>(
    key,
    initialArray,
    options
  );

  const addItem = useCallback(
    (item: T) => {
      setValue((prev) => {
        const exists = prev.some((existingItem) => {
          if (typeof item === 'object' && item !== null && 'id' in item) {
            return existingItem.id === item.id;
          }
          return existingItem === item;
        });

        if (!exists) {
          return [...prev, item];
        }

        return prev;
      });
    },
    [setValue]
  );

  const removeItem = useCallback(
    (itemOrIndex: T | number | ((item: T, index: number) => boolean)) => {
      setValue((prev) => {
        if (typeof itemOrIndex === 'number') {
          return prev.filter((_, index) => index !== itemOrIndex);
        }

        if (typeof itemOrIndex === 'function') {
          return prev.filter(itemOrIndex);
        }

        return prev.filter((existingItem) => {
          if (typeof itemOrIndex === 'object' && itemOrIndex !== null && 'id' in itemOrIndex) {
            return existingItem.id !== itemOrIndex.id;
          }
          return existingItem !== itemOrIndex;
        });
      });
    },
    [setValue]
  );

  const toggleItem = useCallback(
    (item: T) => {
      setValue((prev) => {
        const exists = prev.some((existingItem) => {
          if (typeof item === 'object' && item !== null && 'id' in item) {
            return existingItem.id === item.id;
          }
          return existingItem === item;
        });

        if (exists) {
          return prev.filter((existingItem) => {
            if (typeof item === 'object' && item !== null && 'id' in item) {
              return existingItem.id !== item.id;
            }
            return existingItem !== item;
          });
        } else {
          return [...prev, item];
        }
      });
    },
    [setValue]
  );

  const updateItem = useCallback(
    (itemOrIndex: T | number, updates: Partial<T>) => {
      setValue((prev) => {
        return prev.map((existingItem, index) => {
          if (typeof itemOrIndex === 'number') {
            return index === itemOrIndex ? { ...existingItem, ...updates } : existingItem;
          }

          if (typeof itemOrIndex === 'object' && itemOrIndex !== null && 'id' in itemOrIndex) {
            return existingItem.id === itemOrIndex.id
              ? { ...existingItem, ...updates }
              : existingItem;
          }

          return existingItem === itemOrIndex ? { ...existingItem, ...updates } : existingItem;
        });
      });
    },
    [setValue]
  );

  const clearArray = useCallback(() => {
    setValue([]);
  }, [setValue]);

  return {
    value,
    addItem,
    removeItem,
    toggleItem,
    updateItem,
    clearArray,
    setValue,
    removeValue,
    loading,
    error,
  };
}

// Hook for managing object in localStorage
export function useLocalStorageObject<T extends Record<string, any>>(
  key: string,
  initialObject: T = {} as T,
  options: UseLocalStorageOptions<T> = {}
) {
  const { value, setValue, removeValue, loading, error } = useLocalStorage<T>(
    key,
    initialObject,
    options
  );

  const setProperty = useCallback(
    (property: keyof T, propertyValue: T[keyof T]) => {
      setValue((prev) => ({
        ...prev,
        [property]: propertyValue,
      }));
    },
    [setValue]
  );

  const removeProperty = useCallback(
    (property: keyof T) => {
      setValue((prev) => {
        const { [property]: removed, ...rest } = prev;
        return rest as T;
      });
    },
    [setValue]
  );

  const updateProperties = useCallback(
    (updates: Partial<T>) => {
      setValue((prev) => ({
        ...prev,
        ...updates,
      }));
    },
    [setValue]
  );

  const clearObject = useCallback(() => {
    setValue({} as T);
  }, [setValue]);

  return {
    value,
    setProperty,
    removeProperty,
    updateProperties,
    clearObject,
    setValue,
    removeValue,
    loading,
    error,
  };
}

// Hook for managing recent items
export function useRecentItems<T extends { id: string }>(
  key: string,
  maxSize: number = 10,
  options: UseLocalStorageOptions<T[]> = {}
) {
  const { value, addItem, removeItem, clearArray, loading, error } = useLocalStorageArray<T>(
    key,
    [],
    options
  );

  const addToRecent = useCallback(
    (item: T) => {
      setValue((prev) => {
        // Remove if already exists
        const filtered = prev.filter((existingItem) => existingItem.id !== item.id);
        // Add to beginning
        const updated = [item, ...filtered].slice(0, maxSize);
        return updated;
      });
    },
    [maxSize]
  );

  const removeFromRecent = useCallback(
    (itemId: string) => {
      removeItem((item) => item.id === itemId);
    },
    [removeItem]
  );

  const clearRecent = useCallback(() => {
    clearArray();
  }, [clearArray]);

  return {
    recentItems: value,
    addToRecent,
    removeFromRecent,
    clearRecent,
    loading,
    error,
  };
}

// Hook for managing search history
export function useSearchHistory(
  key: string = 'search_history',
  maxSize: number = 10,
  options: UseLocalStorageOptions<string[]> = {}
) {
  const { value, addItem, removeItem, clearArray, loading, error } = useLocalStorageArray<string>(
    key,
    [],
    options
  );

  const addToHistory = useCallback(
    (query: string) => {
      if (!query.trim()) return;

      setValue((prev) => {
        // Remove if already exists
        const filtered = prev.filter((existingQuery) => existingQuery !== query);
        // Add to beginning
        const updated = [query, ...filtered].slice(0, maxSize);
        return updated;
      });
    },
    [maxSize]
  );

  const removeFromHistory = useCallback(
    (query: string) => {
      removeItem((existingQuery) => existingQuery === query);
    },
    [removeItem]
  );

  const clearHistory = useCallback(() => {
    clearArray();
  }, [clearArray]);

  return {
    searchHistory: value,
    addToHistory,
    removeFromHistory,
    clearHistory,
    loading,
    error,
  };
}

// Hook for managing user preferences
export function useUserPreferences<T extends Record<string, any>>(
  key: string = 'user_preferences',
  defaults: T = {} as T,
  options: UseLocalStorageOptions<T> = {}
) {
  const { value, setProperty, removeProperty, updateProperties, loading, error } = useLocalStorageObject<T>(
    key,
    defaults,
    options
  );

  const setPreference = useCallback(
    (preference: keyof T, preferenceValue: T[keyof T]) => {
      setProperty(preference, preferenceValue);
    },
    [setProperty]
  );

  const removePreference = useCallback(
    (preference: keyof T) => {
      removeProperty(preference);
    },
    [removeProperty]
  );

  const updatePreferences = useCallback(
    (updates: Partial<T>) => {
      updateProperties(updates);
    },
    [updateProperties]
  );

  const resetPreferences = useCallback(() => {
    setValue(defaults);
  }, [setValue, defaults]);

  return {
    preferences: value,
    setPreference,
    removePreference,
    updatePreferences,
    resetPreferences,
    loading,
    error,
  };
}