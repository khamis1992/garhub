import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { logger } from '../config/logger';
import { BulkOperationsService } from '../services/BulkOperationsService';
import { ApiResponse } from '@garhub/shared';

export class BulkOperationsController {
  private bulkOperationsService: BulkOperationsService;

  constructor() {
    this.bulkOperationsService = new BulkOperationsService();
  }

  async bulkImport(req: Request, res: Response): Promise<void> {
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

      const { items, options = {} } = req.body;

      const result = await this.bulkOperationsService.bulkImportInventory(
        tenantId,
        items,
        {
          ...options,
          userId: req.user?.id,
        }
      );

      logger.info('Bulk import initiated', {
        tenantId,
        totalItems: items.length,
        validateOnly: options.validateOnly,
        userId: req.user?.id,
      });

      res.status(202).json({
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse);
    } catch (error) {
      logger.error('Failed to initiate bulk import', {
        error: error.message,
        userId: req.user?.id,
        body: req.body,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to initiate bulk import',
          details: process.env.NODE_ENV === 'development' ? error.message : undefined,
        },
      } as ApiResponse);
    }
  }

  async bulkUpdate(req: Request, res: Response): Promise<void> {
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

      const { updates, options = {} } = req.body;

      const result = await this.bulkOperationsService.bulkUpdateInventory(
        tenantId,
        updates,
        {
          ...options,
          userId: req.user?.id,
        }
      );

      logger.info('Bulk update initiated', {
        tenantId,
        totalItems: updates.length,
        validateOnly: options.validateOnly,
        userId: req.user?.id,
      });

      res.status(202).json({
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse);
    } catch (error) {
      logger.error('Failed to initiate bulk update', {
        error: error.message,
        userId: req.user?.id,
        body: req.body,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to initiate bulk update',
          details: process.env.NODE_ENV === 'development' ? error.message : undefined,
        },
      } as ApiResponse);
    }
  }

  async bulkExport(req: Request, res: Response): Promise<void> {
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
        partIds: req.body.partIds as string[],
        locationIds: req.body.locationIds as string[],
        conditions: req.body.conditions as string[],
        format: req.body.format as 'csv' | 'json' | 'xlsx' || 'csv',
      };

      const exportData = await this.bulkOperationsService.bulkExportInventory(
        tenantId,
        filters
      );

      logger.info('Bulk export completed', {
        tenantId,
        format: filters.format,
        filters,
        userId: req.user?.id,
      });

      // Set appropriate headers
      res.setHeader('Content-Type', exportData.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${exportData.filename}"`);
      res.send(exportData.data);
    } catch (error) {
      logger.error('Failed to export inventory', {
        error: error.message,
        userId: req.user?.id,
        body: req.body,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to export inventory',
          details: process.env.NODE_ENV === 'development' ? error.message : undefined,
        },
      } as ApiResponse);
    }
  }

  async getOperationStatus(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = req.user?.tenantId;
      const { operationId } = req.params;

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

      const status = await this.bulkOperationsService.getBulkOperationStatus(
        tenantId,
        operationId
      );

      if (!status) {
        res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Bulk operation not found',
          },
        } as ApiResponse);
        return;
      }

      res.json({
        success: true,
        data: status,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse);
    } catch (error) {
      logger.error('Failed to get operation status', {
        error: error.message,
        userId: req.user?.id,
        operationId: req.params.operationId,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve operation status',
        },
      } as ApiResponse);
    }
  }

  async getOperationsList(req: Request, res: Response): Promise<void> {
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

      const pagination = {
        page: parseInt(req.query.page as string) || 1,
        limit: Math.min(parseInt(req.query.limit as string) || 20, 100),
      };

      const result = await this.bulkOperationsService.getBulkOperationsList(
        tenantId,
        pagination
      );

      res.json({
        success: true,
        data: result.operations,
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
      logger.error('Failed to get operations list', {
        error: error.message,
        userId: req.user?.id,
        query: req.query,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve operations list',
        },
      } as ApiResponse);
    }
  }

  async uploadBulkImport(req: Request, res: Response): Promise<void> {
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

      if (!req.file) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'No file uploaded',
          },
        } as ApiResponse);
        return;
      }

      const { validateOnly = false, continueOnError = true } = req.body;

      // Parse uploaded file based on format
      const items = await this.parseBulkImportFile(req.file);

      const result = await this.bulkOperationsService.bulkImportInventory(
        tenantId,
        items,
        {
          validateOnly: validateOnly === 'true',
          continueOnError: continueOnError !== 'false',
          userId: req.user?.id,
        }
      );

      logger.info('Bulk file import initiated', {
        tenantId,
        filename: req.file.originalname,
        totalItems: items.length,
        validateOnly,
        userId: req.user?.id,
      });

      res.status(202).json({
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      } as ApiResponse);
    } catch (error) {
      logger.error('Failed to process bulk import file', {
        error: error.message,
        userId: req.user?.id,
        file: req.file?.originalname,
      });

      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to process bulk import file',
          details: process.env.NODE_ENV === 'development' ? error.message : undefined,
        },
      } as ApiResponse);
    }
  }

  private async parseBulkImportFile(file: Express.Multer.File): Promise<any[]> {
    const fileExtension = file.originalname.split('.').pop()?.toLowerCase();
    const fileContent = file.buffer.toString('utf-8');

    switch (fileExtension) {
      case 'json':
        return JSON.parse(fileContent);

      case 'csv':
        return this.parseCSV(fileContent);

      case 'xlsx':
      case 'xls':
        return this.parseExcel(file.buffer);

      default:
        throw new Error(`Unsupported file format: ${fileExtension}`);
    }
  }

  private parseCSV(csvContent: string): any[] {
    const lines = csvContent.split('\n').filter(line => line.trim());
    if (lines.length < 2) {
      throw new Error('CSV file must contain headers and at least one data row');
    }

    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    const items = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
      if (values.length === headers.length) {
        const item: any = {};
        headers.forEach((header, index) => {
          item[header] = values[index];
        });
        items.push(item);
      }
    }

    return items;
  }

  private parseExcel(buffer: Buffer): any[] {
    // TODO: Implement Excel parsing using xlsx library
    // For now, throw an error to indicate this needs implementation
    throw new Error('Excel file parsing not yet implemented');
  }
}