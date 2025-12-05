# Component Library Specifications - Automotive Parts Marketplace

## Component Architecture Overview

### Design System Structure
```
src/
├── components/
│   ├── core/           # Basic UI primitives
│   ├── layout/         # Layout and navigation
│   ├── data/           # Data display components
│   ├── forms/          # Form inputs and controls
│   ├── automotive/     # Domain-specific components
│   └── patterns/       # Complex UI patterns
├── tokens/             # Design tokens (colors, spacing, etc.)
├── hooks/              # Custom React hooks
├── utils/              # Utility functions
└── styles/             # Global styles and themes
```

## Core Components

### 1. Button System

#### Base Button Component
```typescript
// components/core/Button.tsx
import React from 'react';
import { cn } from '@/utils/cn';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'bulk' | 'destructive';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  loading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  children: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({
    variant = 'primary',
    size = 'md',
    loading = false,
    icon,
    iconPosition = 'left',
    fullWidth = false,
    className,
    children,
    disabled,
    ...props
  }, ref) => {
    const baseClasses = 'inline-flex items-center justify-center font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2';

    const variants = {
      primary: 'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500 disabled:bg-gray-300',
      secondary: 'bg-gray-600 text-white hover:bg-gray-700 focus:ring-gray-500',
      outline: 'border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 focus:ring-blue-500',
      ghost: 'text-gray-700 hover:bg-gray-100 focus:ring-gray-500',
      bulk: 'bg-teal-600 text-white hover:bg-teal-700 focus:ring-teal-500',
      destructive: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500'
    };

    const sizes = {
      sm: 'px-3 py-1.5 text-sm',
      md: 'px-4 py-2 text-base',
      lg: 'px-6 py-3 text-lg',
      xl: 'px-8 py-4 text-xl'
    };

    return (
      <button
        ref={ref}
        className={cn(
          baseClasses,
          variants[variant],
          sizes[size],
          fullWidth && 'w-full',
          disabled && 'opacity-50 cursor-not-allowed',
          className
        )}
        disabled={disabled || loading}
        {...props}
      >
        {loading && (
          <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
        )}
        {icon && iconPosition === 'left' && <span className="mr-2">{icon}</span>}
        {children}
        {icon && iconPosition === 'right' && <span className="ml-2">{icon}</span>}
      </button>
    );
  }
);

// B2B Bulk Action Button
export const BulkActionButton: React.FC<BulkActionButtonProps> = ({
  selectedCount,
  action,
  onAction,
  ...props
}) => {
  return (
    <Button
      variant="bulk"
      disabled={selectedCount === 0}
      onClick={onAction}
      {...props}
    >
      {action} ({selectedCount})
    </Button>
  );
};
```

#### Button Usage Examples
```typescript
// Primary action
<Button variant="primary" size="md">
  Add to Cart
</Button>

// With icon
<Button variant="outline" icon={<PlusIcon />}>
  New Order
</Button>

// Bulk action for B2B
<BulkActionButton
  selectedCount={24}
  action="Export Selected"
  onAction={handleBulkExport}
/>

// Loading state
<Button loading disabled>
  Processing...
</Button>

// Full width for mobile
<Button fullWidth variant="primary">
  Complete Order
</Button>
```

### 2. Input System

