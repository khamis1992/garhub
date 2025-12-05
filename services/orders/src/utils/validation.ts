import Joi from 'joi';

// Common validation schemas
export const uuidSchema = Joi.string().uuid().required();
export const emailSchema = Joi.string().email().required();
export const currencySchema = Joi.string().length(3).required();
export const priceSchema = Joi.number().positive().precision(2).required();
export const quantitySchema = Joi.number().integer().positive().required();

// Order validation schemas
export const orderItemSchema = Joi.object({
  listingId: uuidSchema,
  partId: uuidSchema,
  partName: Joi.string().required(),
  partNumber: Joi.string().required(),
  brandName: Joi.string().optional(),
  sku: Joi.string().optional(),
  listingTitle: Joi.string().optional(),
  unitPrice: priceSchema,
  unitTax: Joi.number().min(0).precision(2).optional(),
  unitShipping: Joi.number().min(0).precision(2).optional(),
  unitDiscount: Joi.number().min(0).precision(2).optional(),
  quantity: quantitySchema,
  vehicleInfo: Joi.object().optional(),
  compatibilityNotes: Joi.string().optional(),
  supplierId: uuidSchema.optional(),
  supplierName: Joi.string().optional(),
  warrantyApplies: Joi.boolean().optional(),
  warrantyPeriodMonths: Joi.number().integer().positive().optional(),
  metadata: Joi.object().optional(),
  notes: Joi.string().optional()
});

export const createOrderSchema = Joi.object({
  userId: uuidSchema.optional(),
  tenantId: uuidSchema.optional(),
  guestEmail: emailSchema.optional(),
  orderType: Joi.string().valid('standard', 'bulk', 'subscription', 'rfq', 'quote_to_order').required(),
  orderSource: Joi.string().valid('web', 'mobile', 'api', 'phone', 'email', 'pos').required(),
  currency: currencySchema,
  items: Joi.array().items(orderItemSchema).min(1).required(),
  shippingAddressId: uuidSchema.optional(),
  billingAddressId: uuidSchema.optional(),
  shippingMethodId: Joi.string().optional(),
  purchaseOrderNumber: Joi.string().optional(),
  paymentTerms: Joi.string().optional(),
  deliveryTerms: Joi.string().optional(),
  paymentMethod: Joi.string().valid(
    'credit_card', 'debit_card', 'apple_pay', 'google_pay', 'stc_pay', 'knet', 'bank_transfer', 'cash_on_delivery'
  ).optional(),
  notes: Joi.string().optional(),
  customerNotes: Joi.string().optional(),
  metadata: Joi.object().optional()
});

// Quote validation schemas
export const rfqItemSchema = Joi.object({
  partId: uuidSchema,
  partName: Joi.string().required(),
  partNumber: Joi.string().required(),
  brandName: Joi.string().optional(),
  quantity: quantitySchema,
  condition: Joi.string().valid('new', 'used', 'refurbished', 'oem').optional(),
  notes: Joi.string().optional(),
  vehicleInfo: Joi.object().optional()
});

export const createRFQSchema = Joi.object({
  userId: uuidSchema.optional(),
  tenantId: uuidSchema.optional(),
  guestEmail: emailSchema.optional(),
  title: Joi.string().required(),
  description: Joi.string().optional(),
  currency: currencySchema,
  deadline: Joi.date().optional(),
  priority: Joi.string().valid('low', 'normal', 'high', 'urgent').required(),
  shippingAddressId: uuidSchema.optional(),
  paymentTerms: Joi.string().optional(),
  deliveryTerms: Joi.string().optional(),
  notes: Joi.string().optional(),
  items: Joi.array().items(rfqItemSchema).min(1).required(),
  metadata: Joi.object().optional()
});

export const quoteItemSchema = Joi.object({
  partId: uuidSchema,
  listingId: uuidSchema.optional(),
  partName: Joi.string().required(),
  partNumber: Joi.string().required(),
  brandName: Joi.string().optional(),
  sku: Joi.string().optional(),
  description: Joi.string().optional(),
  unitPrice: priceSchema,
  unitTax: Joi.number().min(0).precision(2).optional(),
  unitShipping: Joi.number().min(0).precision(2).optional(),
  unitDiscount: Joi.number().min(0).precision(2).optional(),
  quantity: quantitySchema,
  availability: Joi.string().required(),
  leadTimeDays: Joi.number().integer().positive().optional(),
  minimumOrderQuantity: quantitySchema.optional(),
  warrantyPeriodMonths: Joi.number().integer().positive().optional(),
  vehicleInfo: Joi.object().optional(),
  compatibilityNotes: Joi.string().optional(),
  supplierId: uuidSchema.optional(),
  supplierName: Joi.string().optional(),
  manufacturer: Joi.string().optional(),
  condition: Joi.string().valid('new', 'used', 'refurbished', 'oem').optional(),
  metadata: Joi.object().optional()
});

