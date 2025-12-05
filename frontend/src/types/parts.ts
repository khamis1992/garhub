export interface Part {
  id: string;
  partNumber: string;
  name: string;
  description: string;
  category: Category;
  brand: Brand;
  specifications: Specification[];
  compatibility: VehicleCompatibility[];
  images: PartImage[];
  pricing: Pricing;
  availability: Availability;
  dealer: Dealer;
  warranty: Warranty;
  rating: Rating;
  reviews: Review[];
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
  tags: string[];
  weight?: number;
  dimensions?: Dimensions;
  origin?: string;
  madeIn?: string;
  oemNumber?: string;
  crossReferences: string[];
  installationNotes?: string;
  safetyNotes?: string;
  environmentalInfo?: EnvironmentalInfo;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  slug: string;
  parentId?: string;
  level: number;
  image?: string;
  icon?: string;
  isActive: boolean;
  subcategories?: Category[];
  attributes?: CategoryAttribute[];
}

export interface CategoryAttribute {
  id: string;
  name: string;
  type: 'text' | 'number' | 'boolean' | 'select' | 'multiselect';
  required: boolean;
  options?: string[];
  unit?: string;
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

export interface Brand {
  id: string;
  name: string;
  description: string;
  logo?: string;
  website?: string;
  country?: string;
  yearFounded?: number;
  isActive: boolean;
  rating?: number;
  reviewCount?: number;
}

export interface Specification {
  id: string;
  name: string;
  value: string;
  unit?: string;
  type: 'technical' | 'physical' | 'performance' | 'material';
  isKeySpec: boolean;
}

export interface VehicleCompatibility {
  id: string;
  make: string;
  model: string;
  year: number;
  trim?: string;
  engine?: string;
  transmission?: string;
  fuelType?: string;
  bodyStyle?: string;
  driveType?: string;
  confidence: number;
  notes?: string;
  fitmentType: 'direct' | 'universal' | 'modification_required';
  position?: string;
}

export interface PartImage {
  id: string;
  url: string;
  alt: string;
  caption?: string;
  isPrimary: boolean;
  order: number;
  type: 'product' | 'installation' | 'diagram' | 'comparison';
}

export interface Pricing {
  listPrice: number;
  salePrice?: number;
  costPrice?: number;
  currency: string;
  discountPercentage?: number;
  bulkPricing?: BulkPricing[];
  taxIncluded: boolean;
  priceHistory?: PriceHistory[];
}

export interface BulkPricing {
  minQuantity: number;
  price: number;
  currency: string;
  savingsPercentage?: number;
  validUntil?: string;
}

export interface PriceHistory {
  date: string;
  price: number;
  currency: string;
  changeType: 'increase' | 'decrease' | 'stable';
  changePercentage?: number;
}

export interface Availability {
  inStock: boolean;
  quantity: number;
  location?: string;
  warehouse?: string;
  aisle?: string;
  shelf?: string;
  bin?: string;
  reorderPoint: number;
  maxStock: number;
  leadTime: number;
  nextRestockDate?: string;
  reservedQuantity: number;
  availableQuantity: number;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock' | 'discontinued' | 'on_order';
  backOrderAvailable: boolean;
  expectedShipDate?: string;
}

export interface Dealer {
  id: string;
  name: string;
  description?: string;
  logo?: string;
  banner?: string;
  businessType: 'oem' | 'aftermarket' | 'rebuilt' | 'used' | 'wholesale';
  contactInfo: ContactInfo;
  location: Location;
  ratings: DealerRating;
  verification: Verification;
  specialties: string[];
  brands: string[];
  services: DealerService[];
  operatingHours: OperatingHours;
  shippingInfo: ShippingInfo;
  returnPolicy: ReturnPolicy;
  warrantyPolicy: WarrantyPolicy;
  paymentMethods: PaymentMethod[];
  isActive: boolean;
  isVerified: boolean;
  isPremium: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ContactInfo {
  email: string;
  phone: string;
  website?: string;
  fax?: string;
  address: string;
  city: string;
  state?: string;
  country: string;
  postalCode: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
}

export interface Location {
  address: string;
  city: string;
  state?: string;
  country: string;
  postalCode: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  timezone: string;
}

export interface DealerRating {
  overall: number;
  count: number;
  distribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
  categories: {
    productQuality: number;
    customerService: number;
    shippingSpeed: number;
    valueForMoney: number;
    communication: number;
  };
}

export interface Verification {
  businessVerified: boolean;
  documentsVerified: boolean;
  identityVerified: boolean;
  bankAccountVerified: boolean;
  verificationDate?: string;
  verifiedBy?: string;
  verificationLevel: 'basic' | 'standard' | 'premium' | 'enterprise';
  badges: VerificationBadge[];
}

export interface VerificationBadge {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  earnedAt: string;
}

export interface DealerService {
  id: string;
  name: string;
  description: string;
  available: boolean;
  area: 'local' | 'national' | 'international';
}

export interface OperatingHours {
  monday: DayHours;
  tuesday: DayHours;
  wednesday: DayHours;
  thursday: DayHours;
  friday: DayHours;
  saturday: DayHours;
  sunday: DayHours;
  holidays: HolidayHours[];
  timezone: string;
}

export interface DayHours {
  isOpen: boolean;
  open?: string;
  close?: string;
  breakStart?: string;
  breakEnd?: string;
}

export interface HolidayHours {
  date: string;
  name: string;
  isClosed: boolean;
  open?: string;
  close?: string;
}

export interface ShippingInfo {
  freeShippingThreshold?: number;
  shippingRates: ShippingRate[];
  deliveryTimes: DeliveryTime[];
  shippingMethods: ShippingMethod[];
  internationalShipping: boolean;
  packaging: string;
  tracking: boolean;
  insurance: boolean;
}

export interface ShippingRate {
  region: string;
  method: string;
  baseRate: number;
  perKgRate?: number;
  freeThreshold?: number;
  estimatedDays: number;
}

export interface DeliveryTime {
  region: string;
  minDays: number;
  maxDays: number;
  method: string;
}

export interface ShippingMethod {
  id: string;
  name: string;
  description: string;
  cost: number;
  estimatedDays: number;
  tracking: boolean;
  insurance: boolean;
  signature: boolean;
}

export interface ReturnPolicy {
  days: number;
  conditions: string[];
  restockingFee?: number;
  shippingResponsibility: 'customer' | 'dealer' | 'shared';
  nonReturnableItems: string[];
  process: string[];
}

export interface WarrantyPolicy {
  duration: number;
  type: 'limited' | 'lifetime' | 'extended';
  coverage: string[];
  exclusions: string[];
  process: string[];
  contactInfo: string;
}

export interface PaymentMethod {
  id: string;
  type: 'credit_card' | 'debit_card' | 'bank_transfer' | 'cash_on_delivery' | 'digital_wallet';
  name: string;
  available: boolean;
  fees?: {
    percentage?: number;
    fixed?: number;
  };
  processingTime?: number;
}

export interface Warranty {
  id: string;
  type: 'manufacturer' | 'dealer' | 'extended';
  duration: number;
  durationUnit: 'days' | 'months' | 'years';
  coverage: string[];
  exclusions: string[];
  claimProcess: string[];
  contactInfo: string;
  startDate: string;
  endDate?: string;
  warrantyDocument?: string;
  transferable: boolean;
  registrationRequired: boolean;
}

export interface Rating {
  overall: number;
  count: number;
  distribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
  averageRatings: {
    quality: number;
    value: number;
    fit: number;
    shipping: number;
  };
}

export interface Review {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  title: string;
  content: string;
  pros?: string[];
  cons?: string[];
  images?: ReviewImage[];
  helpfulCount: number;
  verifiedPurchase: boolean;
  fitmentInfo?: {
    vehicleMake: string;
    vehicleModel: string;
    vehicleYear: number;
    fitPerfect: boolean;
  };
  createdAt: string;
  updatedAt: string;
  isVerified: boolean;
  response?: ReviewResponse;
}

export interface ReviewImage {
  id: string;
  url: string;
  caption?: string;
  type: 'installation' | 'product' | 'comparison' | 'issue';
}

export interface ReviewResponse {
  id: string;
  dealerId: string;
  dealerName: string;
  content: string;
  createdAt: string;
  helpfulCount: number;
}

export interface Dimensions {
  length: number;
  width: number;
  height: number;
  unit: 'mm' | 'cm' | 'in';
  weight?: number;
  weightUnit?: 'g' | 'kg' | 'oz' | 'lbs';
}

export interface EnvironmentalInfo {
  recyclable: boolean;
  hazardousMaterial: boolean;
  rohsCompliant: boolean;
  isoCertified: boolean;
  environmentalImpact: 'low' | 'medium' | 'high';
  disposalInstructions?: string;
  recyclingInstructions?: string;
}

export interface PartSearchRequest {
  query?: string;
  vin?: string;
  make?: string;
  model?: string;
  year?: number;
  category?: string[];
  brand?: string[];
  partNumber?: string;
  priceMin?: number;
  priceMax?: number;
  inStock?: boolean;
  rating?: number;
  dealerLocation?: string;
  radius?: number;
  sortBy?: 'relevance' | 'price_low' | 'price_high' | 'rating' | 'newest' | 'popularity';
  page?: number;
  limit?: number;
  filters?: SearchFilter[];
}

export interface SearchFilter {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'contains' | 'startsWith';
  value: any;
}

export interface PartSearchResponse {
  parts: Part[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  hasMore: boolean;
  facets: SearchFacet[];
  suggestions?: string[];
  searchTime: number;
}

export interface SearchFacet {
  field: string;
  label: string;
  type: 'range' | 'terms' | 'boolean';
  values: FacetValue[];
}

export interface FacetValue {
  key: string;
  count: number;
  selected?: boolean;
  from?: number;
  to?: number;
}

export interface VinDecodeRequest {
  vin: string;
}

export interface VinDecodeResponse {
  vin: string;
  make: string;
  model: string;
  year: number;
  trim?: string;
  engine?: string;
  transmission?: string;
  fuelType?: string;
  bodyStyle?: string;
  driveType?: string;
  plant?: string;
  country?: string;
  validation: {
    isValid: boolean;
    checksumValid: boolean;
    lengthValid: boolean;
  };
  specifications?: {
    [key: string]: any;
  };
}

export interface CompatibilityCheckRequest {
  partId: string;
  vehicle: {
    make: string;
    model: string;
    year: number;
    trim?: string;
    engine?: string;
  };
}

export interface CompatibilityCheckResponse {
  isCompatible: boolean;
  confidence: number;
  compatibilityType: 'direct' | 'universal' | 'modification_required' | 'not_compatible';
  notes?: string;
  requiredModifications?: string[];
  additionalParts?: string[];
  professionalInstallationRequired: boolean;
  warrantyImpact?: string;
}