#### Form Input Components
```typescript
// components/forms/Input.tsx
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({
    label,
    error,
    helperText,
    leftIcon,
    rightIcon,
    fullWidth = true,
    className,
    ...props
  }, ref) => {
    const baseClasses = 'border rounded-lg px-3 py-2 text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors';

    const stateClasses = error
      ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
      : 'border-gray-300';

    return (
      <div className={fullWidth ? 'w-full' : ''}>
        {label && (
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            className={cn(
              baseClasses,
              stateClasses,
              leftIcon && 'pl-10',
              rightIcon && 'pr-10',
              fullWidth && 'w-full',
              className
            )}
            {...props}
          />
          {rightIcon && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
              {rightIcon}
            </div>
          )}
        </div>
        {error && (
          <p className="mt-1 text-sm text-red-600">{error}</p>
        )}
        {helperText && !error && (
          <p className="mt-1 text-sm text-gray-500">{helperText}</p>
        )}
      </div>
    );
  }
);

// Automotive Part Search Input
export const PartSearchInput: React.FC<PartSearchInputProps> = ({
  onSearch,
  suggestions,
  ...props
}) => {
  const [value, setValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  return (
    <div className="relative">
      <Input
        placeholder="Search by part number, name, or VIN..."
        leftIcon={<SearchIcon />}
        rightIcon={
          <div className="flex space-x-2">
            <button className="p-1 hover:bg-gray-100 rounded">
              <CameraIcon />
            </button>
            <button className="p-1 hover:bg-gray-100 rounded">
              <MicrophoneIcon />
            </button>
          </div>
        }
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setShowSuggestions(true);
        }}
        {...props}
      />

      {showSuggestions && suggestions && suggestions.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg">
          {suggestions.map((suggestion, index) => (
            <button
              key={index}
              className="w-full px-4 py-3 text-left hover:bg-gray-50 flex items-center justify-between"
              onClick={() => {
                setValue(suggestion.text);
                setShowSuggestions(false);
                onSearch(suggestion.text);
              }}
            >
              <div>
                <div className="font-medium">{suggestion.text}</div>
                <div className="text-sm text-gray-500">{suggestion.category}</div>
              </div>
              <ArrowRightIcon className="h-4 w-4 text-gray-400" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
```

### 3. Card Components

#### Part Card Component
```typescript
// components/automotive/PartCard.tsx
interface PartCardProps {
  part: Part;
  showDealer?: boolean;
  showPricing?: boolean;
  showCompatibility?: boolean;
  comparisonMode?: boolean;
  onAddToCart?: (part: Part) => void;
  onAddToRFQ?: (part: Part) => void;
  onCompare?: (part: Part) => void;
}

export const PartCard: React.FC<PartCardProps> = ({
  part,
  showDealer = true,
  showPricing = true,
  showCompatibility = true,
  comparisonMode = false,
  onAddToCart,
  onAddToRFQ,
  onCompare
}) => {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-lg transition-shadow">
      {/* Part Image */}
      <div className="aspect-square w-full bg-gray-100 rounded-lg mb-3 flex items-center justify-center">
        {part.image ? (
          <img src={part.image} alt={part.name} className="w-full h-full object-cover rounded-lg" />
        ) : (
          <CarIcon className="h-12 w-12 text-gray-400" />
        )}
      </div>

      {/* Part Info */}
      <div className="mb-3">
        <h3 className="font-semibold text-gray-900 mb-1 line-clamp-2">{part.name}</h3>
        <p className="text-sm text-gray-500">Part #: {part.partNumber}</p>
        {part.oem && (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 mt-1">
            OEM
          </span>
        )}
      </div>

      {/* Rating and Reviews */}
      <div className="flex items-center mb-3">
        <div className="flex items-center">
          {[...Array(5)].map((_, i) => (
            <StarIcon
              key={i}
              className={cn(
                'h-4 w-4',
                i < Math.floor(part.rating) ? 'text-yellow-400' : 'text-gray-300'
              )}
            />
          ))}
        </div>
        <span className="ml-2 text-sm text-gray-500">({part.reviewCount})</span>
      </div>

      {/* Pricing */}
      {showPricing && (
        <div className="mb-3">
          <div className="flex items-baseline">
            <span className="text-xl font-bold text-gray-900">${part.price}</span>
            {part.originalPrice && part.originalPrice > part.price && (
              <span className="ml-2 text-sm text-gray-500 line-through">
                ${part.originalPrice}
              </span>
            )}
          </div>
          {part.discount > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
              {part.discount}% OFF
            </span>
          )}
        </div>
      )}

      {/* Dealer Info */}
      {showDealer && part.dealer && (
        <div className="mb-3 pb-3 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="w-6 h-6 bg-gray-200 rounded-full mr-2"></div>
              <div>
                <p className="text-sm font-medium text-gray-900">{part.dealer.name}</p>
                <div className="flex items-center text-xs text-gray-500">
                  <span>⭐ {part.dealer.rating}</span>
                  <span className="mx-1">•</span>
                  <span>{part.dealer.location}</span>
                </div>
              </div>
            </div>
            {part.dealer.verified && (
              <CheckCircleIcon className="h-5 w-5 text-green-500" />
            )}
          </div>
        </div>
      )}

      {/* Compatibility */}
      {showCompatibility && part.compatibility && (
        <div className="mb-3">
          <p className="text-sm text-gray-600 mb-1">Compatible with:</p>
          <div className="flex flex-wrap gap-1">
            {part.compatibility.slice(0, 2).map((vehicle, index) => (
              <span key={index} className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-700">
                {vehicle.make} {vehicle.model}
              </span>
            ))}
            {part.compatibility.length > 2 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-700">
                +{part.compatibility.length - 2} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* Availability Status */}
      <div className="mb-3">
        <div className="flex items-center">
          <div className={cn(
            'w-2 h-2 rounded-full mr-2',
            part.stock > 0 ? 'bg-green-500' : 'bg-red-500'
          )} />
          <span className="text-sm text-gray-600">
            {part.stock > 0
              ? `${part.stock} in stock`
              : 'Out of stock'
            }
          </span>
          {part.estimatedDelivery && (
            <span className="ml-auto text-sm text-gray-500">
              ⚡ {part.estimatedDelivery}
            </span>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-2">
        <Button
          size="sm"
          onClick={() => onAddToCart?.(part)}
          disabled={part.stock === 0}
          fullWidth
        >
          Add to Cart
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onAddToRFQ?.(part)}
        >
          RFQ
        </Button>

        {comparisonMode && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onCompare?.(part)}
          >
            <ScaleIcon className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
};
```

