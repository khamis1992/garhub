// Export all types
export * from './auth';
export * from './parts';
export * from './api';

// Common utility types
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
export type RequiredBy<T, K extends keyof T> = T & Required<Pick<T, K>>;
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};
export type DeepRequired<T> = {
  [P in keyof T]-?: T[P] extends object ? DeepRequired<T[P]> : T[P];
};

// Form types
export type FormField = {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url' | 'date' | 'select' | 'textarea' | 'checkbox' | 'radio' | 'file';
  required?: boolean;
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
  validation?: {
    min?: number;
    max?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    custom?: (value: any) => string | undefined;
  };
  disabled?: boolean;
  readonly?: boolean;
  autocomplete?: string;
  icon?: string;
  description?: string;
};

export type FormSection = {
  title: string;
  description?: string;
  fields: FormField[];
};

// Table types
export type TableColumn = {
  key: string;
  label: string;
  sortable?: boolean;
  filterable?: boolean;
  width?: string | number;
  align?: 'left' | 'center' | 'right';
  render?: (value: any, row: any) => React.ReactNode;
  className?: string;
};

export type TableAction = {
  key: string;
  label: string;
  icon?: string;
  onClick: (row: any) => void;
  disabled?: (row: any) => boolean;
  danger?: boolean;
  requireConfirm?: boolean;
  confirmMessage?: string;
};

// Modal types
export type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  showHeader?: boolean;
  showFooter?: boolean;
  footer?: React.ReactNode;
  className?: string;
  overlayClassName?: string;
};

// Toast types
export type ToastType = 'success' | 'error' | 'warning' | 'info';
export type ToastPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';

export type ToastProps = {
  id?: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
  position?: ToastPosition;
  persistent?: boolean;
  action?: {
    label: string;
    onClick: () => void;
  };
  icon?: string;
  className?: string;
  onClose?: () => void;
};

// Theme types
export type Theme = 'light' | 'dark' | 'auto';

export type ThemeColors = {
  primary: string;
  secondary: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  shadow: string;
};

// Language types
export type Language = 'en' | 'ar';
export type LanguageDirection = 'ltr' | 'rtl';

// Currency types
export type Currency = 'USD' | 'EUR' | 'GBP' | 'SAR' | 'AED' | 'KWD' | 'QAR' | 'BHD' | 'OMR' | 'JOD';

// Date/Time types
export type DateFormat = 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'DD MMM YYYY' | 'MMM DD, YYYY';
export type TimeFormat = '12h' | '24h';

// Responsive types
export type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
export type ScreenSize = {
  width: number;
  height: number;
  breakpoint: Breakpoint;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
};

// Permission types
export type Permission = string;
export type Role = string;
export type PermissionScope = 'read' | 'write' | 'delete' | 'admin';

// File types
export type FileType = 'image' | 'document' | 'video' | 'audio' | 'archive' | 'other';
export type FileUploadStatus = 'pending' | 'uploading' | 'complete' | 'error' | 'cancelled';

export type UploadedFile = {
  id: string;
  name: string;
  originalName: string;
  mimeType: string;
  size: number;
  type: FileType;
  url: string;
  thumbnailUrl?: string;
  metadata?: Record<string, any>;
  uploadedAt: string;
  uploadedBy: string;
};

// Chart types
export type ChartType = 'line' | 'bar' | 'area' | 'pie' | 'donut' | 'scatter' | 'bubble' | 'radar';
export type ChartData = {
  labels: string[];
  datasets: ChartDataset[];
};

export type ChartDataset = {
  label: string;
  data: number[];
  backgroundColor?: string | string[];
  borderColor?: string | string[];
  borderWidth?: number;
  fill?: boolean;
  tension?: number;
  type?: ChartType;
};

// Filter types
export type FilterOperator = 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'contains' | 'startsWith' | 'endsWith' | 'between' | 'exists';

export type FilterValue = string | number | boolean | string[] | number[] | null | undefined;

export type Filter = {
  field: string;
  operator: FilterOperator;
  value: FilterValue;
  label?: string;
};

export type FilterGroup = {
  operator: 'and' | 'or';
  filters: (Filter | FilterGroup)[];
};

// Sort types
export type SortDirection = 'asc' | 'desc';
export type SortField = string;

export type Sort = {
  field: SortField;
  direction: SortDirection;
  label?: string;
};

// Pagination types
export type Pagination = {
  page: number;
  limit: number;
  total: number;
  pages: number;
  hasNext: boolean;
  hasPrev: boolean;
};

export type PaginationOptions = {
  page?: number;
  limit?: number;
  offset?: number;
};

// Loading states
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export type LoadingStates = {
  [key: string]: LoadingState;
};

// Error states
export type ErrorState = {
  error: string | null;
  fieldErrors?: Record<string, string>;
  hasError: boolean;
};

// Selection types
export type Selection<T = any> = {
  selected: T[];
  selectedIds: string[];
  allSelected: boolean;
  partiallySelected: boolean;
};

// Keyboard navigation
export type KeyboardEvent = {
  key: string;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  preventDefault: () => void;
  stopPropagation: () => void;
};

// Accessibility types
export type AriaRole = string;
export type AriaLabel = string;
export type AriaDescribedBy = string;

// Component size types
export type ComponentSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

// Color variants
export type ColorVariant = 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' | 'gray';

// Button variants
export type ButtonVariant = 'solid' | 'outline' | 'ghost' | 'link';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

// Input variants
export type InputVariant = 'outline' | 'filled' | 'flushed' | 'unstyled';
export type InputSize = 'xs' | 'sm' | 'md' | 'lg';

// Card variants
export type CardVariant = 'elevated' | 'outline' | 'filled';
export type CardSize = 'sm' | 'md' | 'lg' | 'xl';

// Alert variants
export type AlertVariant = 'subtle' | 'solid' | 'left-accent' | 'top-accent';
export type AlertStatus = 'info' | 'warning' | 'success' | 'error';

// Modal variants
export type ModalVariant = 'default' | 'fullScreen';
export type ModalSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full';