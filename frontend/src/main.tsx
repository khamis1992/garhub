import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from 'react-query';
import { ReactQueryDevtools } from 'react-query/devtools';
import { Toaster } from 'react-hot-toast';

import App from './App';
import { useAuthStore } from './store/authStore';
import { useSettingsStore } from './store/settingsStore';

// Create React Query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 1,
    },
  },
});

// Initialize theme and direction based on persisted settings
const initializeTheme = () => {
  const theme = localStorage.getItem('settings-storage') ?
    JSON.parse(localStorage.getItem('settings-storage')!).state?.theme : 'light';
  const language = localStorage.getItem('settings-storage') ?
    JSON.parse(localStorage.getItem('settings-storage')!).state?.language : 'en';
  const direction = language === 'ar' ? 'rtl' : 'ltr';

  // Apply theme
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }

  // Apply language and direction
  document.documentElement.lang = language;
  document.documentElement.dir = direction;
  document.documentElement.setAttribute('data-theme', theme);

  // Apply other preferences
  const settings = localStorage.getItem('settings-storage') ?
    JSON.parse(localStorage.getItem('settings-storage')!).state : {};

  if (settings.compactMode) {
    document.documentElement.classList.add('compact-mode');
  }

  if (!settings.enableAnimations) {
    document.documentElement.classList.add('no-animations');
  }

  if (settings.reduceMotion) {
    document.documentElement.classList.add('reduce-motion');
  }

  if (settings.highContrast) {
    document.documentElement.classList.add('high-contrast');
  }

  if (settings.largeText) {
    document.documentElement.classList.add('large-text');
  }
};

// Initialize application
initializeTheme();

// Create root element
const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);

// App component with providers
const AppWithProviders = () => {
  // Initialize auth state
  const initialize = useAuthStore((state) => state.initialize);

  React.useEffect(() => {
    initialize();
  }, [initialize]);

  return (
    <ReactQueryDevtools initialIsOpen={false}>
      <App />
    </ReactQueryDevtools>
  );
};

// Render the application
root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppWithProviders />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 5000,
            style: {
              background: '#363636',
              color: '#fff',
            },
            success: {
              duration: 3000,
              iconTheme: {
                primary: '#4ade80',
                secondary: '#fff',
              },
            },
            error: {
              duration: 5000,
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fff',
              },
            },
          }}
        />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);

// Performance monitoring
if (process.env.NODE_ENV === 'development') {
  // Report web vitals
  import('web-vitals').then(({ getCLS, getFID, getFCP, getLCP, getTTFB }) => {
    getCLS(console.log);
    getFID(console.log);
    getFCP(console.log);
    getLCP(console.log);
    getTTFB(console.log);
  });

  // Enable React DevTools
  if (typeof window !== 'undefined') {
    (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__?.onCommitFiberRoot;
  }
}

// Service Worker registration for PWA
if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        console.log('SW registered: ', registration);
      })
      .catch((registrationError) => {
        console.log('SW registration failed: ', registrationError);
      });
  });
}

// Error boundary for unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled promise rejection:', event.reason);

  // In production, you might want to send this to an error reporting service
  if (process.env.NODE_ENV === 'production') {
    // Example: sendErrorToService(event.reason);
  }
});

// Error boundary for uncaught errors
window.addEventListener('error', (event) => {
  console.error('Uncaught error:', event.error);

  // In production, you might want to send this to an error reporting service
  if (process.env.NODE_ENV === 'production') {
    // Example: sendErrorToService(event.error);
  }
});