import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { logger } from '../config/logger';
import { InventoryService } from '../services/InventoryService';
import { PricingService } from '../services/PricingService';
import { NotificationService } from '../services/NotificationService';
import { ApiResponse, PaginationParams } from '@garhub/shared';
import { InventoryItem, PartCondition } from '../models/InventoryItem';

export class InventoryController {
  private inventoryService: InventoryService;
  private pricingService: PricingService;
  private notificationService: NotificationService;

  constructor() {
    this.inventoryService = new InventoryService();
    this.pricingService = new PricingService();
    this.notificationService = new NotificationService();
  }

  async createInventoryItem(req: Request, res: Response): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: errors.array(),
          },
        } as ApiResponse);
        return;
      }

      const tenantId = req.user?.tenantId;
      if (!tenantId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Tenant ID required',
          },
        } as ApiResponse);
        return;
      }

      const inventoryItem = await this.inventoryService.createInventoryItem(
        tenantId,
        req.body
      );

      logger.info('Inventory item created successfully', {
        tenantId,
        inventoryItemId: inventoryItem.id,
        userId: req.user?.id,
      });

      res.status(201).json({
        success: true,
        data: inventoryItem,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse<InventoryItem>);
    } catch (error) {
      logger.error('Failed to create inventory item', {
        error: error.message,
        userId: req.user?.id,
        body: req.body,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to create inventory item',
          details: process.env.NODE_ENV === 'development' ? error.message : undefined,
        },
      } as ApiResponse);
    }
  }

  async getInventoryItems(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.user?.tenantId;
      if (!tenantId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Tenant ID required',
          },
        } as ApiResponse);
        return;
      }

      const filters = {
        partId: req.query.partId as string,
        locationId: req.query.locationId as string,
        condition: req.query.condition as PartCondition,
        lowStock: req.query.lowStock === 'true',
        outOfStock: req.query.outOfStock === 'true',
        search: req.query.search as string,
      };

      const pagination: PaginationParams = {
        page: parseInt(req.query.page as string) || 1,
        limit: Math.min(parseInt(req.query.limit as string) || 50, 100),
      };

      const result = await this.inventoryService.getInventoryItems(
        tenantId,
        filters,
        pagination
      );

      res.json({
        success: true,
        data: result.items,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
          pagination: {
            page: pagination.page,
            limit: pagination.limit,
            total: result.total,
            totalPages: Math.ceil(result.total / pagination.limit),
            hasNext: pagination.page * pagination.limit < result.total,
            hasPrev: pagination.page > 1,
          },
        },
      } as ApiResponse<InventoryItem[]>);
    } catch (error) {
      logger.error('Failed to get inventory items', {
        error: error.message,
        userId: req.user?.id,
        query: req.query,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve inventory items',
        },
      } as ApiResponse);
    }
  }

  async getInventoryItem(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.user?.tenantId;
      const { id } = req.params;

      if (!tenantId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Tenant ID required',
          },
        } as ApiResponse);
        return;
      }

      const inventoryItem = await this.inventoryService.getInventoryItem(tenantId, id);

      if (!inventoryItem) {
        res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Inventory item not found',
          },
        } as ApiResponse);
        return;
      }

      res.json({
        success: true,
        data: inventoryItem,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse<InventoryItem>);
    } catch (error) {
      logger.error('Failed to get inventory item', {
        error: error.message,
        userId: req.user?.id,
        inventoryItemId: req.params.id,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve inventory item',
        },
      } as ApiResponse);
    }
  }

  async updateInventoryItem(req: Request, res: Response): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: errors.array(),
          },
        } as ApiResponse);
        return;
      }

      const tenantId = req.user?.tenantId;
      const { id } = req.params;

      if (!tenantId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Tenant ID required',
          },
        } as ApiResponse);
        return;
      }

      const updatedItem = await this.inventoryService.updateInventoryItem(
        tenantId,
        id,
        req.body
      );

      logger.info('Inventory item updated successfully', {
        tenantId,
        inventoryItemId: id,
        userId: req.user?.id,
      });

      res.json({
        success: true,
        data: updatedItem,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse<InventoryItem>);
    } catch (error) {
      logger.error('Failed to update inventory item', {
        error: error.message,
        userId: req.user?.id,
        inventoryItemId: req.params.id,
        body: req.body,
      });

      if (error.message === 'Inventory item not found') {
        res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Inventory item not found',
          },
        } as ApiResponse);
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to update inventory item',
        },
      } as ApiResponse);
    }
  }

  async deleteInventoryItem(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.user?.tenantId;
      const { id } = req.params;

      if (!tenantId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Tenant ID required',
          },
        } as ApiResponse);
        return;
      }

      await this.inventoryService.deleteInventoryItem(tenantId, id);

      logger.info('Inventory item deleted successfully', {
        tenantId,
        inventoryItemId: id,
        userId: req.user?.id,
      });

      res.status(204).send();
    } catch (error) {
      logger.error('Failed to delete inventory item', {
        error: error.message,
        userId: req.user?.id,
        inventoryItemId: req.params.id,
      });

      if (error.message === 'Inventory item not found') {
        res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Inventory item not found',
          },
        } as ApiResponse);
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to delete inventory item',
        },
      } as ApiResponse);
    }
  }

  async adjustInventory(req: Request, res: Response): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: errors.array(),
          },
        } as ApiResponse);
        return;
      }

      const tenantId = req.user?.tenantId;
      const { id } = req.params;

      if (!tenantId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Tenant ID required',
          },
        } as ApiResponse);
        return;
      }

      const adjustment = {
        ...req.body,
        userId: req.user?.id,
      };

      const updatedItem = await this.inventoryService.adjustInventory(
        tenantId,
        id,
        adjustment
      );

      logger.info('Inventory adjusted successfully', {
        tenantId,
        inventoryItemId: id,
        adjustment,
        userId: req.user?.id,
      });

      res.json({
        success: true,
        data: updatedItem,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse<InventoryItem>);
    } catch (error) {
      logger.error('Failed to adjust inventory', {
        error: error.message,
        userId: req.user?.id,
        inventoryItemId: req.params.id,
        body: req.body,
      });

      if (error.message === 'Inventory item not found') {
        res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Inventory item not found',
          },
        } as ApiResponse);
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to adjust inventory',
        },
      } as ApiResponse);
    }
  }

  async getLowStockItems(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.user?.tenantId;
      if (!tenantId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Tenant ID required',
          },
        } as ApiResponse);
        return;
      }

      const lowStockItems = await this.inventoryService.getLowStockItems(tenantId);

      res.json({
        success: true,
        data: lowStockItems,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse<InventoryItem[]>);
    } catch (error) {
      logger.error('Failed to get low stock items', {
        error: error.message,
        userId: req.user?.id,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve low stock items',
        },
      } as ApiResponse);
    }
  }

  async getInventoryStats(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.user?.tenantId;
      if (!tenantId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Tenant ID required',
          },
        } as ApiResponse);
        return;
      }

      const stats = await this.inventoryService.getInventoryStats(tenantId);

      res.json({
        success: true,
        data: stats,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse);
    } catch (error) {
      logger.error('Failed to get inventory stats', {
        error: error.message,
        userId: req.user?.id,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve inventory statistics',
        },
      } as ApiResponse);
    }
  }

  async getInventoryTransactions(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.user?.tenantId;
      const { inventoryItemId } = req.params;

      if (!tenantId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Tenant ID required',
          },
        } as ApiResponse);
        return;
      }

      const pagination = {
        page: parseInt(req.query.page as string) || 1,
        limit: Math.min(parseInt(req.query.limit as string) || 50, 100),
      };

      const result = await this.inventoryService.getInventoryTransactions(
        tenantId,
        inventoryItemId,
        pagination
      );

      res.json({
        success: true,
        data: result.transactions,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
          pagination: {
            page: pagination.page,
            limit: pagination.limit,
            total: result.total,
            totalPages: Math.ceil(result.total / pagination.limit),
            hasNext: pagination.page * pagination.limit < result.total,
            hasPrev: pagination.page > 1,
          },
        },
      } as ApiResponse);
    } catch (error) {
      logger.error('Failed to get inventory transactions', {
        error: error.message,
        userId: req.user?.id,
        inventoryItemId: req.params.inventoryItemId,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve inventory transactions',
        },
      } as ApiResponse);
    }
  }

  async calculatePrice(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.user?.tenantId;
      const { listingId } = req.params;
      const { quantity, customerType, customerId, locationId } = req.query;

      if (!tenantId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Tenant ID required',
          },
        } as ApiResponse);
        return;
      }

      const calculation = await this.pricingService.calculatePrice(
        tenantId,
        listingId,
        parseInt(quantity as string) || 1,
        {
          customerType: customerType as string,
          customerId: customerId as string,
          locationId: locationId as string,
        }
      );

      res.json({
        success: true,
        data: calculation,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse);
    } catch (error) {
      logger.error('Failed to calculate price', {
        error: error.message,
        userId: req.user?.id,
        listingId: req.params.listingId,
        query: req.query,
      });

      if (error.message === 'Listing not found') {
        res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Listing not found',
          },
        } as ApiResponse);
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to calculate price',
        },
      } as ApiResponse);
    }
  }
}