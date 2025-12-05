import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Part, PartSearchRequest, PartSearchResponse, Category, Brand, Review } from '@/types/parts';
import partsService from '@/services/parts';

interface PartsStore {
  // Search state
  searchQuery: string;
  searchResults: Part[];
  searchTotal: number;
  searchPage: number;
  searchLimit: number;
  searchFilters: Record<string, any>;
  searchSort: string;
  searchLoading: boolean;
  searchError: string | null;
  hasMoreResults: boolean;

  // Current part
  currentPart: Part | null;
  currentPartLoading: boolean;
  currentPartError: string | null;

  // Categories
  categories: Category[];
  categoriesLoading: boolean;
  categoriesError: string | null;

  // Brands
  brands: Brand[];
  brandsLoading: boolean;
  brandsError: string | null;

  // Compare list
  compareList: Part[];
  compareListMaxSize: number;

  // Favorites
  favorites: string[];
  favoritesLoading: boolean;
  favoritesError: string | null;

  // Recently viewed
  recentlyViewed: Part[];
  recentlyViewedMaxSize: number;

  // Search history
  searchHistory: string[];
  searchHistoryMaxSize: number;

  // Search suggestions
  searchSuggestions: string[];
  searchSuggestionsLoading: boolean;

  // Bulk operations
  selectedParts: string[];
  bulkOperationLoading: boolean;
  bulkOperationError: string | null;

  // Actions
  setSearchQuery: (query: string) => void;
  setSearchFilters: (filters: Record<string, any>) => void;
  setSearchSort: (sort: string) => void;
  searchParts: (query?: string, page?: number) => Promise<void>;
  loadMoreResults: () => Promise<void>;
  clearSearchResults: () => void;

  getCurrentPart: (id: string) => Promise<void>;
  clearCurrentPart: () => void;

  loadCategories: () => Promise<void>;
  loadBrands: () => Promise<void>;

  addToCompareList: (part: Part) => void;
  removeFromCompareList: (partId: string) => void;
  clearCompareList: () => void;
  toggleCompareList: (part: Part) => void;
  isInCompareList: (partId: string) => boolean;

  addToFavorites: (partId: string) => Promise<void>;
  removeFromFavorites: (partId: string) => Promise<void>;
  loadFavorites: () => Promise<void>;
  toggleFavorite: (partId: string) => Promise<void>;
  isFavorite: (partId: string) => boolean;

  addToRecentlyViewed: (part: Part) => void;
  clearRecentlyViewed: () => void;
  removeFromRecentlyViewed: (partId: string) => void;

  addToSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;
  removeFromSearchHistory: (query: string) => void;

  loadSearchSuggestions: (query: string) => Promise<void>;
  clearSearchSuggestions: () => void;

  togglePartSelection: (partId: string) => void;
  selectAllParts: () => void;
  clearSelection: () => void;
  bulkDelete: (partIds: string[]) => Promise<void>;

  trackPartView: (partId: string) => Promise<void>;

  // Utility actions
  clearErrors: () => void;
  resetStore: () => void;
}

const defaultStoreState = {
  // Search state
  searchQuery: '',
  searchResults: [],
  searchTotal: 0,
  searchPage: 1,
  searchLimit: 20,
  searchFilters: {},
  searchSort: 'relevance',
  searchLoading: false,
  searchError: null,
  hasMoreResults: false,

  // Current part
  currentPart: null,
  currentPartLoading: false,
  currentPartError: null,

  // Categories
  categories: [],
  categoriesLoading: false,
  categoriesError: null,

  // Brands
  brands: [],
  brandsLoading: false,
  brandsError: null,

  // Compare list
  compareList: [],
  compareListMaxSize: 5,

  // Favorites
  favorites: [],
  favoritesLoading: false,
  favoritesError: null,

  // Recently viewed
  recentlyViewed: [],
  recentlyViewedMaxSize: 20,

  // Search history
  searchHistory: [],
  searchHistoryMaxSize: 10,

  // Search suggestions
  searchSuggestions: [],
  searchSuggestionsLoading: false,

  // Bulk operations
  selectedParts: [],
  bulkOperationLoading: false,
  bulkOperationError: null,
};

