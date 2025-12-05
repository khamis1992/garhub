import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Theme, Language, Currency, DateFormat, TimeFormat } from '@/types';

interface SettingsStore {
  // UI Settings
  theme: Theme;
  language: Language;
  direction: 'ltr' | 'rtl';

  // Regional Settings
  currency: Currency;
  timezone: string;
  dateFormat: DateFormat;
  timeFormat: TimeFormat;

  // User Preferences
  pageSize: number;
  autoSave: boolean;
  notifications: boolean;
  soundEffects: boolean;
  compactMode: boolean;
  showTooltips: boolean;

  // Performance Settings
  enableAnimations: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
  largeText: boolean;

  // Privacy Settings
  analyticsEnabled: boolean;
  crashReporting: boolean;
  personalizeContent: boolean;

  // Actions
  setTheme: (theme: Theme) => void;
  setLanguage: (language: Language) => void;
  setCurrency: (currency: Currency) => void;
  setTimezone: (timezone: string) => void;
  setDateFormat: (dateFormat: DateFormat) => void;
  setTimeFormat: (timeFormat: TimeFormat) => void;
  setPageSize: (pageSize: number) => void;
  setAutoSave: (autoSave: boolean) => void;
  setNotifications: (notifications: boolean) => void;
  setSoundEffects: (soundEffects: boolean) => void;
  setCompactMode: (compactMode: boolean) => void;
  setShowTooltips: (showTooltips: boolean) => void;
  setEnableAnimations: (enableAnimations: boolean) => void;
  setReduceMotion: (reduceMotion: boolean) => void;
  setHighContrast: (highContrast: boolean) => void;
  setLargeText: (largeText: boolean) => void;
  setAnalyticsEnabled: (analyticsEnabled: boolean) => void;
  setCrashReporting: (crashReporting: boolean) => void;
  setPersonalizeContent: (personalizeContent: boolean) => void;
  resetSettings: () => void;
  exportSettings: () => string;
  importSettings: (settingsJson: string) => void;
}

