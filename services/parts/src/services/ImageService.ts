import { DatabaseManager } from '../config/database';
import {
  PartImageModel,
  CreatePartImageRequest,
  UpdatePartImageRequest,
  PartImage
} from '../models/PartImage';
import {
  PartsModel
} from '../models/Part';
import { config } from '../config/config';
import {
  ApiResponse,
  ValidationError
} from '@garhub/shared/types';
import { promises as fs } from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';

export interface ImageUploadRequest {
  partId: string;
  imageFile: Buffer | Express.Multer.File;
  imageType?: 'main' | 'gallery' | 'detail' | 'technical' | 'installation';
  altText?: string;
  altTextAr?: string;
  uploadedBy: string;
  sortOrder?: number;
}

export interface ImageProcessingOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: 'jpeg' | 'png' | 'webp';
  generateThumbnail?: boolean;
  thumbnailSize?: number;
}

export interface BulkImageUploadRequest {
  partId: string;
  images: Array<{
    file: Buffer | Express.Multer.File;
    imageType?: 'main' | 'gallery' | 'detail' | 'technical' | 'installation';
    altText?: string;
    altTextAr?: string;
  }>;
  uploadedBy: string;
}

export interface ImageOptimizationResult {
  originalSize: number;
  optimizedSize: number;
  compressionRatio: number;
  originalFormat: string;
  optimizedFormat: string;
  dimensions: {
    original: { width: number; height: number };
    optimized: { width: number; height: number };
  };
  thumbnail?: {
    url: string;
    size: number;
  };
}

export class ImageService {
  private imageModel: PartImageModel;
  private partsModel: PartsModel;
  private db: DatabaseManager;
  private uploadPath: string;
  private publicPath: string;

  constructor(db: DatabaseManager) {
    this.db = db;
    this.imageModel = new PartImageModel(db);
    this.partsModel = new PartsModel(db);
    this.uploadPath = config.partsService?.imageUploadPath || './uploads/images';
    this.publicPath = '/uploads/images';

    // Ensure upload directory exists
    this.ensureUploadDirectory();
  }

  // =================================
  // Core Image Operations
  // =================================

  /**
   * Upload and process a single image
   */
  async uploadImage(request: ImageUploadRequest): Promise<{
    image: PartImage;
    optimization: ImageOptimizationResult;
  }> {
    try {
      const { partId, imageFile, imageType = 'gallery', altText, altTextAr, uploadedBy, sortOrder } = request;

      // Validate part exists
      const part = await this.partsModel.getPartById(partId);
      if (!part) {
        throw new Error('Part not found');
      }

      // Process the image file
      const processedImage = await this.processImage(imageFile, {
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 85,
        generateThumbnail: true,
        thumbnailSize: 300,
      });

      // Generate unique filename
      const filename = this.generateFilename(processedImage.format);
      const imageUrl = `${this.publicPath}/${filename}`;
      const thumbnailUrl = processedImage.thumbnail
        ? `${this.publicPath}/thumbnails/${filename}`
        : undefined;

      // Save files
      await this.saveImageFile(filename, processedImage.buffer);
      if (processedImage.thumbnail) {
        await this.saveThumbnailFile(filename, processedImage.thumbnail.buffer);
      }

      // Create image record
      const imageRequest: CreatePartImageRequest = {
        partId,
        imageUrl,
        thumbnailUrl,
        imageType,
        altText,
        altTextAr,
        sortOrder,
        fileSize: processedImage.buffer.length,
        dimensions: processedImage.dimensions,
        format: processedImage.format,
        uploadedBy,
        isActive: true,
      };

      const image = await this.imageModel.createPartImage(imageRequest);

      return {
        image,
        optimization: processedImage.optimization,
      };
    } catch (error) {
      console.error('Error uploading image:', error);
      throw error;
    }
  }

  /**
   * Bulk upload images for a part
   */
  async bulkUploadImages(request: BulkImageUploadRequest): Promise<{
    successful: Array<{ image: PartImage; optimization: ImageOptimizationResult }>;
    failed: Array<{ index: number; error: string }>;
  }> {
    try {
      const { partId, images, uploadedBy } = request;

      // Validate part exists
      const part = await this.partsModel.getPartById(partId);
      if (!part) {
        throw new Error('Part not found');
      }

      const successful: Array<{ image: PartImage; optimization: ImageOptimizationResult }> = [];
      const failed: Array<{ index: number; error: string }> = [];

      for (let i = 0; i < images.length; i++) {
        try {
          const uploadRequest: ImageUploadRequest = {
            partId,
            imageFile: images[i].file,
            imageType: images[i].imageType || 'gallery',
            altText: images[i].altText,
            altTextAr: images[i].altTextAr,
            uploadedBy,
            sortOrder: i,
          };

          const result = await this.uploadImage(uploadRequest);
          successful.push(result);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          failed.push({ index: i, error: errorMessage });
          console.error(`Error uploading image ${i}:`, error);
        }
      }

      return { successful, failed };
    } catch (error) {
      console.error('Error in bulk image upload:', error);
      throw error;
    }
  }

