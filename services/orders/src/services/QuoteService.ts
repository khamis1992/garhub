import { QuoteModel, Quote, RFQ, CreateQuoteRequest, RFQItem } from '../models/Quote';
import { NotificationService } from './NotificationService';
import { logger } from '../config/logger';
import { EventEmitter } from 'events';

export interface QuoteProcessingOptions {
  sendNotifications?: boolean;
  validatePricing?: boolean;
  checkInventory?: boolean;
}

export class QuoteService extends EventEmitter {
  constructor(
    private quoteModel: QuoteModel,
    private notificationService: NotificationService
  ) {
    super();
  }

  async createRFQ(data: {
    userId?: string;
    tenantId?: string;
    guestEmail?: string;
    title: string;
    description?: string;
    currency: string;
    deadline?: Date;
    priority: string;
    shippingAddressId?: string;
    paymentTerms?: string;
    deliveryTerms?: string;
    notes?: string;
    items: {
      partId: string;
      partName: string;
      partNumber: string;
      brandName?: string;
      quantity: number;
      condition?: string;
      notes?: string;
      vehicleInfo?: Record<string, any>;
    }[];
    metadata?: Record<string, any>;
  }): Promise<RFQ> {
    try {
      logger.info('Creating RFQ', {
        userId: data.userId,
        title: data.title,
        itemCount: data.items.length
      });

      const rfq = await this.quoteModel.createRFQ(data);

      // Notify suppliers about the new RFQ
      await this.notifySuppliersAboutRFQ(rfq);

      // Emit RFQ created event
      this.emit('rfq-created', { rfq });

      logger.info('RFQ created successfully', {
        rfqId: rfq.id,
        rfqNumber: rfq.rfqNumber
      });

      return rfq;

    } catch (error) {
      logger.error('Error creating RFQ', { error: error.message, data });
      this.emit('rfq-creation-failed', { data, error });
      throw error;
    }
  }

  async createQuote(
    data: CreateQuoteRequest,
    options: QuoteProcessingOptions = {}
  ): Promise<Quote> {
    const {
      sendNotifications = true,
      validatePricing = true,
      checkInventory = true
    } = options;

    try {
      logger.info('Creating quote', {
        rfqId: data.rfqId,
        userId: data.userId,
        itemCount: data.items.length
      });

      // Validate pricing if required
      if (validatePricing) {
        await this.validateQuotePricing(data);
      }

      // Check inventory if required
      if (checkInventory) {
        await this.checkQuoteInventory(data.items);
      }

      const quote = await this.quoteModel.createQuote(data);

      // Send notifications if required
      if (sendNotifications) {
        await this.sendQuoteNotifications(quote);
      }

      // Emit quote created event
      this.emit('quote-created', { quote });

      logger.info('Quote created successfully', {
        quoteId: quote.id,
        quoteNumber: quote.quoteNumber
      });

      return quote;

    } catch (error) {
      logger.error('Error creating quote', { error: error.message, data });
      this.emit('quote-creation-failed', { data, error });
      throw error;
    }
  }

  async getQuoteById(quoteId: string, userId?: string): Promise<Quote | null> {
    const quote = await this.quoteModel.getQuoteById(quoteId, userId);

    // Check if quote has expired and update status
    if (quote && quote.status === 'submitted' && new Date() > quote.validUntil) {
      await this.quoteModel.updateQuoteStatus(
        quote.id,
        'expired',
        'Quote expired automatically',
        undefined
      );
      quote.status = 'expired';
    }

    return quote;
  }