## Layout Components

### 1. Responsive Grid System
```typescript
// components/layout/Grid.tsx
interface GridProps {
  children: React.ReactNode;
  cols?: {
    mobile?: number;
    tablet?: number;
    desktop?: number;
    wide?: number;
  };
  gap?: number;
  className?: string;
}

export const Grid: React.FC<GridProps> = ({
  children,
  cols = { mobile: 1, tablet: 2, desktop: 3, wide: 4 },
  gap = 4,
  className
}) => {
  const gridClasses = cn(
    'grid',
    `grid-cols-${cols.mobile}`,
    `md:grid-cols-${cols.tablet}`,
    `lg:grid-cols-${cols.desktop}`,
    `xl:grid-cols-${cols.wide}`,
    `gap-${gap}`,
    className
  );

  return <div className={gridClasses}>{children}</div>;
};
```

### 2. Navigation Components
```typescript
// components/layout/Navigation.tsx
interface NavigationProps {
  items: NavigationItem[];
  currentPath?: string;
  userRole?: UserRole;
  language?: 'en' | 'ar';
  searchBar?: React.ReactNode;
  notifications?: React.ReactNode;
}

export const Navigation: React.FC<NavigationProps> = ({
  items,
  currentPath,
  userRole,
  language = 'en',
  searchBar,
  notifications
}) => {
  const isRTL = language === 'ar';

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex items-center">
            <Link href="/" className="flex items-center space-x-2">
              <Logo />
              <span className="font-bold text-xl">AutoPartsHub</span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-8">
            {items.map((item) => {
              if (item.roles && !item.roles.includes(userRole)) {
                return null;
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'px-3 py-2 rounded-md text-sm font-medium transition-colors',
                    currentPath === item.href
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-700 hover:bg-gray-100'
                  )}
                >
                  {language === 'ar' ? item.labelAr : item.label}
                </Link>
              );
            })}
          </div>

          {/* Right side items */}
          <div className="flex items-center space-x-4">
            {searchBar && searchBar}
            {notifications && notifications}

            {/* Language switcher */}
            <LanguageSwitcher currentLanguage={language} />

            {/* User menu */}
            <UserMenu />

            {/* Mobile menu button */}
            <MobileMenuButton />
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <MobileNavigation items={items} userRole={userRole} language={language} />
    </nav>
  );
};
```

## Data Display Components

