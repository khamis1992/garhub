import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { User, UserSettings, AuthState } from '@/types/auth';
import authService from '@/services/auth';

interface AuthStore extends AuthState {
  // Actions
  initialize: () => Promise<void>;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  register: (userData: any) => Promise<void>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, password: string, confirmPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string, confirmPassword: string) => Promise<void>;
  updateProfile: (userData: Partial<User>) => Promise<void>;
  updateSettings: (settings: UserSettings) => Promise<void>;
  setupTwoFactor: () => Promise<any>;
  verifyTwoFactor: (token: string, code: string) => Promise<void>;
  disableTwoFactor: (code: string) => Promise<void>;
  updateLanguage: (language: 'en' | 'ar') => Promise<void>;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      // Initial state
      user: null,
      isAuthenticated: false,
      isLoading: false,
      session: null,
      error: null,

      // Initialize auth state
      initialize: async () => {
        try {
          set({ isLoading: true, error: null });

          const user = await authService.initializeAuth();

          if (user) {
            set({
              user,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
          } else {
            set({
              user: null,
              isAuthenticated: false,
              isLoading: false,
              error: null,
            });
          }
        } catch (error) {
          console.error('Auth initialization error:', error);
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: error instanceof Error ? error.message : 'Authentication failed',
          });
        }
      },

      // Login
      login: async (email: string, password: string, rememberMe = false) => {
        try {
          set({ isLoading: true, error: null });

          const authResponse = await authService.login({
            email,
            password,
            rememberMe,
          });

          set({
            user: authResponse.user,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Login failed';
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Register
      register: async (userData) => {
        try {
          set({ isLoading: true, error: null });

          const authResponse = await authService.register(userData);

          set({
            user: authResponse.user,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Registration failed';
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Logout
      logout: async () => {
        try {
          set({ isLoading: true });

          await authService.logout();

          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
            session: null,
          });
        } catch (error) {
          console.error('Logout error:', error);
          // Even if logout fails on server, clear local state
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
            session: null,
          });
        }
      },

      // Forgot password
      forgotPassword: async (email: string) => {
        try {
          set({ isLoading: true, error: null });

          await authService.forgotPassword({ email });

          set({ isLoading: false });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to send reset email';
          set({
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Reset password
      resetPassword: async (token: string, password: string, confirmPassword: string) => {
        try {
          set({ isLoading: true, error: null });

          await authService.resetPassword({
            token,
            password,
            confirmPassword,
          });

          set({ isLoading: false });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to reset password';
          set({
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Change password
      changePassword: async (currentPassword: string, newPassword: string, confirmPassword: string) => {
        try {
          set({ isLoading: true, error: null });

          await authService.changePassword({
            currentPassword,
            newPassword,
            confirmPassword,
          });

          set({ isLoading: false });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to change password';
          set({
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Update profile
      updateProfile: async (userData: Partial<User>) => {
        try {
          set({ isLoading: true, error: null });

          const updatedUser = await authService.updateProfile(userData);

          set({
            user: updatedUser,
            isLoading: false,
            error: null,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to update profile';
          set({
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Update settings
      updateSettings: async (settings: UserSettings) => {
        try {
          set({ isLoading: true, error: null });

          await authService.updateSettings(settings);

          // Re-fetch user data to get updated settings
          const updatedUser = await authService.getCurrentUser();

          set({
            user: updatedUser,
            isLoading: false,
            error: null,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to update settings';
          set({
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Setup two-factor authentication
      setupTwoFactor: async () => {
        try {
          set({ isLoading: true, error: null });

          const twoFactorData = await authService.setupTwoFactor();

          set({ isLoading: false });
          return twoFactorData;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to setup 2FA';
          set({
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Verify two-factor authentication
      verifyTwoFactor: async (token: string, code: string) => {
        try {
          set({ isLoading: true, error: null });

          await authService.verifyTwoFactor({ token, code });

          // Re-fetch user data to get updated 2FA status
          const updatedUser = await authService.getCurrentUser();

          set({
            user: updatedUser,
            isLoading: false,
            error: null,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to verify 2FA';
          set({
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Disable two-factor authentication
      disableTwoFactor: async (code: string) => {
        try {
          set({ isLoading: true, error: null });

          await authService.disableTwoFactor(code);

          // Re-fetch user data to get updated 2FA status
          const updatedUser = await authService.getCurrentUser();

          set({
            user: updatedUser,
            isLoading: false,
            error: null,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to disable 2FA';
          set({
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Update language
      updateLanguage: async (language: 'en' | 'ar') => {
        try {
          set({ isLoading: true, error: null });

          await authService.updateProfile({ language });

          // Update user in store
          const currentUser = get().user;
          if (currentUser) {
            set({
              user: { ...currentUser, language },
              isLoading: false,
              error: null,
            });
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to update language';
          set({
            isLoading: false,
            error: errorMessage,
          });
          throw error;
        }
      },

      // Set loading state
      setLoading: (loading: boolean) => {
        set({ isLoading: loading });
      },

      // Set error
      setError: (error: string | null) => {
        set({ error });
      },

      // Clear error
      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

// Selectors
export const useAuthUser = () => useAuthStore((state) => state.user);
export const useAuthIsAuthenticated = () => useAuthStore((state) => state.isAuthenticated);
export const useAuthIsLoading = () => useAuthStore((state) => state.isLoading);
export const useAuthError = () => useAuthStore((state) => state.error);
export const useAuthActions = () => useAuthStore((state) => ({
  initialize: state.initialize,
  login: state.login,
  register: state.register,
  logout: state.logout,
  forgotPassword: state.forgotPassword,
  resetPassword: state.resetPassword,
  changePassword: state.changePassword,
  updateProfile: state.updateProfile,
  updateSettings: state.updateSettings,
  setupTwoFactor: state.setupTwoFactor,
  verifyTwoFactor: state.verifyTwoFactor,
  disableTwoFactor: state.disableTwoFactor,
  updateLanguage: state.updateLanguage,
  setLoading: state.setLoading,
  setError: state.setError,
  clearError: state.clearError,
}));

// Permission hooks
export const useHasPermission = (permission: string) => {
  const user = useAuthUser();
  return user?.role?.permissions.some(p => p.name === permission) || false;
};

export const useHasRole = (roleName: string) => {
  const user = useAuthUser();
  return user?.role?.name === roleName || false;
};

export const useIsAdmin = () => {
  const user = useAuthUser();
  return user?.role?.name === 'admin' || user?.role?.name === 'super_admin' || false;
};

export const useIsDealer = () => {
  const user = useAuthUser();
  return user?.role?.name === 'dealer' || user?.role?.name === 'dealer_admin' || false;
};

export const useIsCustomer = () => {
  const user = useAuthUser();
  return user?.role?.name === 'customer' || false;
};

export const useUserLanguage = () => {
  const user = useAuthUser();
  return user?.language || 'en';
};

export const useUserPreferences = () => {
  const user = useAuthUser();
  return {
    language: user?.language || 'en',
    theme: user?.preferences?.theme || 'light',
    timezone: user?.timezone || 'UTC',
    currency: user?.currency || 'USD',
  };
};