export const usePartsStore = create<PartsStore>()(
  persist(
    (set, get) => ({
      ...defaultStoreState,

      // Search actions
      setSearchQuery: (query: string) => {
        set({ searchQuery: query });
      },

      setSearchFilters: (filters: Record<string, any>) => {
        set({ searchFilters: filters });
      },

      setSearchSort: (sort: string) => {
        set({ searchSort: sort });
      },

      searchParts: async (query?: string, page = 1) => {
        try {
          const currentState = get();
          const searchQuery = query || currentState.searchQuery;

          set({
            searchLoading: true,
            searchError: null,
            ...(page === 1 && { searchResults: [], searchPage: 1 })
          });

          const searchRequest: PartSearchRequest = {
            query: searchQuery,
            page,
            limit: currentState.searchLimit,
            sortBy: currentState.searchSort as any,
            ...currentState.searchFilters,
          };

          const searchResponse = await partsService.searchParts(searchRequest);

          if (page === 1) {
            set({
              searchResults: searchResponse.parts,
              searchTotal: searchResponse.totalCount,
              searchPage: page,
              hasMoreResults: searchResponse.hasMore,
              searchLoading: false,
            });
          } else {
            set({
              searchResults: [...currentState.searchResults, ...searchResponse.parts],
              searchTotal: searchResponse.totalCount,
              searchPage: page,
              hasMoreResults: searchResponse.hasMore,
              searchLoading: false,
            });
          }

          // Add to search history if query is provided
          if (searchQuery && page === 1) {
            get().addToSearchHistory(searchQuery);
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Search failed';
          set({
            searchLoading: false,
            searchError: errorMessage,
          });
        }
      },

      loadMoreResults: async () => {
        const currentState = get();
        if (!currentState.searchLoading && currentState.hasMoreResults) {
          await get().searchParts(undefined, currentState.searchPage + 1);
        }
      },

      clearSearchResults: () => {
        set({
          searchQuery: '',
          searchResults: [],
          searchTotal: 0,
          searchPage: 1,
          searchFilters: {},
          searchSort: 'relevance',
          hasMoreResults: false,
          searchError: null,
        });
      },

      // Current part actions
      getCurrentPart: async (id: string) => {
        try {
          set({ currentPartLoading: true, currentPartError: null });

          const part = await partsService.getPartById(id);

          set({
            currentPart: part,
            currentPartLoading: false,
          });

          // Add to recently viewed
          get().addToRecentlyViewed(part);

          // Track view
          get().trackPartView(id);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to load part';
          set({
            currentPartLoading: false,
            currentPartError: errorMessage,
          });
        }
      },

      clearCurrentPart: () => {
        set({
          currentPart: null,
          currentPartError: null,
        });
      },

      // Categories and brands
      loadCategories: async () => {
        try {
          set({ categoriesLoading: true, categoriesError: null });

          const categories = await partsService.getCategories();

          set({
            categories,
            categoriesLoading: false,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to load categories';
          set({
            categoriesLoading: false,
            categoriesError: errorMessage,
          });
        }
      },

      loadBrands: async () => {
        try {
          set({ brandsLoading: true, brandsError: null });

          const brands = await partsService.getBrands();

          set({
            brands,
            brandsLoading: false,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to load brands';
          set({
            brandsLoading: false,
            brandsError: errorMessage,
          });
        }
      },

      // Compare list actions
      addToCompareList: (part: Part) => {
        const currentState = get();
        if (currentState.compareList.length >= currentState.compareListMaxSize) {
          return;
        }

        if (!currentState.compareList.some(p => p.id === part.id)) {
          set({
            compareList: [...currentState.compareList, part],
          });
        }
      },

      removeFromCompareList: (partId: string) => {
        const currentState = get();
        set({
          compareList: currentState.compareList.filter(p => p.id !== partId),
        });
      },

      clearCompareList: () => {
        set({ compareList: [] });
      },

      toggleCompareList: (part: Part) => {
        const currentState = get();
        if (currentState.isInCompareList(part.id)) {
          get().removeFromCompareList(part.id);
        } else {
          get().addToCompareList(part);
        }
      },

      isInCompareList: (partId: string) => {
        const currentState = get();
        return currentState.compareList.some(p => p.id === partId);
      },

      // Favorites actions
      addToFavorites: async (partId: string) => {
        try {
          const currentState = get();
          if (!currentState.favorites.includes(partId)) {
            set({
              favorites: [...currentState.favorites, partId],
            });
          }
        } catch (error) {
          console.error('Failed to add to favorites:', error);
        }
      },

      removeFromFavorites: async (partId: string) => {
        try {
          const currentState = get();
          set({
            favorites: currentState.favorites.filter(id => id !== partId),
          });
        } catch (error) {
          console.error('Failed to remove from favorites:', error);
        }
      },

      loadFavorites: async () => {
        // This would typically load favorites from the server
        // For now, we'll just use the persisted state
      },

      toggleFavorite: async (partId: string) => {
        const currentState = get();
        if (currentState.isFavorite(partId)) {
          await get().removeFromFavorites(partId);
        } else {
          await get().addToFavorites(partId);
        }
      },

      isFavorite: (partId: string) => {
        const currentState = get();
        return currentState.favorites.includes(partId);
      },

      // Recently viewed actions
      addToRecentlyViewed: (part: Part) => {
        const currentState = get();
        const filtered = currentState.recentlyViewed.filter(p => p.id !== part.id);
        const updated = [part, ...filtered].slice(0, currentState.recentlyViewedMaxSize);

        set({ recentlyViewed: updated });
      },

      clearRecentlyViewed: () => {
        set({ recentlyViewed: [] });
      },

      removeFromRecentlyViewed: (partId: string) => {
        const currentState = get();
        set({
          recentlyViewed: currentState.recentlyViewed.filter(p => p.id !== partId),
        });
      },

      // Search history actions
      addToSearchHistory: (query: string) => {
        const currentState = get();
        if (!query.trim()) return;

        const filtered = currentState.searchHistory.filter(h => h !== query);
        const updated = [query, ...filtered].slice(0, currentState.searchHistoryMaxSize);

        set({ searchHistory: updated });
      },

      clearSearchHistory: () => {
        set({ searchHistory: [] });
      },

      removeFromSearchHistory: (query: string) => {
        const currentState = get();
        set({
          searchHistory: currentState.searchHistory.filter(h => h !== query),
        });
      },

      // Search suggestions actions
      loadSearchSuggestions: async (query: string) => {
        try {
          set({ searchSuggestionsLoading: true });

          const suggestions = await partsService.getSearchSuggestions(query);

          set({
            searchSuggestions: suggestions,
            searchSuggestionsLoading: false,
          });
        } catch (error) {
          console.error('Failed to load search suggestions:', error);
          set({
            searchSuggestions: [],
            searchSuggestionsLoading: false,
          });
        }
      },

      clearSearchSuggestions: () => {
        set({ searchSuggestions: [] });
      },

      // Bulk operations
      togglePartSelection: (partId: string) => {
        const currentState = get();
        const isSelected = currentState.selectedParts.includes(partId);

        set({
          selectedParts: isSelected
            ? currentState.selectedParts.filter(id => id !== partId)
            : [...currentState.selectedParts, partId],
        });
      },

      selectAllParts: () => {
        const currentState = get();
        const allPartIds = currentState.searchResults.map(part => part.id);
        set({ selectedParts: allPartIds });
      },

      clearSelection: () => {
        set({ selectedParts: [] });
      },

      bulkDelete: async (partIds: string[]) => {
        try {
          set({ bulkOperationLoading: true, bulkOperationError: null });

          await partsService.bulkDeleteParts(partIds);

          // Remove deleted parts from search results
          const currentState = get();
          const updatedResults = currentState.searchResults.filter(
            part => !partIds.includes(part.id)
          );

          set({
            searchResults: updatedResults,
            searchTotal: currentState.searchTotal - partIds.length,
            selectedParts: [],
            bulkOperationLoading: false,
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Bulk delete failed';
          set({
            bulkOperationLoading: false,
            bulkOperationError: errorMessage,
          });
        }
      },

      trackPartView: async (partId: string) => {
        try {
          await partsService.trackPartView(partId);
        } catch (error) {
          console.error('Failed to track part view:', error);
        }
      },

      // Utility actions
      clearErrors: () => {
        set({
          searchError: null,
          currentPartError: null,
          categoriesError: null,
          brandsError: null,
          favoritesError: null,
          bulkOperationError: null,
        });
      },

      resetStore: () => {
        set(defaultStoreState);
      },
    }),
    {
      name: 'parts-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        compareList: state.compareList,
        favorites: state.favorites,
        recentlyViewed: state.recentlyViewed,
        searchHistory: state.searchHistory,
      }),
    }
  )
);

// Selectors
export const useSearchResults = () => usePartsStore((state) => state.searchResults);
export const useSearchLoading = () => usePartsStore((state) => state.searchLoading);
export const useSearchError = () => usePartsStore((state) => state.searchError);
export const useCurrentPart = () => usePartsStore((state) => state.currentPart);
export const useCompareList = () => usePartsStore((state) => state.compareList);
export const useFavorites = () => usePartsStore((state) => state.favorites);
export const useRecentlyViewed = () => usePartsStore((state) => state.recentlyViewed);
export const useSearchHistory = () => usePartsStore((state) => state.searchHistory);
export const useSelectedParts = () => usePartsStore((state) => state.selectedParts);
export const useCategories = () => usePartsStore((state) => state.categories);
export const useBrands = () => usePartsStore((state) => state.brands);

// Action hooks
export const usePartsActions = () => usePartsStore((state) => ({
  setSearchQuery: state.setSearchQuery,
  setSearchFilters: state.setSearchFilters,
  setSearchSort: state.setSearchSort,
  searchParts: state.searchParts,
  loadMoreResults: state.loadMoreResults,
  clearSearchResults: state.clearSearchResults,
  getCurrentPart: state.getCurrentPart,
  clearCurrentPart: state.clearCurrentPart,
  loadCategories: state.loadCategories,
  loadBrands: state.loadBrands,
  addToCompareList: state.addToCompareList,
  removeFromCompareList: state.removeFromCompareList,
  clearCompareList: state.clearCompareList,
  toggleCompareList: state.toggleCompareList,
  addToFavorites: state.addToFavorites,
  removeFromFavorites: state.removeFromFavorites,
  loadFavorites: state.loadFavorites,
  toggleFavorite: state.toggleFavorite,
  addToRecentlyViewed: state.addToRecentlyViewed,
  clearRecentlyViewed: state.clearRecentlyViewed,
  removeFromRecentlyViewed: state.removeFromRecentlyViewed,
  addToSearchHistory: state.addToSearchHistory,
  clearSearchHistory: state.clearSearchHistory,
  removeFromSearchHistory: state.removeFromSearchHistory,
  loadSearchSuggestions: state.loadSearchSuggestions,
  clearSearchSuggestions: state.clearSearchSuggestions,
  togglePartSelection: state.togglePartSelection,
  selectAllParts: state.selectAllParts,
  clearSelection: state.clearSelection,
  bulkDelete: state.bulkDelete,
  trackPartView: state.trackPartView,
  clearErrors: state.clearErrors,
  resetStore: state.resetStore,
}));