const defaultSettings: Omit<SettingsStore, 'setTheme' | 'setLanguage' | 'setCurrency' | 'setTimezone' | 'setDateFormat' | 'setTimeFormat' | 'setPageSize' | 'setAutoSave' | 'setNotifications' | 'setSoundEffects' | 'setCompactMode' | 'setShowTooltips' | 'setEnableAnimations' | 'setReduceMotion' | 'setHighContrast' | 'setLargeText' | 'setAnalyticsEnabled' | 'setCrashReporting' | 'setPersonalizeContent' | 'resetSettings' | 'exportSettings' | 'importSettings'> = {
  // UI Settings
  theme: 'light',
  language: 'en',
  direction: 'ltr',

  // Regional Settings
  currency: 'USD',
  timezone: 'UTC',
  dateFormat: 'MM/DD/YYYY',
  timeFormat: '12h',

  // User Preferences
  pageSize: 20,
  autoSave: true,
  notifications: true,
  soundEffects: false,
  compactMode: false,
  showTooltips: true,

  // Performance Settings
  enableAnimations: true,
  reduceMotion: false,
  highContrast: false,
  largeText: false,

  // Privacy Settings
  analyticsEnabled: true,
  crashReporting: true,
  personalizeContent: true,
};

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      ...defaultSettings,

      // UI Settings
      setTheme: (theme: Theme) => {
        set({ theme });
        // Apply theme to document
        if (typeof window !== 'undefined') {
          document.documentElement.setAttribute('data-theme', theme);
          if (theme === 'dark') {
            document.documentElement.classList.add('dark');
          } else {
            document.documentElement.classList.remove('dark');
          }
        }
      },

      setLanguage: (language: Language) => {
        const direction = language === 'ar' ? 'rtl' : 'ltr';
        set({ language, direction });

        // Apply language and direction to document
        if (typeof window !== 'undefined') {
          document.documentElement.lang = language;
          document.documentElement.dir = direction;
        }
      },

      setCurrency: (currency: Currency) => {
        set({ currency });
      },

      setTimezone: (timezone: string) => {
        set({ timezone });
      },

      setDateFormat: (dateFormat: DateFormat) => {
        set({ dateFormat });
      },

      setTimeFormat: (timeFormat: TimeFormat) => {
        set({ timeFormat });
      },

      // User Preferences
      setPageSize: (pageSize: number) => {
        set({ pageSize });
      },

      setAutoSave: (autoSave: boolean) => {
        set({ autoSave });
      },

      setNotifications: (notifications: boolean) => {
        set({ notifications });

        // Request notification permission if enabling
        if (notifications && typeof window !== 'undefined' && 'Notification' in window) {
          if (Notification.permission === 'default') {
            Notification.requestPermission();
          }
        }
      },

      setSoundEffects: (soundEffects: boolean) => {
        set({ soundEffects });
      },

      setCompactMode: (compactMode: boolean) => {
        set({ compactMode });

        // Apply compact mode to document
        if (typeof window !== 'undefined') {
          if (compactMode) {
            document.documentElement.classList.add('compact-mode');
          } else {
            document.documentElement.classList.remove('compact-mode');
          }
        }
      },

      setShowTooltips: (showTooltips: boolean) => {
        set({ showTooltips });
      },

      // Performance Settings
      setEnableAnimations: (enableAnimations: boolean) => {
        set({ enableAnimations });

        // Apply animation preference to document
        if (typeof window !== 'undefined') {
          if (!enableAnimations) {
            document.documentElement.classList.add('no-animations');
          } else {
            document.documentElement.classList.remove('no-animations');
          }
        }
      },

      setReduceMotion: (reduceMotion: boolean) => {
        set({ reduceMotion });

        // Apply reduced motion preference to document
        if (typeof window !== 'undefined') {
          if (reduceMotion) {
            document.documentElement.classList.add('reduce-motion');
          } else {
            document.documentElement.classList.remove('reduce-motion');
          }
        }
      },

      setHighContrast: (highContrast: boolean) => {
        set({ highContrast });

        // Apply high contrast preference to document
        if (typeof window !== 'undefined') {
          if (highContrast) {
            document.documentElement.classList.add('high-contrast');
          } else {
            document.documentElement.classList.remove('high-contrast');
          }
        }
      },

      setLargeText: (largeText: boolean) => {
        set({ largeText });

        // Apply large text preference to document
        if (typeof window !== 'undefined') {
          if (largeText) {
            document.documentElement.classList.add('large-text');
          } else {
            document.documentElement.classList.remove('large-text');
          }
        }
      },

      // Privacy Settings
      setAnalyticsEnabled: (analyticsEnabled: boolean) => {
        set({ analyticsEnabled });
      },

      setCrashReporting: (crashReporting: boolean) => {
        set({ crashReporting });
      },

      setPersonalizeContent: (personalizeContent: boolean) => {
        set({ personalizeContent });
      },

      // Reset all settings to defaults
      resetSettings: () => {
        set(defaultSettings);

        // Apply default settings to document
        if (typeof window !== 'undefined') {
          document.documentElement.setAttribute('data-theme', defaultSettings.theme);
          document.documentElement.lang = defaultSettings.language;
          document.documentElement.dir = defaultSettings.direction;

          if (defaultSettings.theme === 'dark') {
            document.documentElement.classList.add('dark');
          } else {
            document.documentElement.classList.remove('dark');
          }

          if (defaultSettings.compactMode) {
            document.documentElement.classList.add('compact-mode');
          } else {
            document.documentElement.classList.remove('compact-mode');
          }

          if (!defaultSettings.enableAnimations) {
            document.documentElement.classList.add('no-animations');
          } else {
            document.documentElement.classList.remove('no-animations');
          }

          if (defaultSettings.reduceMotion) {
            document.documentElement.classList.add('reduce-motion');
          } else {
            document.documentElement.classList.remove('reduce-motion');
          }

          if (defaultSettings.highContrast) {
            document.documentElement.classList.add('high-contrast');
          } else {
            document.documentElement.classList.remove('high-contrast');
          }

          if (defaultSettings.largeText) {
            document.documentElement.classList.add('large-text');
          } else {
            document.documentElement.classList.remove('large-text');
          }
        }
      },

      // Export settings as JSON
      exportSettings: () => {
        const currentState = get();
        const settingsToExport = {
          theme: currentState.theme,
          language: currentState.language,
          currency: currentState.currency,
          timezone: currentState.timezone,
          dateFormat: currentState.dateFormat,
          timeFormat: currentState.timeFormat,
          pageSize: currentState.pageSize,
          autoSave: currentState.autoSave,
          notifications: currentState.notifications,
          soundEffects: currentState.soundEffects,
          compactMode: currentState.compactMode,
          showTooltips: currentState.showTooltips,
          enableAnimations: currentState.enableAnimations,
          reduceMotion: currentState.reduceMotion,
          highContrast: currentState.highContrast,
          largeText: currentState.largeText,
          analyticsEnabled: currentState.analyticsEnabled,
          crashReporting: currentState.crashReporting,
          personalizeContent: currentState.personalizeContent,
        };

        return JSON.stringify(settingsToExport, null, 2);
      },

      // Import settings from JSON
      importSettings: (settingsJson: string) => {
        try {
          const importedSettings = JSON.parse(settingsJson);

          // Validate imported settings
          const validSettings = {
            theme: ['light', 'dark', 'auto'].includes(importedSettings.theme) ? importedSettings.theme : defaultSettings.theme,
            language: ['en', 'ar'].includes(importedSettings.language) ? importedSettings.language : defaultSettings.language,
            currency: importedSettings.currency || defaultSettings.currency,
            timezone: importedSettings.timezone || defaultSettings.timezone,
            dateFormat: importedSettings.dateFormat || defaultSettings.dateFormat,
            timeFormat: importedSettings.timeFormat || defaultSettings.timeFormat,
            pageSize: typeof importedSettings.pageSize === 'number' && importedSettings.pageSize > 0 ? importedSettings.pageSize : defaultSettings.pageSize,
            autoSave: typeof importedSettings.autoSave === 'boolean' ? importedSettings.autoSave : defaultSettings.autoSave,
            notifications: typeof importedSettings.notifications === 'boolean' ? importedSettings.notifications : defaultSettings.notifications,
            soundEffects: typeof importedSettings.soundEffects === 'boolean' ? importedSettings.soundEffects : defaultSettings.soundEffects,
            compactMode: typeof importedSettings.compactMode === 'boolean' ? importedSettings.compactMode : defaultSettings.compactMode,
            showTooltips: typeof importedSettings.showTooltips === 'boolean' ? importedSettings.showTooltips : defaultSettings.showTooltips,
            enableAnimations: typeof importedSettings.enableAnimations === 'boolean' ? importedSettings.enableAnimations : defaultSettings.enableAnimations,
            reduceMotion: typeof importedSettings.reduceMotion === 'boolean' ? importedSettings.reduceMotion : defaultSettings.reduceMotion,
            highContrast: typeof importedSettings.highContrast === 'boolean' ? importedSettings.highContrast : defaultSettings.highContrast,
            largeText: typeof importedSettings.largeText === 'boolean' ? importedSettings.largeText : defaultSettings.largeText,
            analyticsEnabled: typeof importedSettings.analyticsEnabled === 'boolean' ? importedSettings.analyticsEnabled : defaultSettings.analyticsEnabled,
            crashReporting: typeof importedSettings.crashReporting === 'boolean' ? importedSettings.crashReporting : defaultSettings.crashReporting,
            personalizeContent: typeof importedSettings.personalizeContent === 'boolean' ? importedSettings.personalizeContent : defaultSettings.personalizeContent,
          };

          // Apply imported settings
          set(validSettings);

          // Apply settings to document
          if (typeof window !== 'undefined') {
            document.documentElement.setAttribute('data-theme', validSettings.theme);
            document.documentElement.lang = validSettings.language;
            document.documentElement.dir = validSettings.language === 'ar' ? 'rtl' : 'ltr';

            if (validSettings.theme === 'dark') {
              document.documentElement.classList.add('dark');
            } else {
              document.documentElement.classList.remove('dark');
            }

            if (validSettings.compactMode) {
              document.documentElement.classList.add('compact-mode');
            } else {
              document.documentElement.classList.remove('compact-mode');
            }

            if (!validSettings.enableAnimations) {
              document.documentElement.classList.add('no-animations');
            } else {
              document.documentElement.classList.remove('no-animations');
            }

            if (validSettings.reduceMotion) {
              document.documentElement.classList.add('reduce-motion');
            } else {
              document.documentElement.classList.remove('reduce-motion');
            }

            if (validSettings.highContrast) {
              document.documentElement.classList.add('high-contrast');
            } else {
              document.documentElement.classList.remove('high-contrast');
            }

            if (validSettings.largeText) {
              document.documentElement.classList.add('large-text');
            } else {
              document.documentElement.classList.remove('large-text');
            }
          }
        } catch (error) {
          console.error('Failed to import settings:', error);
          throw new Error('Invalid settings file');
        }
      },
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

