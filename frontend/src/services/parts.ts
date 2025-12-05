import apiClient from './api';
import { API_ENDPOINTS } from '@/utils/constants';
import type {
  Part,
  Category,
  Brand,
  PartSearchRequest,
  PartSearchResponse,
  VinDecodeRequest,
  VinDecodeResponse,
  CompatibilityCheckRequest,
  CompatibilityCheckResponse,
  Review,
  UploadedFile,
} from '@/types/parts';
import type { ApiResponse, PaginatedResponse } from '@/types/api';

class PartsService {
  // Search parts
  async searchParts(searchRequest: PartSearchRequest): Promise<PartSearchResponse> {
    try {
      const response = await apiClient.get<PartSearchResponse>(
        API_ENDPOINTS.PARTS.PARTS,
        { params: searchRequest }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to search parts');
    } catch (error) {
      console.error('Search parts error:', error);
      throw error;
    }
  }

  // Get part by ID
  async getPartById(id: string): Promise<Part> {
    try {
      const response = await apiClient.get<Part>(
        `${API_ENDPOINTS.PARTS.PARTS}/${id}`
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get part');
    } catch (error) {
      console.error('Get part error:', error);
      throw error;
    }
  }

  // Create new part
  async createPart(partData: Partial<Part>): Promise<Part> {
    try {
      const response = await apiClient.post<Part>(
        API_ENDPOINTS.PARTS.PARTS,
        partData
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to create part');
    } catch (error) {
      console.error('Create part error:', error);
      throw error;
    }
  }

  // Update part
  async updatePart(id: string, partData: Partial<Part>): Promise<Part> {
    try {
      const response = await apiClient.put<Part>(
        `${API_ENDPOINTS.PARTS.PARTS}/${id}`,
        partData
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to update part');
    } catch (error) {
      console.error('Update part error:', error);
      throw error;
    }
  }

  // Delete part
  async deletePart(id: string): Promise<void> {
    try {
      const response = await apiClient.delete(
        `${API_ENDPOINTS.PARTS.PARTS}/${id}`
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to delete part');
      }
    } catch (error) {
      console.error('Delete part error:', error);
      throw error;
    }
  }

  // Get parts by category
  async getPartsByCategory(
    categoryId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<PaginatedResponse<Part>> {
    try {
      const response = await apiClient.get<PaginatedResponse<Part>>(
        `${API_ENDPOINTS.PARTS.CATEGORIES}/${categoryId}/parts`,
        { params: { page, limit } }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get parts by category');
    } catch (error) {
      console.error('Get parts by category error:', error);
      throw error;
    }
  }

  // Get parts by brand
  async getPartsByBrand(
    brandId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<PaginatedResponse<Part>> {
    try {
      const response = await apiClient.get<PaginatedResponse<Part>>(
        `${API_ENDPOINTS.PARTS.BRANDS}/${brandId}/parts`,
        { params: { page, limit } }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get parts by brand');
    } catch (error) {
      console.error('Get parts by brand error:', error);
      throw error;
    }
  }

  // Get categories
  async getCategories(): Promise<Category[]> {
    try {
      const response = await apiClient.get<Category[]>(
        API_ENDPOINTS.PARTS.CATEGORIES
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get categories');
    } catch (error) {
      console.error('Get categories error:', error);
      throw error;
    }
  }

  // Get category by ID
  async getCategoryById(id: string): Promise<Category> {
    try {
      const response = await apiClient.get<Category>(
        `${API_ENDPOINTS.PARTS.CATEGORIES}/${id}`
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get category');
    } catch (error) {
      console.error('Get category error:', error);
      throw error;
    }
  }

  // Get brands
  async getBrands(): Promise<Brand[]> {
    try {
      const response = await apiClient.get<Brand[]>(
        API_ENDPOINTS.PARTS.BRANDS
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get brands');
    } catch (error) {
      console.error('Get brands error:', error);
      throw error;
    }
  }

  // Get brand by ID
  async getBrandById(id: string): Promise<Brand> {
    try {
      const response = await apiClient.get<Brand>(
        `${API_ENDPOINTS.PARTS.BRANDS}/${id}`
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get brand');
    } catch (error) {
      console.error('Get brand error:', error);
      throw error;
    }
  }

  // Upload part images
  async uploadPartImages(
    partId: string,
    files: File[],
    onProgress?: (progress: number) => void
  ): Promise<UploadedFile[]> {
    try {
      const uploadPromises = files.map((file, index) =>
        apiClient.upload(
          `${API_ENDPOINTS.PARTS.IMAGES}/${partId}`,
          file,
          (progress) => {
            const overallProgress = Math.round(
              ((index * 100) + progress) / files.length
            );
            onProgress?.(overallProgress);
          },
          { type: file.type.includes('image') ? 'product' : 'document' }
        )
      );

      const responses = await Promise.all(uploadPromises);
      return responses.map((response) => response.data as UploadedFile);
    } catch (error) {
      console.error('Upload part images error:', error);
      throw error;
    }
  }

  // Delete part image
  async deletePartImage(partId: string, imageId: string): Promise<void> {
    try {
      const response = await apiClient.delete(
        `${API_ENDPOINTS.PARTS.IMAGES}/${partId}/${imageId}`
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to delete image');
      }
    } catch (error) {
      console.error('Delete part image error:', error);
      throw error;
    }
  }

  // Get part reviews
  async getPartReviews(
    partId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<PaginatedResponse<Review>> {
    try {
      const response = await apiClient.get<PaginatedResponse<Review>>(
        `${API_ENDPOINTS.PARTS.REVIEWS}/${partId}`,
        { params: { page, limit } }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get part reviews');
    } catch (error) {
      console.error('Get part reviews error:', error);
      throw error;
    }
  }

  // Create part review
  async createPartReview(partId: string, reviewData: Partial<Review>): Promise<Review> {
    try {
      const response = await apiClient.post<Review>(
        `${API_ENDPOINTS.PARTS.REVIEWS}/${partId}`,
        reviewData
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to create review');
    } catch (error) {
      console.error('Create part review error:', error);
      throw error;
    }
  }

  // Update part review
  async updatePartReview(partId: string, reviewId: string, reviewData: Partial<Review>): Promise<Review> {
    try {
      const response = await apiClient.put<Review>(
        `${API_ENDPOINTS.PARTS.REVIEWS}/${partId}/${reviewId}`,
        reviewData
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to update review');
    } catch (error) {
      console.error('Update part review error:', error);
      throw error;
    }
  }

  // Delete part review
  async deletePartReview(partId: string, reviewId: string): Promise<void> {
    try {
      const response = await apiClient.delete(
        `${API_ENDPOINTS.PARTS.REVIEWS}/${partId}/${reviewId}`
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to delete review');
      }
    } catch (error) {
      console.error('Delete part review error:', error);
      throw error;
    }
  }

  // Get part comparisons
  async getPartComparisons(partIds: string[]): Promise<Part[]> {
    try {
      const response = await apiClient.post<Part[]>(
        API_ENDPOINTS.PARTS.COMPARISONS,
        { partIds }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get part comparisons');
    } catch (error) {
      console.error('Get part comparisons error:', error);
      throw error;
    }
  }

  // Get popular parts
  async getPopularParts(limit: number = 20): Promise<Part[]> {
    try {
      const response = await apiClient.get<Part[]>(
        `${API_ENDPOINTS.PARTS.PARTS}/popular`,
        { params: { limit } }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get popular parts');
    } catch (error) {
      console.error('Get popular parts error:', error);
      throw error;
    }
  }

  // Get trending parts
  async getTrendingParts(limit: number = 20): Promise<Part[]> {
    try {
      const response = await apiClient.get<Part[]>(
        `${API_ENDPOINTS.PARTS.PARTS}/trending`,
        { params: { limit } }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get trending parts');
    } catch (error) {
      console.error('Get trending parts error:', error);
      throw error;
    }
  }

  // Get recently viewed parts (would need user context)
  async getRecentlyViewedParts(limit: number = 10): Promise<Part[]> {
    try {
      const response = await apiClient.get<Part[]>(
        `${API_ENDPOINTS.PARTS.PARTS}/recently-viewed`,
        { params: { limit } }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get recently viewed parts');
    } catch (error) {
      console.error('Get recently viewed parts error:', error);
      throw error;
    }
  }

  // Get related parts
  async getRelatedParts(partId: string, limit: number = 10): Promise<Part[]> {
    try {
      const response = await apiClient.get<Part[]>(
        `${API_ENDPOINTS.PARTS.PARTS}/${partId}/related`,
        { params: { limit } }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get related parts');
    } catch (error) {
      console.error('Get related parts error:', error);
      throw error;
    }
  }

  // Get compatible parts
  async getCompatibleParts(vehicleData: {
    make: string;
    model: string;
    year: number;
    trim?: string;
    engine?: string;
  }, limit: number = 20): Promise<Part[]> {
    try {
      const response = await apiClient.get<Part[]>(
        `${API_ENDPOINTS.PARTS.PARTS}/compatible`,
        { params: { ...vehicleData, limit } }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get compatible parts');
    } catch (error) {
      console.error('Get compatible parts error:', error);
      throw error;
    }
  }

  // Get parts on sale
  async getPartsOnSale(limit: number = 20): Promise<Part[]> {
    try {
      const response = await apiClient.get<Part[]>(
        `${API_ENDPOINTS.PARTS.PARTS}/on-sale`,
        { params: { limit } }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get parts on sale');
    } catch (error) {
      console.error('Get parts on sale error:', error);
      throw error;
    }
  }

  // Search suggestions
  async getSearchSuggestions(query: string, limit: number = 10): Promise<string[]> {
    try {
      const response = await apiClient.get<string[]>(
        `${API_ENDPOINTS.PARTS.PARTS}/suggestions`,
        { params: { q: query, limit } }
      );

      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'Failed to get search suggestions');
    } catch (error) {
      console.error('Get search suggestions error:', error);
      throw error;
    }
  }

  // Track part view
  async trackPartView(partId: string): Promise<void> {
    try {
      await apiClient.post(`${API_ENDPOINTS.PARTS.PARTS}/${partId}/view`);
    } catch (error) {
      console.error('Track part view error:', error);
      // Don't throw error for tracking
    }
  }

  // Bulk operations
  async bulkUpdateParts(partIds: string[], updateData: Partial<Part>): Promise<void> {
    try {
      const response = await apiClient.post(
        `${API_ENDPOINTS.PARTS.PARTS}/bulk-update`,
        { partIds, updateData }
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to bulk update parts');
      }
    } catch (error) {
      console.error('Bulk update parts error:', error);
      throw error;
    }
  }

  async bulkDeleteParts(partIds: string[]): Promise<void> {
    try {
      const response = await apiClient.post(
        `${API_ENDPOINTS.PARTS.PARTS}/bulk-delete`,
        { partIds }
      );

      if (!response.success) {
        throw new Error(response.message || 'Failed to bulk delete parts');
      }
    } catch (error) {
      console.error('Bulk delete parts error:', error);
      throw error;
    }
  }
}

// Create singleton instance
const partsService = new PartsService();

export default partsService;