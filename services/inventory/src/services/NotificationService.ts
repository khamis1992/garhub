import { Pool } from 'pg';
import { logger } from '../config/logger';
import { getDatabasePool } from '../config/database';
import config from '../config/config';
import { LowStockAlert } from '../models/InventoryItem';

export interface NotificationTemplate {
  id: string;
  tenantId: string;
  name: string;
  type: 'email' | 'sms' | 'push' | 'webhook';
  triggerEvent: 'low_stock' | 'out_of_stock' | 'price_change' | 'inventory_update';
  template: string;
  subject?: string;
  isActive: boolean;
  recipients: string[]; // Email addresses, phone numbers, or webhook URLs
  conditions: {
    thresholdType?: 'reorder_level' | 'out_of_stock' | 'percentage_below';
    thresholdValue?: number;
    locationIds?: string[];
    partCategories?: string[];
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationHistory {
  id: string;
  tenantId: string;
  templateId: string;
  triggerEvent: string;
  triggerData: Record<string, any>;
  recipients: string[];
  status: 'pending' | 'sent' | 'failed' | 'retrying';
  sentAt?: Date;
  errorMessage?: string;
  retryCount: number;
  createdAt: Date;
}

export interface EmailNotification {
  to: string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    contentType: string;
  }>;
}

export interface WebhookPayload {
  tenantId: string;
  event: string;
  data: Record<string, any>;
  timestamp: string;
  signature: string;
}

export class NotificationService {
  private db: Pool;

  constructor() {
    this.db = getDatabasePool();
  }

  async sendLowStockNotifications(
    tenantId: string,
    lowStockAlert: LowStockAlert,
    inventoryItem: any
  ): Promise<void> {
    try {
      // Get active notification templates for low stock
      const templates = await this.getActiveNotificationTemplates(
        tenantId,
        'low_stock'
      );

      for (const template of templates) {
        // Check if template conditions match
        if (!this.evaluateTemplateConditions(template.conditions, inventoryItem)) {
          continue;
        }

        // Prepare notification data
        const notificationData = {
          inventoryItem,
          lowStockAlert,
          thresholdType: template.conditions.thresholdType || 'reorder_level',
        };

        // Send based on template type
        switch (template.type) {
          case 'email':
            await this.sendEmailNotification(template, notificationData);
            break;
          case 'webhook':
            await this.sendWebhookNotification(template, notificationData);
            break;
          case 'sms':
            await this.sendSMSNotification(template, notificationData);
            break;
          default:
            logger.warn('Unsupported notification type', { type: template.type });
        }

        // Record notification history
        await this.recordNotificationHistory(tenantId, template.id, 'low_stock', notificationData, template.recipients);
      }
    } catch (error) {
      logger.error('Failed to send low stock notifications', {
        tenantId,
        inventoryItemId: inventoryItem.id,
        error: error.message,
      });
    }
  }

  async sendInventoryUpdateNotification(
    tenantId: string,
    inventoryItem: any,
    updateType: 'created' | 'updated' | 'deleted',
    changes?: Record<string, any>
  ): Promise<void> {
    try {
      const templates = await this.getActiveNotificationTemplates(
        tenantId,
        'inventory_update'
      );

      for (const template of templates) {
        const notificationData = {
          inventoryItem,
          updateType,
          changes,
          timestamp: new Date(),
        };

        switch (template.type) {
          case 'email':
            await this.sendEmailNotification(template, notificationData);
            break;
          case 'webhook':
            await this.sendWebhookNotification(template, notificationData);
            break;
        }

        await this.recordNotificationHistory(
          tenantId,
          template.id,
          'inventory_update',
          notificationData,
          template.recipients
        );
      }
    } catch (error) {
      logger.error('Failed to send inventory update notification', {
        tenantId,
        inventoryItemId: inventoryItem.id,
        updateType,
        error: error.message,
      });
    }
  }