### 1. Advanced Data Table
```typescript
// components/data/DataTable.tsx
interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  selectable?: boolean;
  sortable?: boolean;
  filterable?: boolean;
  pagination?: PaginationConfig;
  bulkActions?: BulkAction[];
  exportFormats?: ExportFormat[];
  loading?: boolean;
  onSelectionChange?: (selectedRows: T[]) => void;
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  selectable = false,
  sortable = true,
  filterable = true,
  pagination,
  bulkActions = [],
  exportFormats = [],
  loading = false,
  onSelectionChange
}: DataTableProps<T>) {
  const [selectedRows, setSelectedRows] = useState<Set<string | number>>(new Set());
  const [sortConfig, setSortConfig] = useState<SortConfig | null>(null);
  const [filters, setFilters] = useState<Record<string, FilterValue>>({});

  // Handle sorting
  const handleSort = (key: keyof T) => {
    let direction: 'ascending' | 'descending' = 'ascending';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
      direction = 'descending';
    }
    setSortConfig({ key, direction });
  };

  // Handle selection
  const handleSelectAll = () => {
    if (selectedRows.size === data.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(data.map(item => item.id)));
    }
  };

  const handleSelectRow = (id: string | number) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRows(newSelected);
  };

  // Apply sorting and filtering
  const processedData = useMemo(() => {
    let filteredData = data;

    // Apply filters
    if (Object.keys(filters).length > 0) {
      filteredData = data.filter(item => {
        return Object.entries(filters).every(([key, value]) => {
          if (!value) return true;
          return String(item[key]).toLowerCase().includes(String(value).toLowerCase());
        });
      });
    }

    // Apply sorting
    if (sortConfig) {
      filteredData = [...filteredData].sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];

        if (aValue < bValue) {
          return sortConfig.direction === 'ascending' ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'ascending' ? 1 : -1;
        }
        return 0;
      });
    }

    return filteredData;
  }, [data, filters, sortConfig]);

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      {/* Header with controls */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            {/* Bulk actions */}
            {selectable && selectedRows.size > 0 && (
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-700">
                  {selectedRows.size} selected
                </span>
                {bulkActions.map((action) => (
                  <Button
                    key={action.key}
                    variant="outline"
                    size="sm"
                    onClick={() => action.onAction(Array.from(selectedRows))}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {/* Export options */}
            {exportFormats.length > 0 && (
              <ExportMenu
                formats={exportFormats}
                data={processedData}
                columns={columns}
              />
            )}

            {/* Filters */}
            {filterable && (
              <FilterButton
                columns={columns}
                filters={filters}
                onFiltersChange={setFilters}
              />
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {/* Select all checkbox */}
              {selectable && (
                <th className="px-6 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={selectedRows.size === data.length}
                    onChange={handleSelectAll}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                </th>
              )}

              {/* Column headers */}
              {columns.map((column) => (
                <th
                  key={column.key}
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  {sortable && column.sortable !== false ? (
                    <button
                      onClick={() => handleSort(column.key as keyof T)}
                      className="flex items-center space-x-1 hover:text-gray-700"
                    >
                      <span>{column.header}</span>
                      {sortConfig?.key === column.key && (
                        <ArrowUpDownIcon className="h-4 w-4" />
                      )}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="bg-white divide-y divide-gray-200">
            {loading ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)} className="px-6 py-12 text-center">
                  <div className="flex items-center justify-center">
                    <svg className="animate-spin h-6 w-6" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span className="ml-2">Loading...</span>
                  </div>
                </td>
              </tr>
            ) : processedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)} className="px-6 py-12 text-center text-gray-500">
                  No data available
                </td>
              </tr>
            ) : (
              processedData.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50">
                  {/* Row checkbox */}
                  {selectable && (
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        checked={selectedRows.has(row.id)}
                        onChange={() => handleSelectRow(row.id)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                    </td>
                  )}

                  {/* Row cells */}
                  {columns.map((column) => (
                    <td key={column.key} className="px-6 py-4 whitespace-nowrap">
                      {column.render ? column.render(row[column.key], row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination && (
        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          onPageChange={pagination.onPageChange}
          totalItems={processedData.length}
        />
      )}
    </div>
  );
}
```

## Automotive-Specific Components