  /**
   * Update an image
   */
  async updateImage(
    imageId: string,
    updateData: UpdatePartImageRequest
  ): Promise<PartImage> {
    try {
      return await this.imageModel.updatePartImage(imageId, updateData);
    } catch (error) {
      console.error('Error updating image:', error);
      throw error;
    }
  }

  /**
   * Delete an image
   */
  async deleteImage(imageId: string, deleteFiles = false): Promise<boolean> {
    try {
      const image = await this.imageModel.getImageById(imageId);
      if (!image) {
        throw new Error('Image not found');
      }

      // Delete database record
      const success = await this.imageModel.deleteImage(imageId);

      if (success && deleteFiles) {
        // Delete physical files
        await this.deleteImageFiles(image);
      }

      return success;
    } catch (error) {
      console.error('Error deleting image:', error);
      throw error;
    }
  }

  /**
   * Reorder images for a part
   */
  async reorderImages(
    partId: string,
    imageOrders: Array<{ imageId: string; sortOrder: number }>
  ): Promise<PartImage[]> {
    try {
      return await this.imageModel.reorderPartImages(partId, imageOrders);
    } catch (error) {
      console.error('Error reordering images:', error);
      throw error;
    }
  }

  /**
   * Set main image for a part
   */
  async setMainImage(partId: string, imageId: string): Promise<PartImage> {
    try {
      return await this.imageModel.setMainImage(partId, imageId);
    } catch (error) {
      console.error('Error setting main image:', error);
      throw error;
    }
  }

  // =================================
  // Image Processing Operations
  // =================================

  /**
   * Process and optimize image
   */
  private async processImage(
    imageFile: Buffer | Express.Multer.File,
    options: ImageProcessingOptions = {}
  ): Promise<{
    buffer: Buffer;
    format: string;
    dimensions: { width: number; height: number };
    thumbnail?: { buffer: Buffer; dimensions: { width: number; height: number } };
    optimization: ImageOptimizationResult;
  }> {
    try {
      const {
        maxWidth = 1200,
        maxHeight = 1200,
        quality = 85,
        format = 'jpeg',
        generateThumbnail = false,
        thumbnailSize = 300,
      } = options;

      // Get buffer from file
      const buffer = Buffer.isBuffer(imageFile)
        ? imageFile
        : (imageFile as Express.Multer.File).buffer;

      // Get original image info
      const originalImage = sharp(buffer);
      const originalMetadata = await originalImage.metadata();
      const originalSize = buffer.length;

      // Resize and optimize main image
      let processedImage = originalImage
        .resize(maxWidth, maxHeight, {
          fit: 'inside',
          withoutEnlargement: true,
        });

      // Convert format and apply quality
      if (format === 'jpeg') {
        processedImage = processedImage.jpeg({ quality });
      } else if (format === 'png') {
        processedImage = processedImage.png({ quality });
      } else if (format === 'webp') {
        processedImage = processedImage.webp({ quality });
      }

      const processedBuffer = await processedImage.toBuffer();
      const processedMetadata = await sharp(processedBuffer).metadata();

      // Generate thumbnail if requested
      let thumbnail;
      if (generateThumbnail) {
        const thumbnailBuffer = await originalImage
          .resize(thumbnailSize, thumbnailSize, {
            fit: 'inside',
            withoutEnlargement: true,
          })
          .jpeg({ quality: 80 })
          .toBuffer();

        const thumbnailMetadata = await sharp(thumbnailBuffer).metadata();
        thumbnail = {
          buffer: thumbnailBuffer,
          dimensions: {
            width: thumbnailMetadata.width || 0,
            height: thumbnailMetadata.height || 0,
          },
        };
      }

      const optimization = {
        originalSize,
        optimizedSize: processedBuffer.length,
        compressionRatio: ((originalSize - processedBuffer.length) / originalSize) * 100,
        originalFormat: originalMetadata.format || 'unknown',
        optimizedFormat: processedMetadata.format || 'unknown',
        dimensions: {
          original: {
            width: originalMetadata.width || 0,
            height: originalMetadata.height || 0,
          },
          optimized: {
            width: processedMetadata.width || 0,
            height: processedMetadata.height || 0,
          },
        },
        thumbnail: thumbnail ? {
          url: ``, // Will be filled later
          size: thumbnail.buffer.length,
        } : undefined,
      };

      return {
        buffer: processedBuffer,
        format: processedMetadata.format || 'jpeg',
        dimensions: {
          width: processedMetadata.width || 0,
          height: processedMetadata.height || 0,
        },
        thumbnail,
        optimization,
      };
    } catch (error) {
      console.error('Error processing image:', error);
      throw new Error(`Image processing failed: ${error.message}`);
    }
  }