// Selectors
export const useTheme = () => useSettingsStore((state) => state.theme);
export const useLanguage = () => useSettingsStore((state) => state.language);
export const useDirection = () => useSettingsStore((state) => state.direction);
export const useCurrency = () => useSettingsStore((state) => state.currency);
export const useTimezone = () => useSettingsStore((state) => state.timezone);
export const usePageSize = () => useSettingsStore((state) => state.pageSize);
export const useNotifications = () => useSettingsStore((state) => state.notifications);
export const useCompactMode = () => useSettingsStore((state) => state.compactMode);
export const useEnableAnimations = () => useSettingsStore((state) => state.enableAnimations);
export const useReduceMotion = () => useSettingsStore((state) => state.reduceMotion);
export const useHighContrast = () => useSettingsStore((state) => state.highContrast);
export const useLargeText = () => useSettingsStore((state) => state.largeText);
export const useAnalyticsEnabled = () => useSettingsStore((state) => state.analyticsEnabled);

// Action hooks
export const useSettingsActions = () => useSettingsStore((state) => ({
  setTheme: state.setTheme,
  setLanguage: state.setLanguage,
  setCurrency: state.setCurrency,
  setTimezone: state.setTimezone,
  setDateFormat: state.setDateFormat,
  setTimeFormat: state.setTimeFormat,
  setPageSize: state.setPageSize,
  setAutoSave: state.setAutoSave,
  setNotifications: state.setNotifications,
  setSoundEffects: state.setSoundEffects,
  setCompactMode: state.setCompactMode,
  setShowTooltips: state.setShowTooltips,
  setEnableAnimations: state.setEnableAnimations,
  setReduceMotion: state.setReduceMotion,
  setHighContrast: state.setHighContrast,
  setLargeText: state.setLargeText,
  setAnalyticsEnabled: state.setAnalyticsEnabled,
  setCrashReporting: state.setCrashReporting,
  setPersonalizeContent: state.setPersonalizeContent,
  resetSettings: state.resetSettings,
  exportSettings: state.exportSettings,
  importSettings: state.importSettings,
}));