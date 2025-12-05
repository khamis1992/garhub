import { Request, Response, NextFunction } from 'express';
import { BulkOperationsService } from '../services/BulkOperationsService';
import {
  validateRequest,
  validateLanguage,
  getLocalizedError
} from '../utils/validation';
import {
  bulkOperationSchema
} from '../utils/validation';
import {
  ApiResponse,
  BulkImportRequest,
  BulkImportResult,
  InventoryUpdateRequest,
  PriceUpdateRequest,
  BulkExportRequest,
  JwtPayload
} from '@garhub/shared/types';
import multer from 'multer';

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/json',
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Allowed types: JSON, CSV, XLS, XLSX'));
    }
  },
});

export class BulkOperationsController {
  private bulkOperationsService: BulkOperationsService;

  constructor(bulkOperationsService: BulkOperationsService) {
    this.bulkOperationsService = bulkOperationsService;
  }

  // =================================
  // Bulk Import Operations
  // =================================

  /**
   * Process bulk import from JSON data
   */
  async processBulkImport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      // Validate request data
      const validation = validateRequest(req.body, bulkOperationSchema);
      if (!validation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: validation.errors?.map(error => ({ message: error })),
          },
        });
        return;
      }

      const bulkRequest = validation.validatedData as BulkImportRequest;
      const result = await this.bulkOperationsService.processBulkImport(bulkRequest);

      const response: ApiResponse<BulkImportResult> = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Upload and process bulk import from file
   */
  async uploadBulkImport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { dataType, operation, options = {} } = req.body;
      const file = req.file;

      if (!file) {
        res.status(400).json({
          success: false,
          error: {
            code: 'NO_FILE',
            message: 'No file provided',
          },
        });
        return;
      }

      // Validate required parameters
      if (!dataType || !operation) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_PARAMETERS',
            message: 'dataType and operation are required',
          },
        });
        return;
      }

      // Parse file content based on type
      let data: any[];
      try {
        const fileContent = file.buffer.toString('utf-8');

        if (file.mimetype === 'application/json') {
          data = JSON.parse(fileContent);
        } else if (file.mimetype === 'text/csv') {
          data = this.parseCSV(fileContent);
        } else {
          throw new Error('Unsupported file type for parsing');
        }

        if (!Array.isArray(data)) {
          throw new Error('File must contain an array of objects');
        }
      } catch (parseError) {
        res.status(400).json({
          success: false,
          error: {
            code: 'PARSE_ERROR',
            message: `Failed to parse file: ${parseError.message}`,
          },
        });
        return;
      }

      const bulkRequest: BulkImportRequest = {
        operation: operation as 'create' | 'update' | 'delete',
        dataType: dataType as 'parts' | 'categories' | 'brands' | 'compatibility' | 'images',
        data,
        options: {
          validateOnly: false,
          continueOnError: true,
          ...options,
        },
      };

      const result = await this.bulkOperationsService.processBulkImport(bulkRequest);

      const response: ApiResponse<BulkImportResult> = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Validate bulk import data without processing
   */
  async validateBulkImport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const bulkRequest = { ...req.body };
      bulkRequest.options = {
        ...bulkRequest.options,
        validateOnly: true,
      };

      const result = await this.bulkOperationsService.processBulkImport(bulkRequest);

      const response: ApiResponse<BulkImportResult> = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  // =================================
  // Inventory Management
  // =================================

  /**
   * Update inventory levels in bulk
   */
  async updateInventory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { updates, source = 'api', updateType = 'set' } = req.body;

      if (!Array.isArray(updates) || updates.length === 0) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_UPDATES',
            message: 'Updates must be a non-empty array',
          },
        });
        return;
      }

      const inventoryRequest: InventoryUpdateRequest = {
        updates,
        source: source as 'manual' | 'api' | 'file_import',
        updateType: updateType as 'increment' | 'decrement' | 'set',
      };

      const result = await this.bulkOperationsService.updateInventory(inventoryRequest);

      const response: ApiResponse = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update prices in bulk
   */
  async updatePrices(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { updates, updateType = 'fixed', tieredPricing } = req.body;

      if (!Array.isArray(updates) || updates.length === 0) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_UPDATES',
            message: 'Updates must be a non-empty array',
          },
        });
        return;
      }

      // Validate update data
      for (const update of updates) {
        if (!update.partId && !update.partNumber) {
          res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_UPDATE',
              message: 'Each update must contain partId or partNumber',
            },
          });
          return;
        }

        if (typeof update.newPrice !== 'number' || update.newPrice <= 0) {
          res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_PRICE',
              message: 'newPrice must be a positive number',
            },
          });
          return;
        }
      }

      const priceRequest: PriceUpdateRequest = {
        updates,
        updateType: updateType as 'percentage' | 'fixed' | 'tiered',
        tieredPricing,
      };

      const result = await this.bulkOperationsService.updatePrices(priceRequest);

      const response: ApiResponse = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  // =================================
  // Export Operations
  // =================================

  /**
   * Export data in specified format
   */
  async exportData(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { dataType, filters = {}, format = 'json', fields, language = 'en' } = req.body;

      if (!dataType) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_DATA_TYPE',
            message: 'dataType is required',
          },
        });
        return;
      }

      const exportRequest: BulkExportRequest = {
        dataType: dataType as 'parts' | 'categories' | 'brands' | 'compatibility' | 'images',
        filters,
        format: format as 'json' | 'csv' | 'xlsx',
        fields,
        language: language as 'en' | 'ar',
      };

      const result = await this.bulkOperationsService.exportData(exportRequest);

      const response: ApiResponse = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Download exported file
   */
  async downloadExport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { filename } = req.params;

      if (!filename) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_FILENAME',
            message: 'Filename is required',
          },
        });
        return;
      }

      // Validate filename to prevent directory traversal
      if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_FILENAME',
            message: 'Invalid filename',
          },
        });
        return;
      }

      const filePath = `./exports/${filename}`;

      // Set appropriate headers
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      // Detect content type
      if (filename.endsWith('.json')) {
        res.setHeader('Content-Type', 'application/json');
      } else if (filename.endsWith('.csv')) {
        res.setHeader('Content-Type', 'text/csv');
      } else if (filename.endsWith('.xlsx')) {
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      }

      // Send file
      res.sendFile(filePath, (err) => {
        if (err) {
          res.status(404).json({
            success: false,
            error: {
              code: 'FILE_NOT_FOUND',
              message: 'Export file not found',
            },
          });
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // =================================
  // Operation Management
  // =================================

  /**
   * Get bulk operation status
   */
  async getOperationStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { operationId } = req.params;

      if (!operationId) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_OPERATION_ID',
            message: 'Operation ID is required',
          },
        });
        return;
      }

      const result = await this.bulkOperationsService.getOperationStatus(operationId);

      if (!result) {
        res.status(404).json({
          success: false,
          error: {
            code: 'OPERATION_NOT_FOUND',
            message: 'Operation not found',
          },
        });
        return;
      }

      const response: ApiResponse = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Cancel bulk operation
   */
  async cancelOperation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { operationId } = req.params;

      if (!operationId) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_OPERATION_ID',
            message: 'Operation ID is required',
          },
        });
        return;
      }

      const success = await this.bulkOperationsService.cancelOperation(operationId);

      if (!success) {
        res.status(404).json({
          success: false,
          error: {
            code: 'OPERATION_NOT_FOUND',
            message: 'Operation not found or cannot be cancelled',
          },
        });
        return;
      }

      const response: ApiResponse = {
        success: true,
        data: { cancelled: true },
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get operation history
   */
  async getOperationHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        dataType,
        status,
        dateFrom,
        dateTo,
        limit = 50,
      } = req.query;

      const filters = {
        dataType: dataType as string,
        status: status as string,
        dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
        dateTo: dateTo ? new Date(dateTo as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      };

      const result = await this.bulkOperationsService.getOperationHistory(filters);

      const response: ApiResponse = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  // =================================
  // Cleanup and Maintenance
  // =================================

  /**
   * Cleanup old export files
   */
  async cleanupExports(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { maxAgeHours = 24 } = req.body;

      const result = await this.bulkOperationsService.cleanupOldExports(
        parseInt(maxAgeHours)
      );

      const response: ApiResponse = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  // =================================
  // Helper Methods
  // =================================

  /**
   * Parse CSV content to array of objects
   */
  private parseCSV(content: string): any[] {
    const lines = content.split('\n').filter(line => line.trim());
    if (lines.length === 0) {
      return [];
    }

    const headers = lines[0].split(',').map(header => header.trim().replace(/"/g, ''));
    const data: any[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(value => value.trim().replace(/"/g, ''));
      const obj: any = {};

      headers.forEach((header, index) => {
        obj[header] = values[index] || '';
      });

      data.push(obj);
    }

    return data;
  }

  /**
   * Generate import template
   */
  async generateImportTemplate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { dataType, format = 'json', language = 'en' } = req.query;

      if (!dataType) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_DATA_TYPE',
            message: 'dataType is required',
          },
        });
        return;
      }

      const template = this.generateTemplateForDataType(
        dataType as string,
        format as 'json' | 'csv',
        language as 'en' | 'ar'
      );

      const filename = `${dataType}_template_${Date.now()}.${format}`;

      // Set appropriate headers
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Type', format === 'json' ? 'application/json' : 'text/csv');

      res.send(template);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Generate template for specific data type
   */
  private generateTemplateForDataType(
    dataType: string,
    format: 'json' | 'csv',
    language: 'en' | 'ar'
  ): string {
    const templates: Record<string, any> = {
      parts: {
        json: [
          {
            partNumber: 'EXAMPLE-001',
            name: language === 'ar' ? 'قطعة غيار مثال' : 'Example Part',
            nameAr: 'قطعة غيار مثال',
            description: 'Example part description',
            descriptionAr: 'وصف قطعة الغيار المثال',
            categoryId: 'category-uuid-here',
            brandId: 'brand-uuid-here',
            condition: 'new',
            msrp: 99.99,
            weight: 1.5,
            specifications: {
              material: 'Steel',
              color: 'Black',
            },
          },
        ],
        csv: {
          headers: ['partNumber', 'name', 'nameAr', 'description', 'descriptionAr', 'categoryId', 'brandId', 'condition', 'msrp', 'weight'],
          sample: ['EXAMPLE-001', 'Example Part', 'قطعة غيار مثال', 'Example part description', 'وصف قطعة الغيار المثال', 'category-uuid-here', 'brand-uuid-here', 'new', '99.99', '1.5'],
        },
      },
      categories: {
        json: [
          {
            name: 'Engine Parts',
            nameAr: 'أجزاء المحرك',
            description: 'Engine and engine components',
            descriptionAr: 'المحرك ومكوناته',
            parentId: null,
            position: 1,
          },
        ],
        csv: {
          headers: ['name', 'nameAr', 'description', 'descriptionAr', 'parentId', 'position'],
          sample: ['Engine Parts', 'أجزاء المحرك', 'Engine and engine components', 'المحرك ومكوناته', '', '1'],
        },
      },
      brands: {
        json: [
          {
            name: 'Example Brand',
            nameAr: 'علامة تجارية مثال',
            brandType: 'aftermarket',
            qualityRating: 'premium',
            gccPresence: true,
            website: 'https://example.com',
          },
        ],
        csv: {
          headers: ['name', 'nameAr', 'brandType', 'qualityRating', 'gccPresence', 'website'],
          sample: ['Example Brand', 'علامة تجارية مثال', 'aftermarket', 'premium', 'true', 'https://example.com'],
        },
      },
    };

    const template = templates[dataType];
    if (!template) {
      throw new Error(`Template not available for data type: ${dataType}`);
    }

    if (format === 'json') {
      return JSON.stringify(template.json, null, 2);
    } else {
      const { headers, sample } = template.csv;
      return [headers.join(','), sample.join(',')].join('\n');
    }
  }
}

export default BulkOperationsController;