  /**
   * Validate image file
   */
  async validateImageFile(imageFile: Buffer | Express.Multer.File): Promise<{
    isValid: boolean;
    format?: string;
    dimensions?: { width: number; height: number };
    size: number;
    error?: string;
  }> {
    try {
      const buffer = Buffer.isBuffer(imageFile)
        ? imageFile
        : (imageFile as Express.Multer.File).buffer;

      const size = buffer.length;
      const maxSize = config.partsService?.maxImageSize || 10 * 1024 * 1024; // 10MB

      if (size > maxSize) {
        return {
          isValid: false,
          size,
          error: `Image size exceeds maximum allowed size of ${maxSize / 1024 / 1024}MB`,
        };
      }

      const image = sharp(buffer);
      const metadata = await image.metadata();

      const allowedFormats = config.partsService?.allowedImageTypes || [
        'image/jpeg',
        'image/png',
        'image/webp',
      ];

      const mimeType = `image/${metadata.format}`;
      if (!allowedFormats.includes(mimeType)) {
        return {
          isValid: false,
          size,
          format: metadata.format,
          error: `Image format ${metadata.format} is not allowed`,
        };
      }

      return {
        isValid: true,
        format: metadata.format,
        dimensions: {
          width: metadata.width || 0,
          height: metadata.height || 0,
        },
        size,
      };
    } catch (error) {
      return {
        isValid: false,
        size: Buffer.isBuffer(imageFile) ? imageFile.length : 0,
        error: 'Invalid image file or corrupted image',
      };
    }
  }

  // =================================
  // File Management Operations
  // =================================

  /**
   * Generate unique filename
   */
  private generateFilename(format: string): string {
    const timestamp = Date.now();
    const uuid = uuidv4().substring(0, 8);
    return `${timestamp}_${uuid}.${format}`;
  }

  /**
   * Ensure upload directory exists
   */
  private async ensureUploadDirectory(): Promise<void> {
    try {
      await fs.mkdir(this.uploadPath, { recursive: true });
      await fs.mkdir(path.join(this.uploadPath, 'thumbnails'), { recursive: true });
    } catch (error) {
      console.error('Error creating upload directories:', error);
    }
  }

  /**
   * Save image file to disk
   */
  private async saveImageFile(filename: string, buffer: Buffer): Promise<void> {
    const filePath = path.join(this.uploadPath, filename);
    await fs.writeFile(filePath, buffer);
  }

  /**
   * Save thumbnail file to disk
   */
  private async saveThumbnailFile(filename: string, buffer: Buffer): Promise<void> {
    const thumbnailPath = path.join(this.uploadPath, 'thumbnails', filename);
    await fs.writeFile(thumbnailPath, buffer);
  }

  /**
   * Delete image files from disk
   */
  private async deleteImageFiles(image: PartImage): Promise<void> {
    try {
      const filename = path.basename(image.imageUrl);
      const filePath = path.join(this.uploadPath, filename);

      // Delete main image
      await fs.unlink(filePath).catch(() => {}); // Ignore if file doesn't exist

      // Delete thumbnail if exists
      if (image.thumbnailUrl) {
        const thumbnailFilename = path.basename(image.thumbnailUrl);
        const thumbnailPath = path.join(this.uploadPath, 'thumbnails', thumbnailFilename);
        await fs.unlink(thumbnailPath).catch(() => {}); // Ignore if file doesn't exist
      }
    } catch (error) {
      console.error('Error deleting image files:', error);
    }
  }

  // =================================
  // Image Retrieval Operations
  // =================================