  async getQuotesByUser(
    userId: string,
    options: {
      status?: string;
      type?: string;
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{ quotes: Quote[]; total: number }> {
    return this.quoteModel.getQuotesByUser(userId, options);
  }

  async getRFQById(rfqId: string, userId?: string): Promise<RFQ | null> {
    const rfq = await this.quoteModel.getRFQById(rfqId, userId);

    // Check if RFQ has passed deadline and update status
    if (rfq && rfq.status === 'open' && rfq.deadline && new Date() > rfq.deadline) {
      await this.updateRFQStatus(rfqId, 'closed', 'RFQ deadline passed');
      rfq.status = 'closed';
    }

    return rfq;
  }

  async getRFQsByUser(
    userId: string,
    options: {
      status?: string;
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{ rfqs: RFQ[]; total: number }> {
    return this.quoteModel.getRFQsByUser(userId, options);
  }

  async getOpenRFQs(options: {
    currency?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ rfqs: RFQ[]; total: number }> {
    return this.quoteModel.getOpenRFQs(options);
  }

  async getQuotesForRFQ(rfqId: string): Promise<Quote[]> {
    return this.quoteModel.getQuotesForRFQ(rfqId);
  }

  async updateQuoteStatus(
    quoteId: string,
    status: string,
    notes?: string,
    updatedBy?: string
  ): Promise<void> {
    await this.quoteModel.updateQuoteStatus(quoteId, status as any, notes, updatedBy);

    const quote = await this.quoteModel.getQuoteById(quoteId);
    if (quote) {
      this.emit('quote-status-updated', { quote, status, notes, updatedBy });
      await this.sendQuoteStatusNotification(quote, status, notes);
    }
  }

  async updateRFQStatus(
    rfqId: string,
    status: string,
    notes?: string,
    updatedBy?: string
  ): Promise<void> {
    // This would need to be implemented in the model
    // For now, emit the event
    this.emit('rfq-status-updated', { rfqId, status, notes, updatedBy });
  }

  async compareQuotes(rfqId: string): Promise<{
    rfq: RFQ;
    quotes: Array<{
      quote: Quote;
      items: any[];
      totalAmount: number;
      leadTime: number;
      supplier: string;
      rating: number;
      advantages: string[];
      disadvantages: string[];
    }>;
    recommendation: {
      bestValue: string;
      fastestDelivery: string;
      highestRated: string;
    };
  }> {
    const rfq = await this.quoteModel.getRFQById(rfqId);
    if (!rfq) {
      throw new Error('RFQ not found');
    }

    const quotes = await this.quoteModel.getQuotesForRFQ(rfqId);
    const validQuotes = quotes.filter(quote => quote.status === 'submitted');

    const comparison = await Promise.all(
      validQuotes.map(async (quote) => {
        const items = await this.quoteModel.getQuoteItems(quote.id);
        const averageLeadTime = this.calculateAverageLeadTime(items);

        return {
          quote,
          items,
          totalAmount: quote.totalAmount,
          leadTime: averageLeadTime,
          supplier: items[0]?.supplierName || 'Unknown',
          rating: await this.getSupplierRating(items[0]?.supplierId),
          advantages: this.getQuoteAdvantages(quote, items),
          disadvantages: this.getQuoteDisadvantages(quote, items)
        };
      })
    );

    const recommendation = this.generateRecommendations(comparison);

    return {
      rfq,
      quotes: comparison,
      recommendation
    };
  }

  async convertQuoteToOrder(
    quoteId: string,
    orderData: {
      userId?: string;
      shippingAddressId?: string;
      billingAddressId?: string;
      paymentMethod?: string;
      notes?: string;
    }
  ): Promise<any> {
    const quote = await this.quoteModel.getQuoteById(quoteId);
    if (!quote) {
      throw new Error('Quote not found');
    }

    if (quote.status !== 'submitted') {
      throw new Error('Only submitted quotes can be converted to orders');
    }

    if (new Date() > quote.validUntil) {
      throw new Error('Quote has expired');
    }

    const items = await this.quoteModel.getQuoteItems(quoteId);

    // Convert quote items to order items
    const orderItems = items.map(item => ({
      listingId: item.listingId || '',
      partId: item.partId,
      partName: item.partName,
      partNumber: item.partNumber,
      brandName: item.brandName,
      sku: item.sku,
      listingTitle: item.description,
      unitPrice: item.unitPrice,
      unitTax: item.unitTax,
      unitShipping: item.unitShipping,
      unitDiscount: item.unitDiscount,
      quantity: item.quantity,
      vehicleInfo: item.vehicleInfo,
      compatibilityNotes: item.compatibilityNotes,
      supplierId: item.supplierId,
      supplierName: item.supplierName,
      warrantyApplies: item.warrantyPeriodMonths ? item.warrantyPeriodMonths > 0 : true,
      warrantyPeriodMonths: item.warrantyPeriodMonths
    }));

    // Create order request
    const createOrderRequest = {
      userId: orderData.userId || quote.userId,
      tenantId: quote.tenantId,
      guestEmail: quote.guestEmail,
      orderType: 'quote_to_order' as const,
      orderSource: 'web' as const,
      currency: quote.currency,
      items: orderItems,
      shippingAddressId: orderData.shippingAddressId || quote.shippingAddressId,
      billingAddressId: orderData.billingAddressId || quote.billingAddressId,
      shippingMethodId: quote.shippingMethod,
      paymentTerms: quote.paymentTerms,
      deliveryTerms: quote.deliveryTerms,
      paymentMethod: orderData.paymentMethod,
      notes: orderData.notes || quote.notes,
      metadata: {
        ...quote.metadata,
        sourceQuoteId: quoteId,
        sourceQuoteNumber: quote.quoteNumber
      }
    };

    // Update quote status
    await this.quoteModel.updateQuoteStatus(
      quoteId,
      'converted_to_order',
      'Quote converted to order',
      undefined
    );

    // Emit quote converted event
    this.emit('quote-converted-to-order', { quote, orderRequest: createOrderRequest });

    // Return order request (the actual order creation will be handled by OrderService)
    return createOrderRequest;
  }

  async getQuoteAnalytics(
    userId?: string,
    options: {
      startDate: Date;
      endDate: Date;
    }
  ): Promise<{
    totalQuotes: number;
    acceptedQuotes: number;
    rejectedQuotes: number;
    expiredQuotes: number;
    conversionRate: number;
    averageResponseTime: number;
    quoteValueBreakdown: Record<string, number>;
  }> {
    const { startDate, endDate } = options;

    // This would require more complex queries - simplified for now
    const quoteStats = userId
      ? await this.quoteModel.getQuotesByUser(userId, { startDate, endDate, limit: 10000 })
      : { quotes: [], total: 0 };

    const quotes = quoteStats.quotes;

    return {
      totalQuotes: quotes.length,
      acceptedQuotes: quotes.filter(q => q.status === 'accepted').length,
      rejectedQuotes: quotes.filter(q => q.status === 'rejected').length,
      expiredQuotes: quotes.filter(q => q.status === 'expired').length,
      conversionRate: quotes.length > 0 ? quotes.filter(q => q.status === 'accepted').length / quotes.length : 0,
      averageResponseTime: 0, // Would need to calculate from RFQ submission to quote creation
      quoteValueBreakdown: quotes.reduce((acc, quote) => {
        acc[quote.currency] = (acc[quote.currency] || 0) + quote.totalAmount;
        return acc;
      }, {} as Record<string, number>)
    };
  }

  private async validateQuotePricing(data: CreateQuoteRequest): Promise<void> {
    // Validate pricing rules
    for (const item of data.items) {
      if (item.unitPrice <= 0) {
        throw new Error(`Invalid unit price for item ${item.partName}: ${item.unitPrice}`);
      }

      if (item.quantity <= 0) {
        throw new Error(`Invalid quantity for item ${item.partName}: ${item.quantity}`);
      }

      // Validate minimum order quantities
      if (item.minimumOrderQuantity && item.quantity < item.minimumOrderQuantity) {
        throw new Error(
          `Quantity ${item.quantity} is below minimum order quantity ${item.minimumOrderQuantity} for ${item.partName}`
        );
      }
    }

    // Validate quote total
    const totalAmount = data.items.reduce((sum, item) => {
      return sum + (item.unitPrice * item.quantity);
    }, 0);

    if (totalAmount <= 0) {
      throw new Error('Quote total amount must be positive');
    }
  }

  private async checkQuoteInventory(items: CreateQuoteRequest['items']): Promise<void> {
    // Check inventory availability for quoted items
    // This would integrate with the inventory service
    for (const item of items) {
      // Placeholder for inventory check
      logger.info('Checking inventory for quote item', {
        partId: item.partId,
        quantity: item.quantity,
        availability: item.availability
      });
    }
  }

  private async notifySuppliersAboutRFQ(rfq: RFQ): Promise<void> {
    // Notify relevant suppliers about the RFQ
    // This would integrate with a supplier notification system
    logger.info('Notifying suppliers about RFQ', {
      rfqId: rfq.id,
      rfqNumber: rfq.rfqNumber,
      deadline: rfq.deadline
    });
  }

  private async sendQuoteNotifications(quote: Quote): Promise<void> {
    // Send quote notifications to customer
    await this.notificationService.sendQuoteNotification(quote);

    // If this is a response to an RFQ, notify the RFQ creator
    if (quote.rfqId) {
      await this.notificationService.sendRFQResponseNotification(quote);
    }
  }

  private async sendQuoteStatusNotification(
    quote: Quote,
    status: string,
    notes?: string
  ): Promise<void> {
    await this.notificationService.sendQuoteStatusUpdate(quote, status, notes);
  }

  private calculateAverageLeadTime(items: any[]): number {
    const leadTimes = items
      .filter(item => item.leadTimeDays)
      .map(item => item.leadTimeDays);

    return leadTimes.length > 0
      ? leadTimes.reduce((sum, time) => sum + time, 0) / leadTimes.length
      : 0;
  }

  private async getSupplierRating(supplierId?: string): Promise<number> {
    // Get supplier rating from rating service
    // Placeholder implementation
    return supplierId ? 4.2 : 0;
  }

  private getQuoteAdvantages(quote: Quote, items: any[]): string[] {
    const advantages = [];

    // Price advantages
    if (quote.totalAmount < 1000) {
      advantages.push('Competitive pricing');
    }

    // Availability advantages
    const availableItems = items.filter(item => item.availability === 'in_stock');
    if (availableItems.length === items.length) {
      advantages.push('All items in stock');
    }

    // Lead time advantages
    const avgLeadTime = this.calculateAverageLeadTime(items);
    if (avgLeadTime < 7) {
      advantages.push('Fast delivery');
    }

    // Warranty advantages
    const itemsWithWarranty = items.filter(item => item.warrantyPeriodMonths && item.warrantyPeriodMonths > 6);
    if (itemsWithWarranty.length > 0) {
      advantages.push('Extended warranty available');
    }

    return advantages;
  }

  private getQuoteDisadvantages(quote: Quote, items: any[]): string[] {
    const disadvantages = [];

    // Price disadvantages
    if (quote.totalAmount > 5000) {
      disadvantages.push('High total cost');
    }

    // Availability disadvantages
    const unavailableItems = items.filter(item => item.availability !== 'in_stock');
    if (unavailableItems.length > 0) {
      disadvantages.push(`${unavailableItems.length} item(s) not in stock`);
    }

    // Lead time disadvantages
    const avgLeadTime = this.calculateAverageLeadTime(items);
    if (avgLeadTime > 14) {
      disadvantages.push('Long delivery time');
    }

    // Quote validity
    const daysUntilExpiry = Math.floor((quote.validUntil.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
    if (daysUntilExpiry < 7) {
      disadvantages.push('Quote expires soon');
    }

    return disadvantages;
  }

  private generateRecommendations(comparison: any[]): {
    bestValue: string;
    fastestDelivery: string;
    highestRated: string;
  } {
    if (comparison.length === 0) {
      return {
        bestValue: '',
        fastestDelivery: '',
        highestRated: ''
      };
    }

    const sortedByPrice = [...comparison].sort((a, b) => a.totalAmount - b.totalAmount);
    const sortedByLeadTime = [...comparison].sort((a, b) => a.leadTime - b.leadTime);
    const sortedByRating = [...comparison].sort((a, b) => b.rating - a.rating);

    return {
      bestValue: sortedByPrice[0].quote.quoteNumber,
      fastestDelivery: sortedByLeadTime[0].quote.quoteNumber,
      highestRated: sortedByRating[0].quote.quoteNumber
    };
  }
}