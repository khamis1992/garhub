import { Client as ElasticsearchClient } from '@elastic/elasticsearch';
import { Pool } from 'pg';
import { logger } from '../config/logger';
import { getCacheService } from '../config/redis';
import { getDatabasePool } from '../config/database';
import config from '../config/config';
import {
  SearchDocument,
  SearchQuery,
  SearchResponse,
  SearchResult,
  SearchFacets,
  SearchSuggestion,
  SearchLog,
  searchIndexMapping,
  searchIndexSettings,
} from '../models/SearchIndex';
import { Language, PartCondition } from '@garhub/shared';

export class SearchService {
  private es: ElasticsearchClient;
  private db: Pool;
  private cache: Awaited<ReturnType<typeof getCacheService>>;
  private indexName = 'garhub_search';

  constructor() {
    this.es = new ElasticsearchClient({
      nodes: config.elasticsearch.nodes,
      username: config.elasticsearch.username,
      password: config.elasticsearch.password,
      maxRetries: config.elasticsearch.maxRetries,
      requestTimeout: config.elasticsearch.requestTimeout,
    });

    this.db = getDatabasePool();
  }

  private async initializeCache() {
    if (!this.cache) {
      this.cache = await getCacheService();
    }
  }

  async initializeIndex(): Promise<void> {
    try {
      // Check if index exists
      const indexExists = await this.es.indices.exists({
        index: this.indexName,
      });

      if (!indexExists) {
        // Create index with mapping and settings
        await this.es.indices.create({
          index: this.indexName,
          body: {
            settings: searchIndexSettings,
            mappings: {
              properties: searchIndexMapping.properties,
            },
          },
        });

        logger.info('Search index created successfully');
      } else {
        // Check if mapping needs updating
        const currentMapping = await this.es.indices.getMapping({
          index: this.indexName,
        });

        // TODO: Compare and update mapping if needed
        logger.info('Search index already exists');
      }
    } catch (error) {
      logger.error('Failed to initialize search index', {
        error: error.message,
      });
      throw error;
    }
  }

  async indexDocument(document: SearchDocument): Promise<void> {
    try {
      await this.es.index({
        index: this.indexName,
        id: `${document.type}_${document.id}`,
        body: document,
        refresh: 'wait_for',
      });

      logger.debug('Document indexed successfully', {
        documentId: document.id,
        type: document.type,
      });
    } catch (error) {
      logger.error('Failed to index document', {
        documentId: document.id,
        error: error.message,
      });
      throw error;
    }
  }

  async bulkIndex(documents: SearchDocument[]): Promise<void> {
    try {
      const body = documents.flatMap(doc => [
        {
          index: {
            _index: this.indexName,
            _id: `${doc.type}_${doc.id}`,
          },
        },
        doc,
      ]);

      const response = await this.es.bulk({
        body,
        refresh: 'wait_for',
      });

      if (response.errors) {
        const errors = response.items.filter(item => item.index?.error);
        logger.error('Bulk indexing errors', {
          errors: errors.map(item => item.index?.error),
        });
        throw new Error('Bulk indexing completed with errors');
      }

      logger.info('Documents bulk indexed successfully', {
        count: documents.length,
      });
    } catch (error) {
      logger.error('Failed to bulk index documents', {
        error: error.message,
        documentCount: documents.length,
      });
      throw error;
    }
  }

  async deleteDocument(type: string, id: string): Promise<void> {
    try {
      await this.es.delete({
        index: this.indexName,
        id: `${type}_${id}`,
        refresh: 'wait_for',
      });

      logger.debug('Document deleted successfully', {
        documentId: id,
        type,
      });
    } catch (error) {
      logger.error('Failed to delete document', {
        documentId: id,
        type,
        error: error.message,
      });
      throw error;
    }
  }

