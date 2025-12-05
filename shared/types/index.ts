// Core domain types for the automotive parts marketplace

// =================================
// Common Types
// =================================

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: {
    timestamp: string;
    requestId: string;
    pagination?: PaginationParams;
  };
}

export interface SortParams {
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// =================================
// User Domain Types
// =================================

export type UserRole =
  | 'individual_buyer'
  | 'professional_buyer'
  | 'repair_shop'
  | 'fleet_manager'
  | 'parts_seller'
  | 'wholesaler'
  | 'distributor'
  | 'marketplace_admin'
  | 'system_admin';

export type BusinessType =
  | 'individual'
  | 'sole_proprietorship'
  | 'partnership'
  | 'llc'
  | 'corporation'
  | 'government';

export type Language = 'en' | 'ar' | 'ur' | 'fa' | 'hi';

export type UserStatus =
  | 'pending_verification'
  | 'active'
  | 'suspended'
  | 'restricted'
  | 'closed';

export interface User extends BaseEntity {
  tenantId: string;
  email: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  phone?: string;
  preferredLanguage: Language;
  timezone: string;
  companyName?: string;
  businessType?: BusinessType;
  taxId?: string;
  registrationNumber?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  businessVerified: boolean;
  verificationDocuments: string[];
  status: UserStatus;
  lastLoginAt?: string;
  permissions: Record<string, any>;
}

export interface Address extends BaseEntity {
  userId: string;
  addressType: 'billing' | 'shipping' | 'business' | 'warehouse';
  isDefault: boolean;
  streetLine1: string;
  streetLine2?: string;
  city: string;
  stateProvince?: string;
  postalCode?: string;
  countryCode: string;
  latitude?: number;
  longitude?: number;
  streetLine1Ar?: string;
  streetLine2Ar?: string;
  cityAr?: string;
  stateProvinceAr?: string;
}

export interface UserPreferences extends BaseEntity {
  userId: string;
  emailNotifications: boolean;
  smsNotifications: boolean;
  pushNotifications: boolean;
  preferredLanguage: Language;
  preferredCurrency: string;
  timezone: string;
  dateFormat: string;
  unitsSystem: string;
  defaultPaymentMethod?: string;
  defaultShippingAddress?: string;
  quotePreferences: Record<string, any>;
}

// =================================
// Multi-Tenant Types
// =================================

export type TenantType =
  | 'individual'
  | 'small_business'
  | 'enterprise'
  | 'partner'
  | 'marketplace';

export type SubscriptionTier =
  | 'basic'
  | 'professional'
  | 'enterprise'
  | 'custom';

export type TenantStatus =
  | 'trial'
  | 'active'
  | 'suspended'
  | 'restricted'
  | 'closed';

export interface Tenant extends BaseEntity {
  tenantName: string;
  tenantSlug: string;
  tenantType: TenantType;
  subscriptionTier: SubscriptionTier;
  companyName: string;
  industry?: string;
  companySize?: string;
  website?: string;
  contactEmail: string;
  contactPhone?: string;
  defaultLanguage: Language;
  defaultCurrency: string;
  timezone: string;
  billingPlan?: string;
  monthlyTransactionLimit: number;
  userLimit: number;
  apiRateLimit: number;
  status: TenantStatus;
  configuration: Record<string, any>;
  metadata: Record<string, any>;
}

// =================================
// Vehicle Domain Types
// =================================

export type VehicleType =
  | 'sedan'
  | 'suv'
  | 'coupe'
  | 'convertible'
  | 'hatchback'
  | 'pickup'
  | 'van'
  | 'truck'
  | 'bus'
  | 'motorcycle'
  | 'atv'
  | 'industrial';

export type VehicleStatus =
  | 'active'
  | 'sold'
  | 'scrapped'
  | 'exported'
  | 'stolen'
  | 'archived';

export interface VehicleMake extends BaseEntity {
  name: string;
  nameAr?: string;
  slug: string;
  countryCode?: string;
  logoUrl?: string;
  website?: string;
  isActive: boolean;
  sortOrder: number;
  metadata: Record<string, any>;
}

export interface VehicleModel extends BaseEntity {
  makeId: string;
  name: string;
  nameAr?: string;
  slug: string;
  modelCode?: string;
  vehicleType: VehicleType;
  yearStart: number;
  yearEnd?: number;
  gccSpecific: boolean;
  marketRegions: string[];
  generation?: string;
  bodyStyle?: string;
  driveType?: string;
  isActive: boolean;
  sortOrder: number;
  metadata: Record<string, any>;
}

export interface VehicleTrim extends BaseEntity {
  modelId: string;
  name: string;
  nameAr?: string;
  trimCode?: string;
  yearStart: number;
  yearEnd?: number;
  engineType?: string;
  transmissionType?: string;
  drivetrain?: string;
  fuelType?: string;
  horsepower?: number;
  torque?: number;
  fuelCapacity?: number;
  towingCapacity?: number;
  length?: number;
  width?: number;
  height?: number;
  wheelbase?: number;
  curbWeight?: number;
  isActive: boolean;
  sortOrder: number;
  metadata: Record<string, any>;
}

export interface Vehicle extends BaseEntity {
  vin?: string;
  makeId?: string;
  modelId?: string;
  trimId?: string;
  year: number;
  color?: string;
  colorAr?: string;
  interiorColor?: string;
  engineCode?: string;
  engineSize?: number;
  transmissionCode?: string;
  marketCountry: string;
  gccSpecifications: boolean;
  ownerId?: string;
  fleetId?: string;
  status: VehicleStatus;
  metadata: Record<string, any>;
}

export interface VinDecodingCache {
  vin: string;
  decodedData: Record<string, any>;
  confidenceScore: number;
  source: string;
  decodedAt: string;
  expiresAt: string;
  accessCount: number;
  lastAccessedAt: string;
}

// =================================
// Parts Domain Types
// =================================

export type BrandType =
  | 'oem'
  | 'oem_specified'
  | 'aftermarket'
  | 'remanufactured'
  | 'used'
  | 'performance';

export type QualityRating =
  | 'economy'
  | 'standard'
  | 'premium'
  | 'oem_equivalent'
  | 'oem';

export type PartCondition =
  | 'new'
  | 'refurbished'
  | 'remanufactured'
  | 'used'
  | 'oem_takeoff'
  | 'core';

export type PartStatus =
  | 'active'
  | 'inactive'
  | 'discontinued'
  | 'superseded'
  | 'restricted';

export type CompatibilitySource =
  | 'manufacturer'
  | 'interchange_manual'
  | 'aftermarket_catalog'
  | 'community_verified'
  | 'ai_predicted';

export type CompatibilityStatus =
  | 'confirmed'
  | 'provisional'
  | 'reported'
  | 'disputed'
  | 'invalid';

export type InterchangeType =
  | 'direct'
  | 'modified'
  | 'alternative'
  | 'upgrade';

export interface PartsCategory extends BaseEntity {
  parentId?: string;
  name: string;
  nameAr?: string;
  slug: string;
  description?: string;
  descriptionAr?: string;
  iconUrl?: string;
  imageUrl?: string;
  level: number;
  path: string[];
  position: number;
  isActive: boolean;
  metadata: Record<string, any>;
}

export interface PartsBrand extends BaseEntity {
  name: string;
  nameAr?: string;
  slug: string;
  logoUrl?: string;
  website?: string;
  description?: string;
  descriptionAr?: string;
  brandType: BrandType;
  countryOrigin?: string;
  qualityRating?: QualityRating;
  gccPresence: boolean;
  authorizedDistributors: string[];
  isActive: boolean;
  sortOrder: number;
  metadata: Record<string, any>;
}

export interface Part extends BaseEntity {
  categoryId: string;
  brandId: string;
  partNumber: string;
  oemNumber?: string;
  alternativeNumbers: string[];
  upc?: string;
  isbn?: string;
  name: string;
  nameAr?: string;
  description?: string;
  descriptionAr?: string;
  specifications: Record<string, any>;
  attributes: Record<string, any>;
  weight?: number;
  dimensions?: Record<string, any>;
  material?: string;
  color?: string;
  interchangeData: Record<string, any>;
  positionVehicle?: string;
  quantityRequired: number;
  condition: PartCondition;
  warrantyMonths?: number;
  warrantyMiles?: number;
  qualityCertifications: string[];
  msrp?: number;
  marketPriceMin?: number;
  marketPriceMax?: number;
  costPrice?: number;
  images: Array<Record<string, any>>;
  documents: string[];
  videos: string[];
  status: PartStatus;
  featured: boolean;
  verified: boolean;
  verificationSource?: string;
  slug?: string;
  metaTitle?: string;
  metaDescription?: string;
  searchKeywords: string[];
}

export interface PartCompatibility extends BaseEntity {
  partId: string;
  vehicleId?: string;
  makeId?: string;
  modelId?: string;
  trimId?: string;
  fitmentNotes?: string;
  fitmentNotesAr?: string;
  position?: string;
  quantityRequired: number;
  compatibilityConfidence: number;
  verificationSource: CompatibilitySource;
  verifiedBy?: string;
  verifiedAt?: string;
  additionalPartsRequired: string[];
  modificationsRequired: string[];
  toolRequirements: string[];
  status: CompatibilityStatus;
}

export interface PartsInterchange extends BaseEntity {
  primaryPartId: string;
  interchangeablePartId: string;
  interchangeType: InterchangeType;
  confidenceScore: number;
  notes?: string;
  modificationRequired: boolean;
  modificationDetails?: string;
  source?: string;
  verified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
}

// =================================
// Inventory Domain Types
// =================================

export type ListingStatus =
  | 'draft'
  | 'active'
  | 'sold_out'
  | 'expired'
  | 'suspended'
  | 'removed';

export type ListingVisibility =
  | 'public'
  | 'private'
  | 'b2b_only'
  | 'b2c_only';

export type ReturnPolicy =
  | 'no_returns'
  | 'exchange_only'
  | 'standard'
  | 'extended'
  | 'lifetime';

export type DiscountType =
  | 'fixed_amount'
  | 'percentage'
  | 'fixed_price';

export interface InventoryItem extends BaseEntity {
  tenantId: string;
  partId: string;
  locationId?: string;
  sku: string;
  batchNumber?: string;
  lotNumber?: string;
  serialNumber?: string;
  quantityOnHand: number;
  quantityAvailable: number;
  quantityReserved: number;
  quantityCommitted: number;
  quantityOnOrder: number;
  unitCost?: number;
  listPrice?: number;
  minimumPrice?: number;
  supplierId?: string;
  supplierPartNumber?: string;
  supplierCode?: string;
  condition: PartCondition;
  qualityGrade?: string;
  inspectionRequired: boolean;
  inspectionDate?: Date;
  location?: string;
  binLocation?: string;
  shelfLocation?: string;
  leadTimeDays: number;
  reorderLevel: number;
  reorderQuantity: number;
  metadata: Record<string, any>;
  notes?: string;
}

export interface MarketplaceListing extends BaseEntity {
  tenantId: string;
  inventoryItemId?: string;
  partId: string;
  listingNumber: string;
  title: string;
  description?: string;
  descriptionAr?: string;
  basePrice: number;
  baseCurrency: string;
  pricing: Record<string, any>;
  wholesalePrice?: number;
  dealerPrice?: number;
  bulkPricing: Array<{
    minimumQuantity: number;
    maximumQuantity?: number;
    discountType: DiscountType;
    discountValue: number;
    tierPrice?: number;
  }>;
  quantityAvailable: number;
  quantitySold: number;
  minimumOrderQuantity: number;
  maximumOrderQuantity?: number;
  condition: PartCondition;
  conditionDescription?: string;
  conditionImages: Array<Record<string, any>>;
  shippingOptions: Record<string, any>;
  shippingWeight?: number;
  shippingDimensions?: Record<string, any>;
  freeShipping: boolean;
  freeShippingThreshold?: number;
  returnPolicy: ReturnPolicy;
  returnPeriodDays: number;
  restockingFeePercent: number;
  featured: boolean;
  featuredUntil?: string;
  promoted: boolean;
  promotionDetails: Record<string, any>;
  status: ListingStatus;
  visibility: ListingVisibility;
  slug?: string;
  searchKeywords: string[];
  metaTitle?: string;
  metaDescription?: string;
  viewCount: number;
  inquiryCount: number;
  conversionCount: number;
}

export interface BulkPricingTier extends BaseEntity {
  listingId: string;
  minimumQuantity: number;
  maximumQuantity?: number;
  discountType: DiscountType;
  discountValue: number;
  tierPrice?: number;
}

// =================================
// Order Domain Types
// =================================

export type OrderType =
  | 'standard'
  | 'b2b_quote'
  | 'bulk_order'
  | 'recurring_order'
  | 'exchange'
  | 'warranty_claim';

export type OrderSource =
  | 'web'
  | 'mobile'
  | 'api'
  | 'phone'
  | 'email'
  | 'admin';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded'
  | 'returned'
  | 'disputed';

export type OrderPriority =
  | 'low'
  | 'normal'
  | 'high'
  | 'urgent';

export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded'
  | 'cancelled';

export type PaymentMethod =
  | 'credit_card'
  | 'debit_card'
  | 'bank_transfer'
  | 'cash_on_delivery'
  | 'digital_wallet'
  | 'credit_line'
  | 'cryptocurrency';

export type ShippingMethod =
  | 'standard'
  | 'express'
  | 'overnight'
  | 'pickup'
  | 'freight';

export type FulfillmentStatus =
  | 'pending'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export type CartType =
  | 'standard'
  | 'b2b_quote'
  | 'bulk_order'
  | 'recurring_order';

export type CartStatus =
  | 'active'
  | 'abandoned'
  | 'converted'
  | 'expired';

export interface Cart extends BaseEntity {
  userId?: string;
  sessionId?: string;
  cartType: CartType;
  currency: string;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  status: CartStatus;
  expiresAt?: string;
  convertedToOrderAt?: string;
}

export interface CartItem extends BaseEntity {
  cartId: string;
  listingId: string;
  partId: string;
  partName: string;
  partNumber: string;
  brandName?: string;
  unitPrice: number;
  quantity: number;
  unitTax: number;
  unitShipping: number;
  unitDiscount: number;
  lineTotal: number;
  lineTax: number;
  lineShipping: number;
  lineDiscount: number;
  lineTotalWithTax: number;
  vehicleInfo?: Record<string, any>;
}

export interface Order extends BaseEntity {
  orderNumber: string;
  userId?: string;
  tenantId?: string;
  guestEmail?: string;
  orderType: OrderType;
  orderSource: OrderSource;
  currency: string;
  exchangeRate: number;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  purchaseOrderNumber?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  shippingAddressId?: string;
  billingAddressId?: string;
  shippingMethod?: ShippingMethod;
  shippingCarrier?: string;
  trackingNumber?: string;
  status: OrderStatus;
  priority: OrderPriority;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paidAt?: string;
  fulfillmentStatus: FulfillmentStatus;
  shippedAt?: string;
  deliveredAt?: string;
  notes?: string;
  customerNotes?: string;
  internalNotes?: string;
  metadata: Record<string, any>;
}

export interface OrderItem extends BaseEntity {
  orderId: string;
  listingId: string;
  partId: string;
  partName: string;
  partNumber: string;
  brandName?: string;
  sku?: string;
  listingTitle: string;
  unitPrice: number;
  unitTax: number;
  unitShipping: number;
  unitDiscount: number;
  quantity: number;
  lineTotal: number;
  lineTax: number;
  lineShipping: number;
  lineDiscount: number;
  lineTotalWithTax: number;
  status: OrderStatus;
  fulfillmentStatus: FulfillmentStatus;
  supplierId?: string;
  supplierName?: string;
  vehicleInfo?: Record<string, any>;
  compatibilityNotes?: string;
  warrantyApplies: boolean;
  warrantyPeriodMonths?: number;
  returnEligible: boolean;
  returnDeadline?: Date;
  metadata: Record<string, any>;
  notes?: string;
}

// =================================
// Search and Filter Types
// =================================

export interface SearchParams {
  q?: string;
  vin?: string;
  make?: string;
  model?: string;
  year?: number;
  category?: string;
  brand?: string;
  condition?: PartCondition;
  minPrice?: number;
  maxPrice?: number;
  location?: string;
  radius?: number;
  availability?: string;
  features?: string[];
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'distance' | 'rating' | 'newest';
  page?: number;
  limit?: number;
}

export interface SearchFilters {
  categories: Array<{ name: string; count: number }>;
  brands: Array<{ name: string; count: number }>;
  conditions: Array<{ name: string; count: number }>;
  priceRanges: Array<{ range: string; count: number }>;
  vehicleTypes: Array<{ name: string; count: number }>;
}

export interface SearchResult {
  listingId: string;
  partId: string;
  title: string;
  description?: string;
  partNumber: string;
  oemNumber?: string;
  brand: string;
  category: string;
  condition: PartCondition;
  price: number;
  currency: string;
  quantityAvailable: number;
  supplierName: string;
  supplierRating?: number;
  location?: {
    city: string;
    country: string;
    coordinates?: { lat: number; lng: number };
  };
  images: Array<{ url: string; alt?: string }>;
  compatibility?: {
    makes: string[];
    models: string[];
    years: number[];
    confidence: number;
  };
  featured: boolean;
  viewCount: number;
  createdAt: string;
}

export interface SearchResponse {
  results: SearchResult[];
  totalCount: number;
  searchTime: number;
  suggestions?: string[];
  facets?: SearchFilters;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// =================================
// Authentication Types
// =================================

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  companyName?: string;
  businessType?: BusinessType;
  language?: Language;
  tenantSlug?: string;
}

export interface AuthTokens {
  user: User;
  token: string;
  refreshToken: string;
  expiresIn: number;
}

export interface JwtPayload {
  userId: string;
  tenantId?: string;
  email: string;
  role: UserRole;
  permissions: string[];
  iat: number;
  exp: number;
}

// =================================
// API Request/Response Types
// =================================

export interface VehicleCompatibilityRequest {
  vin: string;
  partNumber?: string;
  category?: string;
}

export interface VehicleCompatibilityResponse {
  compatible: boolean;
  confidence: number;
  fitmentNotes?: string;
  requiredParts?: string[];
  modifications?: string[];
  compatibilityDetails?: {
    make: string;
    model: string;
    year: number;
    trim?: string;
  };
}

export interface BulkOperationRequest<T> {
  items: T[];
  operation: 'create' | 'update' | 'delete';
  options?: {
    validateOnly?: boolean;
    continueOnError?: boolean;
  };
}

export interface BulkOperationResponse<T> {
  success: boolean;
  totalItems: number;
  processedItems: number;
  successfulItems: T[];
  failedItems: Array<{
    item: T;
    error: string;
  }>;
  errors: string[];
}

// =================================
// Configuration Types
// =================================

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: boolean;
  maxConnections: number;
  connectionTimeout: number;
  idleTimeout: number;
}

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db: number;
  maxRetries: number;
  retryDelay: number;
  keyPrefix: string;
}

export interface ElasticsearchConfig {
  nodes: string[];
  username?: string;
  password?: string;
  maxRetries: number;
  requestTimeout: number;
  sniffOnStart: boolean;
}

export interface ServiceConfig {
  name: string;
  port: number;
  environment: 'development' | 'staging' | 'production';
  database: DatabaseConfig;
  redis: RedisConfig;
  elasticsearch?: ElasticsearchConfig;
  jwt: {
    secret: string;
    refreshSecret: string;
    expiresIn: string;
    refreshExpiresIn: string;
  };
  cors: {
    origins: string[];
    credentials: boolean;
  };
  rateLimit: {
    windowMs: number;
    max: number;
  };
  logging: {
    level: string;
    format: string;
  };
}

// =================================
// Error Types
// =================================

export interface AppError extends Error {
  statusCode: number;
  code: string;
  isOperational: boolean;
  details?: any;
}

export interface ValidationError {
  field: string;
  message: string;
  value?: any;
  constraint?: string;
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ValidationError[];
  };
  meta: {
    timestamp: string;
    requestId: string;
  };
}