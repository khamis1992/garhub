import { format, parseISO, isValid } from 'date-fns';
import { enUS, arSA } from 'date-fns/locale';
import { CURRENCIES, DATE_FORMATS } from './constants';

// Number formatting
export const formatNumber = (
  value: number,
  options: {
    decimals?: number;
    thousandsSeparator?: boolean;
    locale?: string;
  } = {}
): string => {
  const { decimals = 0, thousandsSeparator = true, locale = 'en-US' } = options;

  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: thousandsSeparator,
  }).format(value);
};

// Currency formatting
export const formatCurrency = (
  amount: number,
  currency: keyof typeof CURRENCIES = 'USD',
  locale: string = 'en-US'
): string => {
  const currencyConfig = CURRENCIES[currency];

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: currencyConfig.precision,
    maximumFractionDigits: currencyConfig.precision,
  }).format(amount);
};

// Percentage formatting
export const formatPercentage = (
  value: number,
  decimals: number = 1,
  locale: string = 'en-US'
): string => {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
};

// File size formatting
export const formatFileSize = (bytes: number, decimals: number = 2): string => {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

// Date formatting
export const formatDate = (
  date: string | Date,
  formatString: string = DATE_FORMATS.ISO,
  locale: string = 'en'
): string => {
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : date;

    if (!isValid(dateObj)) {
      return 'Invalid Date';
    }

    const localeObj = locale === 'ar' ? arSA : enUS;
    return format(dateObj, formatString, { locale: localeObj });
  } catch (error) {
    console.error('Date formatting error:', error);
    return 'Invalid Date';
  }
};

// Relative time formatting
export const formatRelativeTime = (
  date: string | Date,
  locale: string = 'en'
): string => {
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : date;
    const now = new Date();

    if (!isValid(dateObj)) {
      return 'Invalid Date';
    }

    const diffInSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000);

    if (diffInSeconds < 60) {
      return locale === 'ar' ? 'الآن' : 'Just now';
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return locale === 'ar' ? `منذ ${minutes} دقيقة` : `${minutes} minutes ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return locale === 'ar' ? `منذ ${hours} ساعة` : `${hours} hours ago`;
    } else if (diffInSeconds < 2592000) {
      const days = Math.floor(diffInSeconds / 86400);
      return locale === 'ar' ? `منذ ${days} يوم` : `${days} days ago`;
    } else {
      return formatDate(date, 'dd MMM yyyy', locale);
    }
  } catch (error) {
    console.error('Relative time formatting error:', error);
    return 'Invalid Date';
  }
};

// Duration formatting
export const formatDuration = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${remainingSeconds}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  } else {
    return `${remainingSeconds}s`;
  }
};

// Phone number formatting
export const formatPhoneNumber = (phone: string, locale: string = 'en'): string => {
  try {
    // Remove all non-digit characters
    const cleaned = phone.replace(/\D/g, '');

    // Handle different countries
    if (cleaned.startsWith('966') && cleaned.length === 12) {
      // Saudi Arabia
      return `+966 ${cleaned.slice(3, 5)} ${cleaned.slice(5, 8)} ${cleaned.slice(8)}`;
    } else if (cleaned.startsWith('1') && cleaned.length === 10) {
      // US/Canada
      return `+1 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`;
    } else if (cleaned.startsWith('44') && cleaned.length === 11) {
      // UK
      return `+44 ${cleaned.slice(2, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`;
    } else {
      // Default formatting
      if (cleaned.length <= 3) {
        return cleaned;
      } else if (cleaned.length <= 6) {
        return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
      } else if (cleaned.length <= 10) {
        return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
      } else {
        return `+${cleaned}`;
      }
    }
  } catch (error) {
    console.error('Phone formatting error:', error);
    return phone;
  }
};

// Address formatting
export const formatAddress = (
  address: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  },
  locale: string = 'en'
): string => {
  try {
    const parts = [];

    if (address.street) parts.push(address.street);
    if (address.city) parts.push(address.city);
    if (address.state && address.postalCode) {
      parts.push(`${address.state} ${address.postalCode}`);
    } else {
      if (address.state) parts.push(address.state);
      if (address.postalCode) parts.push(address.postalCode);
    }
    if (address.country) parts.push(address.country);

    return parts.join(', ');
  } catch (error) {
    console.error('Address formatting error:', error);
    return 'Invalid Address';
  }
};

// Vehicle identification formatting
export const formatVIN = (vin: string): string => {
  try {
    if (!vin || vin.length !== 17) {
      return vin;
    }

    // Format VIN as groups of characters for better readability
    return `${vin.slice(0, 8)}-${vin.slice(8, 17)}`;
  } catch (error) {
    console.error('VIN formatting error:', error);
    return vin;
  }
};

// Part number formatting
export const formatPartNumber = (partNumber: string): string => {
  try {
    if (!partNumber) return '';

    // Remove extra spaces and convert to uppercase
    const cleaned = partNumber.replace(/\s+/g, ' ').trim().toUpperCase();

    // Add formatting based on common patterns
    if (cleaned.includes('-')) {
      return cleaned;
    } else if (cleaned.length >= 8) {
      return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}-${cleaned.slice(8)}`;
    } else if (cleaned.length >= 4) {
      return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
    } else {
      return cleaned;
    }
  } catch (error) {
    console.error('Part number formatting error:', error);
    return partNumber;
  }
};