  async search(query: SearchQuery): Promise<SearchResponse> {
    await this.initializeCache();

    const startTime = Date.now();

    try {
      // Check cache for identical queries
      const cacheKey = this.cache.getSearchCacheKey(query.query || '', query.filters);
      const cached = await this.cache.get<SearchResponse>(cacheKey);
      if (cached) {
        return cached;
      }

      // Build Elasticsearch query
      const esQuery = this.buildElasticsearchQuery(query);

      // Execute search
      const response = await this.es.search({
        index: this.indexName,
        body: esQuery,
      });

      const searchTime = Date.now() - startTime;

      // Process results
      const searchResponse = this.processSearchResponse(response, query, searchTime);

      // Cache the result for 5 minutes
      await this.cache.set(cacheKey, searchResponse, 300);

      // Log search analytics
      await this.logSearchAnalytics(query, searchResponse);

      return searchResponse;
    } catch (error) {
      logger.error('Search failed', {
        query: query.query,
        filters: query.filters,
        error: error.message,
      });
      throw error;
    }
  }

  async getSuggestions(query: string, language: Language = 'en'): Promise<SearchSuggestion[]> {
    try {
      const esQuery = {
        suggest: {
          text: query,
          completion: {
            field: language === 'ar' ? 'nameAr.suggest' : 'name.suggest',
            size: 10,
            skip_duplicates: true,
          },
        },
      };

      const response = await this.es.search({
        index: this.indexName,
        body: esQuery,
      });

      const suggestions: SearchSuggestion[] = [];

      if (response.body.suggest?.completion) {
        for (const option of response.body.suggest.completion[0].options) {
          suggestions.push({
            text: option.text,
            type: 'part_name',
            score: option._score,
            payload: {
              id: option._source.id,
              type: option._source.type,
            },
          });
        }
      }

      return suggestions;
    } catch (error) {
      logger.error('Failed to get suggestions', {
        query,
        error: error.message,
      });
      return [];
    }
  }

  async getSimilarParts(partId: string, limit: number = 10): Promise<SearchResult[]> {
    try {
      // Get the original part
      const originalPart = await this.es.get({
        index: this.indexName,
        id: `part_${partId}`,
      });

      if (!originalPart.body._source) {
        throw new Error('Original part not found');
      }

      const source = originalPart.body._source as SearchDocument;

      // Build more_like_this query
      const esQuery = {
        query: {
          more_like_this: {
            fields: ['name', 'description', 'searchKeywords'],
            like: [{ _index: this.indexName, _id: `part_${partId}` }],
            min_term_freq: 1,
            max_query_terms: 12,
            min_doc_freq: 1,
          },
        },
        size: limit,
        filter: [
          { term: { type: 'part' } },
          { term: { status: 'active' } },
          { term: { tenantId: source.tenantId } },
        ],
      };

      const response = await this.es.search({
        index: this.indexName,
        body: esQuery,
      });

      return response.body.hits.hits.map(hit => ({
        id: hit._source.id,
        type: hit._source.type,
        partId: hit._source.partId,
        score: hit._score,
        partNumber: hit._source.partNumber,
        name: hit._source.name,
        nameAr: hit._source.nameAr,
        brandName: hit._source.brandName,
        categoryName: hit._source.categoryName,
        description: hit._source.description,
        images: hit._source.images,
        verified: hit._source.verified,
        featured: hit._source.featured,
      }));
    } catch (error) {
      logger.error('Failed to get similar parts', {
        partId,
        error: error.message,
      });
      return [];
    }
  }