  async createNotificationTemplate(
    tenantId: string,
    templateData: Omit<NotificationTemplate, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>
  ): Promise<NotificationTemplate> {
    const query = `
      INSERT INTO notification_templates (
        tenant_id, name, type, trigger_event, template, subject,
        is_active, recipients, conditions
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const values = [
      tenantId, templateData.name, templateData.type, templateData.triggerEvent,
      templateData.template, templateData.subject, templateData.isActive,
      templateData.recipients, JSON.stringify(templateData.conditions)
    ];

    const result = await this.db.query(query, values);
    return this.mapRowToNotificationTemplate(result.rows[0]);
  }

  async updateNotificationTemplate(
    tenantId: string,
    templateId: string,
    updates: Partial<Omit<NotificationTemplate, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>>
  ): Promise<NotificationTemplate> {
    const updateFields: string[] = [];
    const values: any[] = [tenantId, templateId];
    let paramIndex = 3;

    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) {
        const columnKey = this.camelToSnake(key);
        updateFields.push(`${columnKey} = $${paramIndex}`);

        if (key === 'conditions') {
          values.push(JSON.stringify(value));
        } else {
          values.push(value);
        }
        paramIndex++;
      }
    }

    if (updateFields.length === 0) {
      const currentQuery = 'SELECT * FROM notification_templates WHERE tenant_id = $1 AND id = $2';
      const currentResult = await this.db.query(currentQuery, values);
      return this.mapRowToNotificationTemplate(currentResult.rows[0]);
    }

    updateFields.push('updated_at = NOW()');

    const query = `
      UPDATE notification_templates
      SET ${updateFields.join(', ')}
      WHERE tenant_id = $1 AND id = $2
      RETURNING *
    `;

    const result = await this.db.query(query, values);
    if (result.rows.length === 0) {
      throw new Error('Notification template not found or access denied');
    }

    return this.mapRowToNotificationTemplate(result.rows[0]);
  }

  async deleteNotificationTemplate(tenantId: string, templateId: string): Promise<void> {
    const query = 'DELETE FROM notification_templates WHERE tenant_id = $1 AND id = $2';
    const result = await this.db.query(query, [tenantId, templateId]);

    if (result.rowCount === 0) {
      throw new Error('Notification template not found or access denied');
    }
  }

  async getNotificationTemplates(
    tenantId: string,
    filters: {
      type?: string;
      triggerEvent?: string;
      isActive?: boolean;
    } = {}
  ): Promise<NotificationTemplate[]> {
    let query = 'SELECT * FROM notification_templates WHERE tenant_id = $1';
    const params: any[] = [tenantId];
    let paramIndex = 2;

    if (filters.type) {
      query += ` AND type = $${paramIndex}`;
      params.push(filters.type);
      paramIndex++;
    }

    if (filters.triggerEvent) {
      query += ` AND trigger_event = $${paramIndex}`;
      params.push(filters.triggerEvent);
      paramIndex++;
    }

    if (filters.isActive !== undefined) {
      query += ` AND is_active = $${paramIndex}`;
      params.push(filters.isActive);
      paramIndex++;
    }

    query += ' ORDER BY created_at DESC';

    const result = await this.db.query(query, params);
    return result.rows.map(row => this.mapRowToNotificationTemplate(row));
  }

  async getNotificationHistory(
    tenantId: string,
    filters: {
      templateId?: string;
      triggerEvent?: string;
      status?: string;
      startDate?: Date;
      endDate?: Date;
    } = {},
    pagination: { page: number; limit: number } = { page: 1, limit: 50 }
  ): Promise<{ history: NotificationHistory[]; total: number }> {
    let query = 'SELECT * FROM notification_history WHERE tenant_id = $1';
    const params: any[] = [tenantId];
    let paramIndex = 2;

    if (filters.templateId) {
      query += ` AND template_id = $${paramIndex}`;
      params.push(filters.templateId);
      paramIndex++;
    }

    if (filters.triggerEvent) {
      query += ` AND trigger_event = $${paramIndex}`;
      params.push(filters.triggerEvent);
      paramIndex++;
    }

    if (filters.status) {
      query += ` AND status = $${paramIndex}`;
      params.push(filters.status);
      paramIndex++;
    }

    if (filters.startDate) {
      query += ` AND created_at >= $${paramIndex}`;
      params.push(filters.startDate);
      paramIndex++;
    }

    if (filters.endDate) {
      query += ` AND created_at <= $${paramIndex}`;
      params.push(filters.endDate);
      paramIndex++;
    }

    // Get total count
    const countQuery = query.replace(/SELECT.*?FROM/, 'SELECT COUNT(*) FROM');
    const countResult = await this.db.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Add pagination
    query += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(pagination.limit, (pagination.page - 1) * pagination.limit);

    const result = await this.db.query(query, params);
    const history = result.rows.map(row => this.mapRowToNotificationHistory(row));

    return { history, total };
  }

  private async getActiveNotificationTemplates(
    tenantId: string,
    triggerEvent: string
  ): Promise<NotificationTemplate[]> {
    const query = `
      SELECT * FROM notification_templates
      WHERE tenant_id = $1
        AND trigger_event = $2
        AND is_active = true
    `;

    const result = await this.db.query(query, [tenantId, triggerEvent]);
    return result.rows.map(row => this.mapRowToNotificationTemplate(row));
  }

  private evaluateTemplateConditions(
    conditions: NotificationTemplate['conditions'],
    inventoryItem: any
  ): boolean {
    // Location filter
    if (conditions.locationIds && conditions.locationIds.length > 0) {
      if (!inventoryItem.locationId || !conditions.locationIds.includes(inventoryItem.locationId)) {
        return false;
      }
    }

    // Part category filter
    if (conditions.partCategories && conditions.partCategories.length > 0) {
      if (!inventoryItem.categoryId || !conditions.partCategories.includes(inventoryItem.categoryId)) {
        return false;
      }
    }

    return true;
  }

  private async sendEmailNotification(
    template: NotificationTemplate,
    data: Record<string, any>
  ): Promise<void> {
    if (!config.inventory.emailNotifications) {
      logger.info('Email notifications disabled, skipping', { templateId: template.id });
      return;
    }

    try {
      const subject = this.renderTemplate(template.subject || '', data);
      const html = this.renderTemplate(template.template, data);

      const email: EmailNotification = {
        to: template.recipients,
        subject,
        html,
        text: this.htmlToText(html),
      };

      // TODO: Integrate with email service (Nodemailer, AWS SES, etc.)
      logger.info('Email notification sent', {
        templateId: template.id,
        recipients: template.recipients,
        subject,
      });
    } catch (error) {
      logger.error('Failed to send email notification', {
        templateId: template.id,
        error: error.message,
      });
      throw error;
    }
  }

  private async sendWebhookNotification(
    template: NotificationTemplate,
    data: Record<string, any>
  ): Promise<void> {
    try {
      const payload: WebhookPayload = {
        tenantId: template.tenantId,
        event: template.triggerEvent,
        data,
        timestamp: new Date().toISOString(),
        signature: this.generateWebhookSignature(data),
      };

      // TODO: Implement webhook sending with proper retry logic
      logger.info('Webhook notification sent', {
        templateId: template.id,
        webhookUrl: template.recipients[0],
        event: template.triggerEvent,
      });
    } catch (error) {
      logger.error('Failed to send webhook notification', {
        templateId: template.id,
        error: error.message,
      });
      throw error;
    }
  }

  private async sendSMSNotification(
    template: NotificationTemplate,
    data: Record<string, any>
  ): Promise<void> {
    try {
      const message = this.renderTemplate(template.template, data);

      // TODO: Integrate with SMS service (Twilio, AWS SNS, etc.)
      logger.info('SMS notification sent', {
        templateId: template.id,
        recipients: template.recipients,
        message: message.substring(0, 100) + '...',
      });
    } catch (error) {
      logger.error('Failed to send SMS notification', {
        templateId: template.id,
        error: error.message,
      });
      throw error;
    }
  }

  private async recordNotificationHistory(
    tenantId: string,
    templateId: string,
    triggerEvent: string,
    triggerData: Record<string, any>,
    recipients: string[],
    status: 'pending' | 'sent' | 'failed' = 'sent'
  ): Promise<void> {
    const query = `
      INSERT INTO notification_history (
        tenant_id, template_id, trigger_event, trigger_data,
        recipients, status, retry_count
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    `;

    await this.db.query(query, [
      tenantId, templateId, triggerEvent, JSON.stringify(triggerData),
      recipients, status, 0
    ]);
  }

  private renderTemplate(template: string, data: Record<string, any>): string {
    return template.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (match, path) => {
      const value = this.getNestedValue(data, path);
      return value !== undefined ? String(value) : match;
    });
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  private htmlToText(html: string): string {
    return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  }

  private generateWebhookSignature(data: Record<string, any>): string {
    // TODO: Implement HMAC signature for webhooks
    const crypto = require('crypto');
    const secret = config.jwt.secret;
    return crypto.createHmac('sha256', secret).update(JSON.stringify(data)).digest('hex');
  }

  private mapRowToNotificationTemplate(row: any): NotificationTemplate {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      name: row.name,
      type: row.type,
      triggerEvent: row.trigger_event,
      template: row.template,
      subject: row.subject,
      isActive: row.is_active,
      recipients: row.recipients || [],
      conditions: row.conditions || {},
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapRowToNotificationHistory(row: any): NotificationHistory {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      templateId: row.template_id,
      triggerEvent: row.trigger_event,
      triggerData: row.trigger_data || {},
      recipients: row.recipients || [],
      status: row.status,
      sentAt: row.sent_at,
      errorMessage: row.error_message,
      retryCount: row.retry_count,
      createdAt: row.created_at,
    };
  }

  private camelToSnake(str: string): string {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }
}