  /**
   * Get images for a part
   */
  async getPartImages(
    partId: string,
    options: {
      imageType?: 'main' | 'gallery' | 'detail' | 'technical' | 'installation';
      activeOnly?: boolean;
    } = {}
  ): Promise<PartImage[]> {
    try {
      return await this.imageModel.getPartImages(partId, options);
    } catch (error) {
      console.error('Error getting part images:', error);
      throw error;
    }
  }

  /**
   * Get main image for a part
   */
  async getMainImage(partId: string): Promise<PartImage | null> {
    try {
      return await this.imageModel.getMainImage(partId);
    } catch (error) {
      console.error('Error getting main image:', error);
      throw error;
    }
  }

  /**
   * Get gallery images for a part
   */
  async getGalleryImages(partId: string, limit = 10): Promise<PartImage[]> {
    try {
      return await this.imageModel.getGalleryImages(partId, limit);
    } catch (error) {
      console.error('Error getting gallery images:', error);
      throw error;
    }
  }

  /**
   * Get image by ID
   */
  async getImageById(imageId: string): Promise<PartImage | null> {
    try {
      return await this.imageModel.getImageById(imageId);
    } catch (error) {
      console.error('Error getting image by ID:', error);
      throw error;
    }
  }

  // =================================
  // Image Analytics and Statistics
  // =================================

  /**
   * Get image statistics
   */
  async getImageStatistics(partId?: string): Promise<{
    totalImages: number;
    activeImages: number;
    imagesByType: Record<string, number>;
    totalFileSize: number;
    averageFileSize: number;
    mostCommonFormat: string;
    storageUsage: {
      used: number;
      available: number;
      percentage: number;
    };
  }> {
    try {
      const stats = await this.imageModel.getImageStatistics(partId);

      // Calculate storage usage
      const used = stats.totalFileSize;
      const available = 100 * 1024 * 1024 * 1024; // 100GB placeholder
      const percentage = (used / available) * 100;

      return {
        ...stats,
        storageUsage: {
          used,
          available,
          percentage,
        },
      };
    } catch (error) {
      console.error('Error getting image statistics:', error);
      throw error;
    }
  }

  /**
   * Optimize all images for a part
   */
  async optimizePartImages(partId: string): Promise<{
    totalImages: number;
    optimized: number;
    failed: number;
    spaceSaved: number;
  }> {
    try {
      const images = await this.imageModel.getPartImages(partId);
      let optimized = 0;
      let failed = 0;
      let spaceSaved = 0;

      for (const image of images) {
        try {
          // This would typically re-process existing images
          // For now, just count them as already optimized
          optimized++;
        } catch (error) {
          failed++;
          console.error(`Error optimizing image ${image.id}:`, error);
        }
      }

      return {
        totalImages: images.length,
        optimized,
        failed,
        spaceSaved,
      };
    } catch (error) {
      console.error('Error optimizing part images:', error);
      throw error;
    }
  }

  /**
   * Cleanup unused images
   */
  async cleanupUnusedImages(): Promise<{
    totalUnused: number;
    deleted: number;
    spaceRecovered: number;
  }> {
    try {
      const unusedImages = await this.imageModel.getUnusedImages();
      let deleted = 0;
      let spaceRecovered = 0;

      for (const image of unusedImages) {
        try {
          await this.deleteImage(image.id, true);
          deleted++;
          spaceRecovered += image.fileSize;
        } catch (error) {
          console.error(`Error deleting unused image ${image.id}:`, error);
        }
      }

      return {
        totalUnused: unusedImages.length,
        deleted,
        spaceRecovered,
      };
    } catch (error) {
      console.error('Error cleaning up unused images:', error);
      throw error;
    }
  }

  /**
   * Update image alt text with AI-generated descriptions
   */
  async generateImageAltText(imageId: string, language: 'en' | 'ar' = 'en'): Promise<{
    altText: string;
    confidence: number;
  }> {
    try {
      const image = await this.imageModel.getImageById(imageId);
      if (!image) {
        throw new Error('Image not found');
      }

      // This would integrate with an AI service for image recognition
      // For now, return a placeholder
      const altText = language === 'ar'
        ? 'صورة قطعة غيار للسيارات'
        : 'Automotive spare part image';

      await this.imageModel.updateImageAltText(
        imageId,
        language === 'en' ? altText : undefined,
        language === 'ar' ? altText : undefined
      );

      return {
        altText,
        confidence: 0.8, // Placeholder confidence score
      };
    } catch (error) {
      console.error('Error generating image alt text:', error);
      throw error;
    }
  }
}

export default ImageService;