### 1. Compatibility Checker
```typescript
// components/automotive/CompatibilityChecker.tsx
interface CompatibilityCheckerProps {
  onVehicleSelect?: (vehicle: Vehicle) => void;
  onCompatibleParts?: (parts: Part[]) => void;
  showAlternatives?: boolean;
}

export const CompatibilityChecker: React.FC<CompatibilityCheckerProps> = ({
  onVehicleSelect,
  onCompatibleParts,
  showAlternatives = true
}) => {
  const [searchType, setSearchType] = useState<'vin' | 'manual'>('vin');
  const [vin, setVin] = useState('');
  const [vehicle, setVehicle] = useState<Partial<Vehicle>>({});
  const [compatibleParts, setCompatibleParts] = useState<Part[]>([]);
  const [loading, setLoading] = useState(false);

  const handleVINSearch = async () => {
    setLoading(true);
    try {
      const vehicleData = await lookupVehicleByVIN(vin);
      setVehicle(vehicleData);
      const parts = await findCompatibleParts(vehicleData);
      setCompatibleParts(parts);
      onVehicleSelect?.(vehicleData);
      onCompatibleParts?.(parts);
    } catch (error) {
      console.error('VIN lookup failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleManualSearch = async () => {
    setLoading(true);
    try {
      const parts = await findCompatibleParts(vehicle);
      setCompatibleParts(parts);
      onCompatibleParts?.(parts);
    } catch (error) {
      console.error('Manual search failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      <h3 className="text-lg font-semibold mb-4">Check Compatibility</h3>

      {/* Search Type Selector */}
      <div className="flex space-x-4 mb-4">
        <button
          onClick={() => setSearchType('vin')}
          className={cn(
            'flex-1 py-2 px-4 rounded-lg font-medium transition-colors',
            searchType === 'vin'
              ? 'bg-blue-100 text-blue-700 border border-blue-300'
              : 'bg-gray-100 text-gray-700 border border-gray-300'
          )}
        >
          <BarcodeIcon className="inline h-4 w-4 mr-2" />
          VIN Search
        </button>
        <button
          onClick={() => setSearchType('manual')}
          className={cn(
            'flex-1 py-2 px-4 rounded-lg font-medium transition-colors',
            searchType === 'manual'
              ? 'bg-blue-100 text-blue-700 border border-blue-300'
              : 'bg-gray-100 text-gray-700 border border-gray-300'
          )}
        >
          <CarIcon className="inline h-4 w-4 mr-2" />
          Manual Entry
        </button>
      </div>

      {/* VIN Search */}
      {searchType === 'vin' && (
        <div className="space-y-4">
          <Input
            placeholder="Enter 17-digit VIN number"
            value={vin}
            onChange={(e) => setVin(e.target.value)}
            maxLength={17}
            leftIcon={<BarcodeIcon />}
            helperText="Found on dashboard or registration documents"
          />

          <div className="flex space-x-2">
            <Button
              onClick={handleVINSearch}
              disabled={vin.length !== 17 || loading}
              fullWidth
            >
              {loading ? 'Searching...' : 'Search by VIN'}
            </Button>
            <Button variant="outline">
              <CameraIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Manual Entry */}
      {searchType === 'manual' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Select
              placeholder="Select Make"
              value={vehicle.make}
              onChange={(make) => setVehicle({ ...vehicle, make })}
              options={vehicleMakes}
            />
            <Select
              placeholder="Select Model"
              value={vehicle.model}
              onChange={(model) => setVehicle({ ...vehicle, model })}
              options={vehicleModels[vehicle.make] || []}
              disabled={!vehicle.make}
            />
            <Select
              placeholder="Select Year"
              value={vehicle.year}
              onChange={(year) => setVehicle({ ...vehicle, year })}
              options={yearOptions}
              disabled={!vehicle.model}
            />
          </div>

          <Button
            onClick={handleManualSearch}
            disabled={!vehicle.make || !vehicle.model || !vehicle.year || loading}
            fullWidth
          >
            {loading ? 'Searching...' : 'Find Compatible Parts'}
          </Button>
        </div>
      )}

      {/* Results */}
      {compatibleParts.length > 0 && (
        <div className="mt-6 pt-6 border-t border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-medium">
              {compatibleParts.length} Compatible Parts Found
            </h4>
            <Button variant="outline" size="sm">
              Filter Results
            </Button>
          </div>

          <div className="space-y-3">
            {compatibleParts.slice(0, 5).map((part) => (
              <div key={part.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                    <CarIcon className="h-6 w-6 text-gray-400" />
                  </div>
                  <div>
                    <p className="font-medium">{part.name}</p>
                    <p className="text-sm text-gray-500">{part.partNumber}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-medium">${part.price}</p>
                  <p className="text-sm text-green-600">✓ Compatible</p>
                </div>
              </div>
            ))}
          </div>

          {compatibleParts.length > 5 && (
            <Button variant="outline" className="w-full mt-3">
              View All {compatibleParts.length} Parts
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
```

