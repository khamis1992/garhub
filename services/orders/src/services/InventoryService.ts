import { logger } from '../config/logger';
import axios from 'axios';
import { getConfig } from '../config/config';

const config = getConfig();

export interface InventoryAvailability {
  listingId: string;
  partId: string;
  availableQuantity: number;
  reservedQuantity: number;
  totalQuantity: number;
  unitPrice: number;
  currency: string;
  condition?: string;
  location?: string;
  estimatedShippingDays?: number;
}

export interface ReservationRequest {
  listingId: string;
  quantity: number;
  referenceId: string;
  reason: string;
  expiresAt?: Date;
}

export interface Reservation {
  id: string;
  listingId: string;
  quantity: number;
  referenceId: string;
  reason: string;
  status: 'active' | 'expired' | 'fulfilled' | 'cancelled';
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export class InventoryService {
  private readonly inventoryServiceUrl: string;

  constructor() {
    this.inventoryServiceUrl = config.services.inventory;
  }

  async getListingAvailability(listingId: string): Promise<InventoryAvailability | null> {
    try {
      const response = await axios.get(
        `${this.inventoryServiceUrl}/api/listings/${listingId}/availability`,
        {
          timeout: 5000,
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return response.data.data || null;

    } catch (error) {
      logger.error('Error fetching listing availability', {
        listingId,
        error: error.message
      });
      return null;
    }
  }

  async getListingsAvailability(listingIds: string[]): Promise<Record<string, InventoryAvailability>> {
    try {
      const response = await axios.post(
        `${this.inventoryServiceUrl}/api/listings/availability/batch`,
        { listingIds },
        {
          timeout: 10000,
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return response.data.data || {};

    } catch (error) {
      logger.error('Error fetching batch listing availability', {
        listingIds,
        error: error.message
      });
      return {};
    }
  }

  async reserveInventory(
    listingId: string,
    quantity: number,
    referenceId: string,
    reason: string,
    expiresAt?: Date
  ): Promise<Reservation | null> {
    try {
      const reservationData: ReservationRequest = {
        listingId,
        quantity,
        referenceId,
        reason,
        expiresAt
      };

      const response = await axios.post(
        `${this.inventoryServiceUrl}/api/reservations`,
        reservationData,
        {
          timeout: 5000,
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return response.data.data || null;

    } catch (error) {
      logger.error('Error reserving inventory', {
        listingId,
        quantity,
        referenceId,
        reason,
        error: error.message
      });
      return null;
    }
  }

  async releaseReservation(reservationId: string, quantity?: number): Promise<boolean> {
    try {
      const response = await axios.delete(
        `${this.inventoryServiceUrl}/api/reservations/${reservationId}`,
        {
          data: { quantity },
          timeout: 5000,
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return response.status === 200;

    } catch (error) {
      logger.error('Error releasing reservation', {
        reservationId,
        quantity,
        error: error.message
      });
      return false;
    }
  }

  async fulfillReservation(reservationId: string, quantity: number): Promise<boolean> {
    try {
      const response = await axios.patch(
        `${this.inventoryServiceUrl}/api/reservations/${reservationId}/fulfill`,
        { quantity },
        {
          timeout: 5000,
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return response.status === 200;

    } catch (error) {
      logger.error('Error fulfilling reservation', {
        reservationId,
        quantity,
        error: error.message
      });
      return false;
    }
  }

  async getReservation(reservationId: string): Promise<Reservation | null> {
    try {
      const response = await axios.get(
        `${this.inventoryServiceUrl}/api/reservations/${reservationId}`,
        {
          timeout: 5000,
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return response.data.data || null;

    } catch (error) {
      logger.error('Error fetching reservation', {
        reservationId,
        error: error.message
      });
      return null;
    }
  }

  async getReservationsByReference(referenceId: string): Promise<Reservation[]> {
    try {
      const response = await axios.get(
        `${this.inventoryServiceUrl}/api/reservations/reference/${referenceId}`,
        {
          timeout: 5000,
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return response.data.data || [];

    } catch (error) {
      logger.error('Error fetching reservations by reference', {
        referenceId,
        error: error.message
      });
      return [];
    }
  }

  async decreaseStock(listingId: string, quantity: number, reason?: string): Promise<boolean> {
    try {
      const response = await axios.post(
        `${this.inventoryServiceUrl}/api/listings/${listingId}/decrease`,
        { quantity, reason },
        {
          timeout: 5000,
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return response.status === 200;

    } catch (error) {
      logger.error('Error decreasing stock', {
        listingId,
        quantity,
        reason,
        error: error.message
      });
      return false;
    }
  }

  async increaseStock(listingId: string, quantity: number, reason?: string): Promise<boolean> {
    try {
      const response = await axios.post(
        `${this.inventoryServiceUrl}/api/listings/${listingId}/increase`,
        { quantity, reason },
        {
          timeout: 5000,
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return response.status === 200;

    } catch (error) {
      logger.error('Error increasing stock', {
        listingId,
        quantity,
        reason,
        error: error.message
      });
      return false;
    }
  }

  async checkStockLevels(listingIds: string[]): Promise<Record<string, {
    currentStock: number;
    reservedStock: number;
    availableStock: number;
    reorderLevel: number;
    needsReorder: boolean;
  }>> {
    try {
      const response = await axios.post(
        `${this.inventoryServiceUrl}/api/stock/check`,
        { listingIds },
        {
          timeout: 10000,
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );

      return response.data.data || {};

    } catch (error) {
      logger.error('Error checking stock levels', {
        listingIds,
        error: error.message
      });
      return {};
    }
  }
}