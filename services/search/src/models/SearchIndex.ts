import { PartCondition, Language } from '@garhub/shared';

export interface SearchDocument {
  id: string;
  type: 'part' | 'listing';
  tenantId: string;
  partId: string;
  listingId?: string;

  // Basic part information
  partNumber: string;
  oemNumber?: string;
  alternativeNumbers: string[];
  name: string;
  nameAr?: string;
  description?: string;
  descriptionAr?: string;

  // Brand and category
  brandName: string;
  brandNameAr?: string;
  categoryName: string;
  categoryNameAr?: string;

  // Vehicle compatibility
  compatibleMakes: string[];
  compatibleModels: string[];
  compatibleYears: number[];
  compatibleVehicleIds: string[];

  // Listing information (for type 'listing')
  price?: number;
  currency?: string;
  quantityAvailable?: number;
  condition?: PartCondition;
  sellerName?: string;
  sellerRating?: number;
  location?: {
    city: string;
    country: string;
    coordinates?: { lat: number; lng: number };
  };

  // Search and analytics
  searchKeywords: string[];
  tags: string[];
  attributes: Record<string, any>;

  // Quality and trust
  featured: boolean;
  verified: boolean;
  qualityRating?: string;

  // Metadata
  images: Array<{ url: string; alt?: string }>;
  status: 'active' | 'inactive' | 'discontinued';
  createdAt: string;
  updatedAt: string;
}

export interface SearchQuery {
  query?: string;
  filters: SearchFilters;
  sort: SearchSort;
  pagination: {
    page: number;
    limit: number;
  };
  language?: Language;
}

export interface SearchFilters {
  partNumber?: string;
  oemNumber?: string;
  category?: string[];
  brand?: string[];
  condition?: PartCondition[];
  priceRange?: {
    min?: number;
    max?: number;
  };
  quantity?: {
    min?: number;
  };
  location?: {
    city?: string;
    country?: string;
    radius?: number; // in kilometers
    coordinates?: { lat: number; lng: number };
  };
  seller?: string[];
  features?: string[];
  compatibility?: {
    make?: string;
    model?: string;
    year?: number;
    vin?: string;
  };
  rating?: {
    min?: number;
  };
  availability?: 'in_stock' | 'out_of_stock';
  verified?: boolean;
  featured?: boolean;
}

export interface SearchSort {
  field: 'relevance' | 'price_asc' | 'price_desc' | 'newest' | 'rating' | 'quantity' | 'distance';
  order?: 'asc' | 'desc';
}