export const createQuoteSchema = Joi.object({
  userId: uuidSchema.optional(),
  tenantId: uuidSchema.optional(),
  guestEmail: emailSchema.optional(),
  title: Joi.string().required(),
  description: Joi.string().optional(),
  currency: currencySchema,
  validFrom: Joi.date().optional(),
  validUntil: Joi.date().optional(),
  type: Joi.string().valid('rfq_response', 'proactive', 'bulk', 'contract', 'custom').required(),
  rfqId: uuidSchema.optional(),
  items: Joi.array().items(quoteItemSchema).min(1).required(),
  shippingAddressId: uuidSchema.optional(),
  billingAddressId: uuidSchema.optional(),
  shippingMethod: Joi.string().optional(),
  paymentTerms: Joi.string().optional(),
  deliveryTerms: Joi.string().optional(),
  notes: Joi.string().optional(),
  metadata: Joi.object().optional()
});

// Payment validation schemas
export const cardDataSchema = Joi.object({
  number: Joi.string().required(),
  expiryMonth: Joi.string().pattern(/^(0[1-9]|1[0-2])$/).required(),
  expiryYear: Joi.string().pattern(/^\d{4}$/).required(),
  cvv: Joi.string().pattern(/^\d{3,4}$/).required(),
  cardholderName: Joi.string().required(),
  billingAddress: Joi.object().optional()
});

export const createPaymentSchema = Joi.object({
  orderId: uuidSchema.optional(),
  invoiceId: uuidSchema.optional(),
  amount: priceSchema,
  currency: currencySchema,
  paymentMethod: Joi.string().valid(
    'credit_card', 'debit_card', 'apple_pay', 'google_pay', 'stc_pay', 'knet', 'bank_transfer', 'cash_on_delivery'
  ).required(),
  gateway: Joi.string().valid('moyasar', 'tap', 'stripe', 'manual').required(),
  paymentMethodToken: Joi.string().optional(),
  cardData: cardDataSchema.optional(),
  customerData: Joi.object({
    email: emailSchema,
    name: Joi.string().required(),
    phone: Joi.string().optional()
  }).optional(),
  metadata: Joi.object().optional(),
  notes: Joi.string().optional()
}).xor('paymentMethodToken', 'cardData');

export const processRefundSchema = Joi.object({
  amount: priceSchema.optional(),
  reason: Joi.string().required(),
  refundMethod: Joi.string().valid(
    'credit_card', 'debit_card', 'apple_pay', 'google_pay', 'stc_pay', 'knet', 'bank_transfer', 'cash_on_delivery'
  ).optional(),
  metadata: Joi.object().optional()
});

// Analytics validation schemas
export const analyticsDateRangeSchema = Joi.object({
  startDate: Joi.date().required(),
  endDate: Joi.date().min(Joi.ref('startDate')).required()
});

// Pagination validation schemas
export const paginationSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(50),
  offset: Joi.number().integer().min(0).default(0)
});

// Status validation schemas
export const orderStatusSchema = Joi.string().valid(
  'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'returned'
);

export const quoteStatusSchema = Joi.string().valid(
  'draft', 'submitted', 'reviewed', 'accepted', 'rejected', 'expired', 'converted_to_order'
);

export const rfqStatusSchema = Joi.string().valid(
  'draft', 'submitted', 'open', 'reviewing', 'closed', 'cancelled'
);

export const paymentStatusSchema = Joi.string().valid(
  'pending', 'processing', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded', 'cancelled', 'chargeback'
);

// Export validation functions
export const validate = (schema: Joi.ObjectSchema) => {
  return (data: any) => {
    const { error, value } = schema.validate(data, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const details = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value
      }));

      return {
        isValid: false,
        error: details
      };
    }

    return {
      isValid: true,
      value
    };
  };
};