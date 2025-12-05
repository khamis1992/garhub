import bcrypt from 'bcryptjs';
import { db } from '@shared/config/database';
import { cache } from '@shared/config/redis';
import {
  User,
  UserRole,
  BusinessType,
  Language,
  UserStatus,
  RegisterData,
  JwtPayload,
} from '@types/index';
import { NotFoundError, ConflictError, DatabaseError } from '@shared/middleware/errorHandler';
import { logger } from '@config/logger';

export class UserService {
  // Create a new user
  async create(userData: RegisterData): Promise<User> {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      // Check if user already exists
      const existingUser = await client.query(
        'SELECT id FROM users WHERE email = $1',
        [userData.email.toLowerCase()]
      );

      if (existingUser.rows.length > 0) {
        throw new ConflictError('User with this email already exists');
      }

      // Hash password
      const passwordHash = await bcrypt.hash(userData.password, 12);

      // Insert user
      const result = await client.query(`
        INSERT INTO users (
          tenant_id,
          email,
          password_hash,
          role,
          first_name,
          last_name,
          phone,
          preferred_language,
          company_name,
          business_type,
          email_verified,
          phone_verified,
          business_verified,
          status
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
        ) RETURNING *
      `, [
        userData.tenantSlug ? await this.getTenantIdBySlug(userData.tenantSlug) : null,
        userData.email.toLowerCase(),
        passwordHash,
        'individual_buyer', // Default role
        userData.firstName,
        userData.lastName,
        userData.phone || null,
        userData.language || 'en',
        userData.companyName || null,
        userData.businessType || null,
        false, // email_verified
        false, // phone_verified
        false, // business_verified
        'pending_verification' as UserStatus,
      ]);

      const user = this.mapDbUserToUser(result.rows[0]);

      // Create user preferences
      await client.query(`
        INSERT INTO user_preferences (user_id, email_notifications, push_notifications, preferred_language, preferred_currency)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        user.id,
        true, // email_notifications
        true, // push_notifications
        userData.language || 'en',
        'AED', // default currency
      ]);

      await client.query('COMMIT');

      logger.info('User created successfully', { userId: user.id, email: user.email });

      // Cache user data
      await cache.set(`user:${user.id}`, user, 3600); // 1 hour

      return user;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Failed to create user', { error: error.message, email: userData.email });
      throw error instanceof Error ? new DatabaseError(error.message) : error;
    } finally {
      client.release();
    }
  }

  // Find user by email
  async findByEmail(email: string): Promise<User | null> {
    try {
      // Try cache first
      const cacheKey = `user:email:${email.toLowerCase()}`;
      let user = await cache.get<User>(cacheKey);

      if (user) {
        return user;
      }

      // Query database
      const result = await db.query(
        'SELECT * FROM users WHERE email = $1 AND status != $2',
        [email.toLowerCase(), 'closed']
      );

      if (result.rows.length === 0) {
        return null;
      }

      user = this.mapDbUserToUser(result.rows[0]);

      // Cache for 30 minutes
      await cache.set(cacheKey, user, 1800);

      return user;
    } catch (error) {
      logger.error('Failed to find user by email', { error: error.message, email });
      throw new DatabaseError('Failed to find user');
    }
  }

  // Find user by ID
  async findById(id: string): Promise<User | null> {
    try {
      // Try cache first
      let user = await cache.get<User>(`user:${id}`);

      if (user) {
        return user;
      }

      // Query database
      const result = await db.query(
        'SELECT * FROM users WHERE id = $1 AND status != $2',
        [id, 'closed']
      );

      if (result.rows.length === 0) {
        return null;
      }

      user = this.mapDbUserToUser(result.rows[0]);

      // Cache for 1 hour
      await cache.set(`user:${id}`, user, 3600);

      return user;
    } catch (error) {
      logger.error('Failed to find user by ID', { error: error.message, userId: id });
      throw new DatabaseError('Failed to find user');
    }
  }

  // Validate user credentials
  async validateCredentials(email: string, password: string): Promise<User | null> {
    try {
      const user = await this.findByEmail(email);

      if (!user) {
        return null;
      }

      // Check if account is locked
      const isLocked = await this.isAccountLocked(user.id);
      if (isLocked) {
        throw new Error('Account is temporarily locked due to too many failed login attempts');
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.passwordHash);

      if (!isValidPassword) {
        // Record failed attempt
        await this.recordFailedLogin(user.id);
        return null;
      }

      // Clear failed attempts on successful login
      await this.clearFailedLoginAttempts(user.id);

      return user;
    } catch (error) {
      logger.error('Failed to validate credentials', { error: error.message, email });
      throw error;
    }
  }

  // Update user
  async update(id: string, updates: Partial<User>): Promise<User> {
    try {
      const fields = [];
      const values = [];
      let paramIndex = 1;

      // Build dynamic update query
      if (updates.firstName) {
        fields.push(`first_name = $${paramIndex++}`);
        values.push(updates.firstName);
      }
      if (updates.lastName) {
        fields.push(`last_name = $${paramIndex++}`);
        values.push(updates.lastName);
      }
      if (updates.phone) {
        fields.push(`phone = $${paramIndex++}`);
        values.push(updates.phone);
      }
      if (updates.companyName) {
        fields.push(`company_name = $${paramIndex++}`);
        values.push(updates.companyName);
      }
      if (updates.businessType) {
        fields.push(`business_type = $${paramIndex++}`);
        values.push(updates.businessType);
      }
      if (updates.preferredLanguage) {
        fields.push(`preferred_language = $${paramIndex++}`);
        values.push(updates.preferredLanguage);
      }
      if (updates.status) {
        fields.push(`status = $${paramIndex++}`);
        values.push(updates.status);
      }

      if (fields.length === 0) {
        throw new Error('No valid fields to update');
      }

      fields.push(`updated_at = CURRENT_TIMESTAMP`);
      values.push(id);

      const query = `
        UPDATE users
        SET ${fields.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING *
      `;

      const result = await db.query(query, values);

      if (result.rows.length === 0) {
        throw new NotFoundError('User');
      }

      const updatedUser = this.mapDbUserToUser(result.rows[0]);

      // Update cache
      await cache.set(`user:${id}`, updatedUser, 3600);
      await cache.set(`user:email:${updatedUser.email}`, updatedUser, 1800);

      logger.info('User updated successfully', { userId: id });

      return updatedUser;
    } catch (error) {
      logger.error('Failed to update user', { error: error.message, userId: id });
      throw error instanceof Error ? new DatabaseError(error.message) : error;
    }
  }

  // Update last login
  async updateLastLogin(id: string): Promise<void> {
    try {
      await db.query(
        'UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1',
        [id]
      );

      // Invalidate cache to force refresh
      await cache.del(`user:${id}`);
    } catch (error) {
      logger.error('Failed to update last login', { error: error.message, userId: id });
      throw new DatabaseError('Failed to update last login');
    }
  }

  // Record failed login attempt
  private async recordFailedLogin(userId: string): Promise<void> {
    const cacheKey = `login_attempts:${userId}`;
    const attempts = await cache.incr(cacheKey);

    // Set expiration for first attempt
    if (attempts === 1) {
      await cache.expire(cacheKey, 900); // 15 minutes
    }

    logger.warn('Failed login attempt recorded', { userId, attempts });
  }

  // Clear failed login attempts
  private async clearFailedLoginAttempts(userId: string): Promise<void> {
    const cacheKey = `login_attempts:${userId}`;
    await cache.del(cacheKey);
  }

  // Check if account is locked
  private async isAccountLocked(userId: string): Promise<boolean> {
    const cacheKey = `login_attempts:${userId}`;
    const attempts = await cache.get<number>(cacheKey) || 0;

    return attempts >= 5; // Lock after 5 attempts
  }

  // Get tenant ID by slug
  private async getTenantIdBySlug(slug: string): Promise<string | null> {
    try {
      const result = await db.query(
        'SELECT id FROM tenants WHERE tenant_slug = $1 AND status = $2',
        [slug, 'active']
      );

      return result.rows[0]?.id || null;
    } catch (error) {
      logger.error('Failed to get tenant ID', { error: error.message, slug });
      return null;
    }
  }

  // Map database user to User type
  private mapDbUserToUser(dbUser: any): User {
    return {
      id: dbUser.id,
      tenantId: dbUser.tenant_id,
      email: dbUser.email,
      role: dbUser.role as UserRole,
      firstName: dbUser.first_name,
      lastName: dbUser.last_name,
      phone: dbUser.phone,
      preferredLanguage: dbUser.preferred_language as Language,
      timezone: dbUser.timezone,
      companyName: dbUser.company_name,
      businessType: dbUser.business_type as BusinessType,
      taxId: dbUser.tax_id,
      registrationNumber: dbUser.registration_number,
      emailVerified: dbUser.email_verified,
      phoneVerified: dbUser.phone_verified,
      businessVerified: dbUser.business_verified,
      verificationDocuments: dbUser.verification_documents || [],
      status: dbUser.status as UserStatus,
      lastLoginAt: dbUser.last_login_at,
      createdAt: dbUser.created_at,
      updatedAt: dbUser.updated_at,
      permissions: dbUser.permissions || {},
      passwordHash: dbUser.password_hash, // Include for validation
    };
  }

  // Delete user (soft delete)
  async delete(id: string): Promise<void> {
    try {
      await db.query(
        'UPDATE users SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        ['closed', id]
      );

      // Remove from cache
      await cache.del(`user:${id}`);

      logger.info('User deleted successfully', { userId: id });
    } catch (error) {
      logger.error('Failed to delete user', { error: error.message, userId: id });
      throw new DatabaseError('Failed to delete user');
    }
  }
}

export const userService = new UserService();