// Rating formatting
export const formatRating = (rating: number, maxRating: number = 5): string => {
  try {
    const formattedRating = Math.round(rating * 10) / 10;
    return `${formattedRating}/${maxRating}`;
  } catch (error) {
    console.error('Rating formatting error:', error);
    return `0/${maxRating}`;
  }
};

// Stock status formatting
export const formatStockStatus = (
  quantity: number,
  lowStockThreshold: number = 10
): { status: string; color: string; icon: string } => {
  try {
    if (quantity === 0) {
      return {
        status: 'Out of Stock',
        color: 'error',
        icon: 'x-circle',
      };
    } else if (quantity <= lowStockThreshold) {
      return {
        status: `Low Stock (${quantity})`,
        color: 'warning',
        icon: 'alert-triangle',
      };
    } else {
      return {
        status: `In Stock (${quantity})`,
        color: 'success',
        icon: 'check-circle',
      };
    }
  } catch (error) {
    console.error('Stock status formatting error:', error);
    return {
      status: 'Unknown',
      color: 'gray',
      icon: 'help-circle',
    };
  }
};

// Price range formatting
export const formatPriceRange = (
  minPrice: number,
  maxPrice: number,
  currency: keyof typeof CURRENCIES = 'USD',
  locale: string = 'en-US'
): string => {
  try {
    if (minPrice === maxPrice) {
      return formatCurrency(minPrice, currency, locale);
    } else {
      return `${formatCurrency(minPrice, currency, locale)} - ${formatCurrency(maxPrice, currency, locale)}`;
    }
  } catch (error) {
    console.error('Price range formatting error:', error);
    return 'Price not available';
  }
};

// Discount formatting
export const formatDiscount = (
  originalPrice: number,
  salePrice: number,
  locale: string = 'en-US'
): string => {
  try {
    const discountPercentage = ((originalPrice - salePrice) / originalPrice) * 100;
    const sign = locale === 'ar' ? 'خصم' : 'off';
    return `${formatPercentage(discountPercentage / 100)} ${sign}`;
  } catch (error) {
    console.error('Discount formatting error:', error);
    return 'No discount';
  }
};

// Search query formatting
export const formatSearchQuery = (query: string): string => {
  try {
    if (!query) return '';

    // Remove special characters and extra spaces
    const cleaned = query.replace(/[^\w\s\-\*\"]/g, ' ').replace(/\s+/g, ' ').trim();

    return cleaned;
  } catch (error) {
    console.error('Search query formatting error:', error);
    return query;
  }
};

// URL slug formatting
export const formatSlug = (text: string): string => {
  try {
    return text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  } catch (error) {
    console.error('Slug formatting error:', error);
    return text;
  }
};

// Text truncation
export const truncateText = (text: string, maxLength: number, suffix: string = '...'): string => {
  try {
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength - suffix.length) + suffix;
  } catch (error) {
    console.error('Text truncation error:', error);
    return text;
  }
};

// Capitalize words
export const capitalizeWords = (text: string): string => {
  try {
    return text.replace(/\b\w/g, char => char.toUpperCase());
  } catch (error) {
    console.error('Capitalization error:', error);
    return text;
  }
};

// Format list with conjunction
export const formatList = (items: string[], locale: string = 'en'): string => {
  try {
    if (items.length === 0) return '';
    if (items.length === 1) return items[0];
    if (items.length === 2) {
      return locale === 'ar' ? `${items[0]} و ${items[1]}` : `${items[0]} and ${items[1]}`;
    }

    const conjunction = locale === 'ar' ? 'و' : 'and';
    const separator = locale === 'ar' ? '، ' : ', ';
    const lastItem = items[items.length - 1];
    const otherItems = items.slice(0, -1).join(separator);

    return `${otherItems}${separator}${conjunction} ${lastItem}`;
  } catch (error) {
    console.error('List formatting error:', error);
    return items.join(', ');
  }
};