  async getFacetedSearch(filters: any = {}): Promise<SearchFacets> {
    try {
      const esQuery = {
        size: 0, // We only want aggregations, not documents
        aggs: {
          categories: {
            terms: {
              field: 'categoryName.keyword',
              size: 50,
            },
          },
          brands: {
            terms: {
              field: 'brandName.keyword',
              size: 50,
            },
          },
          conditions: {
            terms: {
              field: 'condition',
              size: 10,
            },
          },
          price_ranges: {
            range: {
              field: 'price',
              ranges: [
                { key: '0-50', to: 50 },
                { key: '50-100', from: 50, to: 100 },
                { key: '100-500', from: 100, to: 500 },
                { key: '500-1000', from: 500, to: 1000 },
                { key: '1000+', from: 1000 },
              ],
            },
          },
          makes: {
            terms: {
              field: 'compatibleMakes',
              size: 50,
            },
          },
          years: {
            terms: {
              field: 'compatibleYears',
              size: 30,
            },
          },
          sellers: {
            terms: {
              field: 'sellerName.keyword',
              size: 50,
            },
          },
          ratings: {
            range: {
              field: 'sellerRating',
              ranges: [
                { key: '4+', from: 4 },
                { key: '3+', from: 3, to: 4 },
                { key: '2+', from: 2, to: 3 },
                { key: '1+', from: 1, to: 2 },
              ],
            },
          },
        },
        query: {
          bool: {
            filter: [
              { term: { status: 'active' } },
              ...this.buildFiltersQuery(filters),
            ],
          },
        },
      };

      const response = await this.es.search({
        index: this.indexName,
        body: esQuery,
      });

      const aggregations = response.body.aggregations;

      return {
        categories: aggregations.categories.buckets.map(bucket => ({
          name: bucket.key,
          count: bucket.doc_count,
        })),
        brands: aggregations.brands.buckets.map(bucket => ({
          name: bucket.key,
          count: bucket.doc_count,
        })),
        conditions: aggregations.conditions.buckets.map(bucket => ({
          name: bucket.key,
          count: bucket.doc_count,
        })),
        priceRanges: aggregations.price_ranges.buckets.map(bucket => ({
          range: bucket.key,
          count: bucket.doc_count,
        })),
        makes: aggregations.makes.buckets.map(bucket => ({
          name: bucket.key,
          count: bucket.doc_count,
        })),
        models: [], // TODO: Add model aggregation
        years: aggregations.years.buckets.map(bucket => ({
          year: bucket.key,
          count: bucket.doc_count,
        })),
        sellers: aggregations.sellers.buckets.map(bucket => ({
          name: bucket.key,
          count: bucket.doc_count,
        })),
        locations: [], // TODO: Add location aggregation
        ratings: aggregations.ratings.buckets.map(bucket => ({
          rating: parseFloat(bucket.key),
          count: bucket.doc_count,
        })),
      };
    } catch (error) {
      logger.error('Failed to get faceted search', {
        filters,
        error: error.message,
      });
      throw error;
    }
  }

  private buildElasticsearchQuery(query: SearchQuery): any {
    const must: any[] = [];
    const filter: any[] = [
      { term: { status: 'active' } },
    ];

    // Text search
    if (query.query) {
      const searchFields = query.language === 'ar'
        ? ['nameAr^3', 'descriptionAr^2', 'brandNameAr', 'categoryNameAr', 'partNumber^4']
        : ['name^3', 'description^2', 'brandName', 'categoryName', 'partNumber^4'];

      must.push({
        multi_match: {
          query: query.query,
          fields: searchFields,
          type: 'best_fields',
          fuzziness: 'AUTO',
          operator: 'and',
        },
      });
    }

    // Build filters
    filter.push(...this.buildFiltersQuery(query.filters));

    // Sort
    const sort = this.buildSortQuery(query.sort);

    // Pagination
    const from = (query.pagination.page - 1) * query.pagination.limit;

    const esQuery: any = {
      query: {
        bool: {
          must,
          filter,
        },
      },
      sort,
      from,
      size: query.pagination.limit,
      highlight: {
        fields: {
          name: {},
          description: {},
          nameAr: {},
          descriptionAr: {},
        },
        pre_tags: ['<mark>'],
        post_tags: ['</mark>'],
      },
    };

    // Add aggregations for faceting
    esQuery.aggs = {
      categories: {
        terms: {
          field: 'categoryName.keyword',
          size: 20,
        },
      },
      brands: {
        terms: {
          field: 'brandName.keyword',
          size: 20,
        },
      },
      conditions: {
        terms: {
          field: 'condition',
          size: 10,
        },
      },
      price_ranges: {
        range: {
          field: 'price',
          ranges: [
            { key: '0-50', to: 50 },
            { key: '50-100', from: 50, to: 100 },
            { key: '100-500', from: 100, to: 500 },
            { key: '500-1000', from: 500, to: 1000 },
            { key: '1000+', from: 1000 },
          ],
        },
      },
    };

    return esQuery;
  }

