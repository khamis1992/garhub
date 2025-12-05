import apiClient from './api';
import { API_ENDPOINTS } from '@/utils/constants';
import type {
  User,
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  ChangePasswordRequest,
  TwoFactorSetup,
  TwoFactorVerifyRequest,
  UserSettings,
} from '@/types/auth';
import type { ApiResponse } from '@/types/api';

class AuthService {
  // Login
  async login(credentials: LoginRequest): Promise<AuthResponse> {
    try {
      const response = await apiClient.post<AuthResponse>(
        API_ENDPOINTS.AUTH.LOGIN,
        credentials
      );

      if (response.success && response.data) {
        const { user, accessToken, refreshToken } = response.data;

        // Store tokens and user data
        localStorage.setItem('garhub_auth_token', accessToken);
        localStorage.setItem('garhub_refresh_token', refreshToken);
        localStorage.setItem('garhub_user', JSON.stringify(user));

        // Set auth token in API client
        apiClient.setAuthToken(accessToken);

        return response.data;
      }

      throw new Error(response.message || 'Login failed');
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }

  // Register
  async register(userData: RegisterRequest): Promise<AuthResponse> {
    try {
      const response = await apiClient.post<AuthResponse>(
        API_ENDPOINTS.AUTH.REGISTER,
        userData
      );

      if (response.success && response.data) {
        const { user, accessToken, refreshToken } = response.data;

        // Store tokens and user data
        localStorage.setItem('garhub_auth_token', accessToken);
        localStorage.setItem('garhub_refresh_token', refreshToken);
        localStorage.setItem('garhub_user', JSON.stringify(user));

        // Set auth token in API client
        apiClient.setAuthToken(accessToken);

        return response.data;
      }

      throw new Error(response.message || 'Registration failed');
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  }

  // Logout
  async logout(): Promise<void> {
    try {
      await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Clear local storage regardless of API call success
      this.clearAuthData();
      apiClient.clearAuth();
    }
  }

  // Refresh token
  async refreshToken(): Promise<AuthResponse> {
    try {
      const refreshToken = localStorage.getItem('garhub_refresh_token');
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await apiClient.post<AuthResponse>(
        API_ENDPOINTS.AUTH.REFRESH,
        { refreshToken }
      );

      if (response.success && response.data) {
        const { accessToken, refreshToken: newRefreshToken } = response.data;

        localStorage.setItem('garhub_auth_token', accessToken);
        if (newRefreshToken) {
          localStorage.setItem('garhub_refresh_token', newRefreshToken);
        }

        apiClient.setAuthToken(accessToken);

        return response.data;
      }

      throw new Error(response.message || 'Token refresh failed');
    } catch (error) {
      console.error('Token refresh error:', error);
      this.clearAuthData();
      throw error;
    }
  }

  // Forgot password
  async forgotPassword(data: ForgotPasswordRequest): Promise<void> {
    try {
      const response = await apiClient.post(
        API_ENDPOINTS.AUTH.FORGOT_PASSWORD,
        data
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to send reset email');
      }
    } catch (error) {
      console.error('Forgot password error:', error);
      throw error;
    }
  }

  // Reset password
  async resetPassword(data: ResetPasswordRequest): Promise<void> {
    try {
      const response = await apiClient.post(
        API_ENDPOINTS.AUTH.RESET_PASSWORD,
        data
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to reset password');
      }
    } catch (error) {
      console.error('Reset password error:', error);
      throw error;
    }
  }

  // Change password
  async changePassword(data: ChangePasswordRequest): Promise<void> {
    try {
      const response = await apiClient.post(
        API_ENDPOINTS.AUTH.CHANGE_PASSWORD,
        data
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to change password');
      }
    } catch (error) {
      console.error('Change password error:', error);
      throw error;
    }
  }

  // Setup two-factor authentication
  async setupTwoFactor(): Promise<TwoFactorSetup> {
    try {
      const response = await apiClient.post<TwoFactorSetup>(
        API_ENDPOINTS.AUTH.TWO_FACTOR_SETUP
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to setup 2FA');
    } catch (error) {
      console.error('2FA setup error:', error);
      throw error;
    }
  }

  // Verify two-factor authentication
  async verifyTwoFactor(data: TwoFactorVerifyRequest): Promise<void> {
    try {
      const response = await apiClient.post(
        API_ENDPOINTS.AUTH.TWO_FACTOR_VERIFY,
        data
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to verify 2FA');
      }
    } catch (error) {
      console.error('2FA verification error:', error);
      throw error;
    }
  }

  // Disable two-factor authentication
  async disableTwoFactor(code: string): Promise<void> {
    try {
      const response = await apiClient.post(
        API_ENDPOINTS.AUTH.TWO_FACTOR_DISABLE,
        { code }
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to disable 2FA');
      }
    } catch (error) {
      console.error('2FA disable error:', error);
      throw error;
    }
  }

  // Get current user profile
  async getCurrentUser(): Promise<User> {
    try {
      const response = await apiClient.get<User>(API_ENDPOINTS.AUTH.PROFILE);

      if (response.success && response.data) {
        // Update stored user data
        localStorage.setItem('garhub_user', JSON.stringify(response.data));
        return response.data;
      }

      throw new Error(response.message || 'Failed to get user profile');
    } catch (error) {
      console.error('Get current user error:', error);
      throw error;
    }
  }

  // Update user profile
  async updateProfile(userData: Partial<User>): Promise<User> {
    try {
      const response = await apiClient.put<User>(
        API_ENDPOINTS.AUTH.PROFILE,
        userData
      );

      if (response.success && response.data) {
        // Update stored user data
        localStorage.setItem('garhub_user', JSON.stringify(response.data));
        return response.data;
      }

      throw new Error(response.message || 'Failed to update profile');
    } catch (error) {
      console.error('Update profile error:', error);
      throw error;
    }
  }

  // Update user settings
  async updateSettings(settings: UserSettings): Promise<void> {
    try {
      const response = await apiClient.put(
        API_ENDPOINTS.AUTH.SETTINGS,
        settings
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to update settings');
      }
    } catch (error) {
      console.error('Update settings error:', error);
      throw error;
    }
  }

  // Verify email
  async verifyEmail(token: string): Promise<void> {
    try {
      const response = await apiClient.post(
        API_ENDPOINTS.AUTH.VERIFY_EMAIL,
        { token }
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to verify email');
      }
    } catch (error) {
      console.error('Email verification error:', error);
      throw error;
    }
  }

  // Resend verification email
  async resendVerificationEmail(): Promise<void> {
    try {
      const response = await apiClient.post(
        `${API_ENDPOINTS.AUTH.VERIFY_EMAIL}/resend`
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to resend verification email');
      }
    } catch (error) {
      console.error('Resend verification error:', error);
      throw error;
    }
  }

  // Check if user is authenticated
  isAuthenticated(): boolean {
    const token = localStorage.getItem('garhub_auth_token');
    const user = this.getStoredUser();

    return !!(token && user);
  }

  // Get stored user data
  getStoredUser(): User | null {
    try {
      const userJson = localStorage.getItem('garhub_user');
      return userJson ? JSON.parse(userJson) : null;
    } catch (error) {
      console.error('Error parsing stored user:', error);
      return null;
    }
  }

  // Get stored auth token
  getStoredToken(): string | null {
    return localStorage.getItem('garhub_auth_token');
  }

  // Get stored refresh token
  getStoredRefreshToken(): string | null {
    return localStorage.getItem('garhub_refresh_token');
  }

  // Clear authentication data
  clearAuthData(): void {
    localStorage.removeItem('garhub_auth_token');
    localStorage.removeItem('garhub_refresh_token');
    localStorage.removeItem('garhub_user');
  }

  // Check if user has specific permission
  hasPermission(permission: string): boolean {
    const user = this.getStoredUser();
    if (!user || !user.role) return false;

    return user.role.permissions.some(p => p.name === permission);
  }

  // Check if user has specific role
  hasRole(roleName: string): boolean {
    const user = this.getStoredUser();
    if (!user || !user.role) return false;

    return user.role.name === roleName;
  }

  // Check if user is admin
  isAdmin(): boolean {
    return this.hasRole('admin') || this.hasRole('super_admin');
  }

  // Check if user is dealer
  isDealer(): boolean {
    return this.hasRole('dealer') || this.hasRole('dealer_admin');
  }

  // Check if user is customer
  isCustomer(): boolean {
    return this.hasRole('customer');
  }

  // Get user permissions for a specific resource
  getResourcePermissions(resource: string): string[] {
    const user = this.getStoredUser();
    if (!user || !user.role) return [];

    return user.role.permissions
      .filter(permission => permission.resource === resource)
      .map(permission => permission.action);
  }

  // Check if user can perform action on resource
  canPerformAction(resource: string, action: string): boolean {
    const permissions = this.getResourcePermissions(resource);
    return permissions.includes(action) || permissions.includes('*');
  }

  // Validate token with server
  async validateToken(): Promise<boolean> {
    try {
      const response = await apiClient.get('/auth/validate');
      return response.success || false;
    } catch (error) {
      console.error('Token validation error:', error);
      return false;
    }
  }

  // Initialize auth state
  async initializeAuth(): Promise<User | null> {
    const token = this.getStoredToken();
    const user = this.getStoredUser();

    if (!token || !user) {
      return null;
    }

    try {
      // Validate token with server
      const isValid = await this.validateToken();

      if (isValid) {
        // Set token in API client
        apiClient.setAuthToken(token);

        // Get fresh user data
        const freshUser = await this.getCurrentUser();
        return freshUser;
      } else {
        // Token is invalid, clear auth data
        this.clearAuthData();
        return null;
      }
    } catch (error) {
      console.error('Auth initialization error:', error);
      // Don't clear auth data on network error, just return stored user
      apiClient.setAuthToken(token);
      return user;
    }
  }
}

// Create singleton instance
const authService = new AuthService();

export default authService;