### 2. Vehicle Specification Display
```typescript
// components/automotive/VehicleSpecs.tsx
interface VehicleSpecsProps {
  vehicle: Vehicle;
  showCompatibilityBadge?: boolean;
  compact?: boolean;
}

export const VehicleSpecs: React.FC<VehicleSpecsProps> = ({
  vehicle,
  showCompatibilityBadge = true,
  compact = false
}) => {
  if (compact) {
    return (
      <div className="flex items-center space-x-3 text-sm">
        <span className="font-medium">{vehicle.year} {vehicle.make} {vehicle.model}</span>
        {showCompatibilityBadge && (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
            <CheckCircleIcon className="h-3 w-3 mr-1" />
            Compatible
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="bg-gray-50 rounded-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-medium text-gray-900">Vehicle Information</h4>
        {showCompatibilityBadge && (
          <span className="inline-flex items-center px-2 py-1 rounded text-sm font-medium bg-green-100 text-green-800">
            <CheckCircleIcon className="h-4 w-4 mr-1" />
            100% Compatible
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div>
          <p className="text-sm text-gray-500">Year</p>
          <p className="font-medium">{vehicle.year}</p>
        </div>
        <div>
          <p className="text-sm text-gray-500">Make</p>
          <p className="font-medium">{vehicle.make}</p>
        </div>
        <div>
          <p className="text-sm text-gray-500">Model</p>
          <p className="font-medium">{vehicle.model}</p>
        </div>
        <div>
          <p className="text-sm text-gray-500">Trim</p>
          <p className="font-medium">{vehicle.trim || 'N/A'}</p>
        </div>
        <div>
          <p className="text-sm text-gray-500">Engine</p>
          <p className="font-medium">{vehicle.engine || 'N/A'}</p>
        </div>
        <div>
          <p className="text-sm text-gray-500">Transmission</p>
          <p className="font-medium">{vehicle.transmission || 'N/A'}</p>
        </div>
        <div>
          <p className="text-sm text-gray-500">Drive Type</p>
          <p className="font-medium">{vehicle.driveType || 'N/A'}</p>
        </div>
        <div>
          <p className="text-sm text-gray-500">Fuel Type</p>
          <p className="font-medium">{vehicle.fuelType || 'N/A'}</p>
        </div>
      </div>
    </div>
  );
};
```

## Performance Optimizations

### 1. Lazy Loading Components
```typescript
// components/LazyLoad.tsx
import { lazy, Suspense } from 'react';

export const LazyComponent = ({ component: Component, ...props }) => {
  return (
    <Suspense fallback={<div className="animate-pulse bg-gray-200 h-32 rounded-lg" />}>
      <Component {...props} />
    </Suspense>
  );
};

// Usage
const LazyPartComparison = lazy(() => import('./automotive/PartComparison'));

export const PartComparison = (props) => (
  <LazyComponent component={LazyPartComparison} {...props} />
);
```

### 2. Virtual Scrolling for Large Lists
```typescript
// components/VirtualList.tsx
import { FixedSizeList as List } from 'react-window';

interface VirtualListProps {
  items: any[];
  itemHeight: number;
  height: number;
  renderItem: (props: any) => React.ReactNode;
}

export const VirtualList: React.FC<VirtualListProps> = ({
  items,
  itemHeight,
  height,
  renderItem
}) => {
  return (
    <List
      height={height}
      itemCount={items.length}
      itemSize={itemHeight}
      itemData={items}
    >
      {renderItem}
    </List>
  );
};
```

## Testing Guidelines

### 1. Component Testing Template
```typescript
// __tests__/Button.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '../Button';

describe('Button', () => {
  it('renders with default props', () => {
    render(<Button>Click me</Button>);
    const button = screen.getByRole('button', { name: 'Click me' });
    expect(button).toBeInTheDocument();
    expect(button).toHaveClass('bg-blue-600', 'text-white');
  });

  it('handles click events', () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Click me</Button>);

    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('shows loading state', () => {
    render(<Button loading>Click me</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.getByRole('button')).toHaveClass('opacity-50');
  });

  it('supports different variants', () => {
    const { rerender } = render(<Button variant="outline">Outline</Button>);
    expect(screen.getByRole('button')).toHaveClass('border', 'border-gray-300');

    rerender(<Button variant="bulk">Bulk</Button>);
    expect(screen.getByRole('button')).toHaveClass('bg-teal-600');
  });
});
```

This comprehensive component library specification provides the foundation for building a consistent, performant, and accessible automotive parts marketplace interface that can scale from startup to enterprise levels.