  private buildFiltersQuery(filters: any): any[] {
    const filterQueries: any[] = [];

    if (filters.category?.length) {
      filterQueries.push({ terms: { 'categoryName.keyword': filters.category } });
    }

    if (filters.brand?.length) {
      filterQueries.push({ terms: { 'brandName.keyword': filters.brand } });
    }

    if (filters.condition?.length) {
      filterQueries.push({ terms: { condition: filters.condition } });
    }

    if (filters.priceRange) {
      const priceFilter: any = { range: { price: {} } };
      if (filters.priceRange.min !== undefined) {
        priceFilter.range.price.gte = filters.priceRange.min;
      }
      if (filters.priceRange.max !== undefined) {
        priceFilter.range.price.lte = filters.priceRange.max;
      }
      if (Object.keys(priceFilter.range.price).length > 0) {
        filterQueries.push(priceFilter);
      }
    }

    if (filters.quantity?.min) {
      filterQueries.push({
        range: { quantityAvailable: { gte: filters.quantity.min } },
      });
    }

    if (filters.seller?.length) {
      filterQueries.push({ terms: { 'sellerName.keyword': filters.seller } });
    }

    if (filters.compatibility?.make) {
      filterQueries.push({ term: { compatibleMakes: filters.compatibility.make } });
    }

    if (filters.compatibility?.model) {
      filterQueries.push({ term: { compatibleModels: filters.compatibility.model } });
    }

    if (filters.compatibility?.year) {
      filterQueries.push({ term: { compatibleYears: filters.compatibility.year } });
    }

    if (filters.rating?.min) {
      filterQueries.push({
        range: { sellerRating: { gte: filters.rating.min } },
      });
    }

    if (filters.availability === 'in_stock') {
      filterQueries.push({
        range: { quantityAvailable: { gt: 0 } },
      });
    }

    if (filters.availability === 'out_of_stock') {
      filterQueries.push({
        term: { quantityAvailable: 0 },
      });
    }

    if (filters.verified !== undefined) {
      filterQueries.push({ term: { verified: filters.verified } });
    }

    if (filters.featured !== undefined) {
      filterQueries.push({ term: { featured: filters.featured } });
    }

    if (filters.partNumber) {
      filterQueries.push({
        term: { 'partNumber.keyword': filters.partNumber },
      });
    }

    if (filters.oemNumber) {
      filterQueries.push({
        term: { 'oemNumber.keyword': filters.oemNumber },
      });
    }

    // Geospatial filter
    if (filters.location?.coordinates && filters.location?.radius) {
      filterQueries.push({
        geo_distance: {
          distance: `${filters.location.radius}km`,
          'location.coordinates': filters.location.coordinates,
        },
      });
    }

    return filterQueries;
  }

  private buildSortQuery(sort: any): any[] {
    switch (sort.field) {
      case 'price_asc':
        return [{ price: { order: 'asc' } }, '_score'];
      case 'price_desc':
        return [{ price: { order: 'desc' } }, '_score'];
      case 'newest':
        return [{ createdAt: { order: 'desc' } }, '_score'];
      case 'rating':
        return [{ sellerRating: { order: 'desc' } }, '_score'];
      case 'quantity':
        return [{ quantityAvailable: { order: 'desc' } }, '_score'];
      case 'distance':
        // This would require additional logic for distance calculation
        return ['_score'];
      case 'relevance':
      default:
        return ['_score'];
    }
  }