export interface SearchResponse {
  results: SearchResult[];
  totalCount: number;
  searchTime: number;
  suggestions?: string[];
  facets?: SearchFacets;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface SearchResult {
  id: string;
  type: 'part' | 'listing';
  partId: string;
  listingId?: string;
  score: number;
  partNumber: string;
  oemNumber?: string;
  name: string;
  nameAr?: string;
  description?: string;
  brandName: string;
  categoryName: string;
  price?: number;
  currency?: string;
  quantityAvailable?: number;
  condition?: PartCondition;
  sellerName?: string;
  sellerRating?: number;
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
  verified: boolean;
  highlights?: {
    name?: string;
    description?: string;
    attributes?: Record<string, string[]>;
  };
}

export interface SearchFacets {
  categories: Array<{ name: string; count: number; nameAr?: string }>;
  brands: Array<{ name: string; count: number; nameAr?: string }>;
  conditions: Array<{ name: string; count: number }>;
  priceRanges: Array<{ range: string; count: number }>;
  makes: Array<{ name: string; count: number }>;
  models: Array<{ name: string; count: number }>;
  years: Array<{ year: number; count: number }>;
  sellers: Array<{ name: string; count: number }>;
  locations: Array<{ city: string; count: number }>;
  ratings: Array<{ rating: number; count: number }>;
}

export interface SearchSuggestion {
  text: string;
  type: 'part_number' | 'part_name' | 'brand' | 'category' | 'make_model';
  score: number;
  payload?: Record<string, any>;
}

export interface SearchLog {
  id: string;
  tenantId?: string;
  userId?: string;
  sessionId?: string;
  query: string;
  filters: SearchFilters;
  resultsCount: number;
  searchTime: number;
  clickedResults: Array<{
    resultId: string;
    position: number;
    timestamp: string;
  }>;
  language?: Language;
  userAgent?: string;
  ipAddress?: string;
  timestamp: string;
}

export interface SearchAnalytics {
  totalSearches: number;
  uniqueQueries: number;
  averageResultsCount: number;
  averageSearchTime: number;
  topQueries: Array<{
    query: string;
    count: number;
    avgResults: number;
    avgTime: number;
  }>;
  noResultQueries: Array<{
    query: string;
    count: number;
    suggestions?: string[];
  }>;
  popularFilters: Array<{
    field: string;
    value: string;
    count: number;
  }>;
  searchTrends: Array<{
    date: string;
    searches: number;
    uniqueQueries: number;
    avgTime: number;
  }>;
  conversionRate: number;
  clickThroughRate: number;
}

export interface IndexingJob {
  id: string;
  type: 'create' | 'update' | 'delete' | 'bulk';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  entityType: 'part' | 'listing';
  entityId?: string;
  tenantId?: string;
  data?: any;
  error?: string;
  createdAt: string;
  processedAt?: string;
}

// Elasticsearch mapping definitions
export const searchIndexMapping = {
  properties: {
    id: { type: 'keyword' },
    type: { type: 'keyword' },
    tenantId: { type: 'keyword' },
    partId: { type: 'keyword' },
    listingId: { type: 'keyword' },

    // Basic part information
    partNumber: {
      type: 'text',
      fields: {
        keyword: { type: 'keyword' },
        suggest: {
          type: 'completion',
          analyzer: 'simple',
        },
      },
    },
    oemNumber: {
      type: 'text',
      fields: {
        keyword: { type: 'keyword' },
        suggest: {
          type: 'completion',
          analyzer: 'simple',
        },
      },
    },
    alternativeNumbers: { type: 'keyword' },
    name: {
      type: 'text',
      analyzer: 'english',
      fields: {
        keyword: { type: 'keyword' },
        arabic: {
          type: 'text',
          analyzer: 'arabic',
        },
        suggest: {
          type: 'completion',
          analyzer: 'simple',
        },
      },
    },
    nameAr: {
      type: 'text',
      analyzer: 'arabic',
      fields: {
        keyword: { type: 'keyword' },
        suggest: {
          type: 'completion',
          analyzer: 'arabic',
        },
      },
    },
    description: {
      type: 'text',
      analyzer: 'english',
    },
    descriptionAr: {
      type: 'text',
      analyzer: 'arabic',
    },

    // Brand and category
    brandName: {
      type: 'text',
      analyzer: 'keyword',
      fields: {
        arabic: {
          type: 'text',
          analyzer: 'arabic',
        },
      },
    },
    brandNameAr: {
      type: 'text',
      analyzer: 'arabic',
    },
    categoryName: {
      type: 'text',
      analyzer: 'keyword',
      fields: {
        arabic: {
          type: 'text',
          analyzer: 'arabic',
        },
      },
    },
    categoryNameAr: {
      type: 'text',
      analyzer: 'arabic',
    },

    // Vehicle compatibility
    compatibleMakes: { type: 'keyword' },
    compatibleModels: { type: 'keyword' },
    compatibleYears: { type: 'integer' },
    compatibleVehicleIds: { type: 'keyword' },

    // Listing information
    price: { type: 'float' },
    currency: { type: 'keyword' },
    quantityAvailable: { type: 'integer' },
    condition: { type: 'keyword' },
    sellerName: {
      type: 'text',
      analyzer: 'keyword',
      fields: {
        arabic: {
          type: 'text',
          analyzer: 'arabic',
        },
      },
    },
    sellerRating: { type: 'float' },

    // Location
    location: {
      properties: {
        city: {
          type: 'text',
          analyzer: 'keyword',
          fields: {
            arabic: {
              type: 'text',
              analyzer: 'arabic',
            },
          },
        },
        country: {
          type: 'text',
          analyzer: 'keyword',
          fields: {
            arabic: {
              type: 'text',
              analyzer: 'arabic',
            },
          },
        },
        coordinates: { type: 'geo_point' },
      },
    },

    // Search and analytics
    searchKeywords: {
      type: 'text',
      analyzer: 'keyword',
    },
    tags: { type: 'keyword' },
    attributes: {
      type: 'object',
      dynamic: true,
    },

    // Quality and trust
    featured: { type: 'boolean' },
    verified: { type: 'boolean' },
    qualityRating: { type: 'keyword' },

    // Metadata
    images: {
      type: 'nested',
      properties: {
        url: { type: 'keyword' },
        alt: { type: 'text' },
      },
    },
    status: { type: 'keyword' },
    createdAt: { type: 'date' },
    updatedAt: { type: 'date' },
  },
};

export const searchIndexSettings = {
  analysis: {
    analyzer: {
      arabic: {
        type: 'arabic',
      },
      english: {
        type: 'english',
      },
      text_search: {
        type: 'custom',
        tokenizer: 'standard',
        filter: [
          'lowercase',
          'stop',
          'snowball',
          'ascii_folding',
        ],
      },
      part_number: {
        type: 'custom',
        tokenizer: 'keyword',
        filter: [
          'lowercase',
          'trim',
        ],
      },
    },
    filter: {
      arabic_stop: {
        type: 'stop',
        stopwords: '_arabic_',
      },
      arabic_stemmer: {
        type: 'stemmer',
        language: 'arabic',
      },
    },
  },
  index: {
    max_result_window: 50000,
    number_of_shards: 2,
    number_of_replicas: 1,
  },
};