  private processSearchResponse(response: any, query: SearchQuery, searchTime: number): SearchResponse {
    const hits = response.body.hits.hits;

    const results: SearchResult[] = hits.map(hit => ({
      id: hit._source.id,
      type: hit._source.type,
      partId: hit._source.partId,
      listingId: hit._source.listingId,
      score: hit._score,
      partNumber: hit._source.partNumber,
      oemNumber: hit._source.oemNumber,
      name: hit._source.name,
      nameAr: hit._source.nameAr,
      description: hit._source.description,
      brandName: hit._source.brandName,
      categoryName: hit._source.categoryName,
      price: hit._source.price,
      currency: hit._source.currency,
      quantityAvailable: hit._source.quantityAvailable,
      condition: hit._source.condition,
      sellerName: hit._source.sellerName,
      sellerRating: hit._source.sellerRating,
      location: hit._source.location,
      images: hit._source.images,
      compatibility: hit._source.compatibleMakes.length > 0 ? {
        makes: hit._source.compatibleMakes,
        models: hit._source.compatibleModels,
        years: hit._source.compatibleYears,
        confidence: 1.0, // TODO: Calculate confidence score
      } : undefined,
      featured: hit._source.featured,
      verified: hit._source.verified,
      highlights: hit.highlight,
    }));

    const aggregations = response.body.aggregations;

    const facets: SearchFacets = {
      categories: aggregations.categories?.buckets.map(bucket => ({
        name: bucket.key,
        count: bucket.doc_count,
      })) || [],
      brands: aggregations.brands?.buckets.map(bucket => ({
        name: bucket.key,
        count: bucket.doc_count,
      })) || [],
      conditions: aggregations.conditions?.buckets.map(bucket => ({
        name: bucket.key,
        count: bucket.doc_count,
      })) || [],
      priceRanges: aggregations.price_ranges?.buckets.map(bucket => ({
        range: bucket.key,
        count: bucket.doc_count,
      })) || [],
      makes: [], // TODO: Process make aggregations
      models: [], // TODO: Process model aggregations
      years: [], // TODO: Process year aggregations
      sellers: [], // TODO: Process seller aggregations
      locations: [], // TODO: Process location aggregations
      ratings: [], // TODO: Process rating aggregations
    };

    const totalPages = Math.ceil(response.body.hits.total.value / query.pagination.limit);

    return {
      results,
      totalCount: response.body.hits.total.value,
      searchTime,
      facets,
      pagination: {
        page: query.pagination.page,
        limit: query.pagination.limit,
        total: response.body.hits.total.value,
        totalPages,
        hasNext: query.pagination.page < totalPages,
        hasPrev: query.pagination.page > 1,
      },
    };
  }

  private async logSearchAnalytics(query: SearchQuery, response: SearchResponse): Promise<void> {
    try {
      const logEntry: SearchLog = {
        id: `search_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        query: query.query || '',
        filters: query.filters,
        resultsCount: response.totalCount,
        searchTime: response.searchTime,
        clickedResults: [],
        language: query.language,
        timestamp: new Date().toISOString(),
      };

      // Store in database for analytics
      await this.db.query(`
        INSERT INTO search_logs (
          id, query, filters, results_count, search_time, language, timestamp
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        logEntry.id,
        logEntry.query,
        JSON.stringify(logEntry.filters),
        logEntry.resultsCount,
        logEntry.searchTime,
        logEntry.language,
        logEntry.timestamp,
      ]);

      logger.debug('Search analytics logged', {
        query: query.query,
        resultsCount: response.totalCount,
        searchTime: response.searchTime,
      });
    } catch (error) {
      logger.error('Failed to log search analytics', {
        error: error.message,
      });
      // Don't throw error - analytics logging should not fail the search
    }
  }
}