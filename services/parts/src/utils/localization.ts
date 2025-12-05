import { Language } from '@garhub/shared/types';

// =================================
// Language Detection and Utilities
// =================================

/**
 * Detect language from text or request
 */
export function detectLanguage(text?: string, preference?: Language): Language {
  if (preference && ['en', 'ar'].includes(preference)) {
    return preference;
  }

  if (!text) {
    return 'en'; // Default to English
  }

  // Simple Arabic character detection
  const arabicRegex = /[\u0600-\u06FF]/;
  const arabicCharCount = (text.match(arabicRegex) || []).length;
  const totalCharCount = text.replace(/\s/g, '').length;

  // If more than 30% of characters are Arabic, consider it Arabic
  if (totalCharCount > 0 && (arabicCharCount / totalCharCount) > 0.3) {
    return 'ar';
  }

  return 'en';
}

/**
 * Get localized field value based on language preference
 */
export function getLocalizedField(
  obj: { [key: string]: any },
  fieldName: string,
  language: Language = 'en',
  fallbackToAny = true
): string | undefined {
  // Try the specific language field first
  const specificField = language === 'ar' ? `${fieldName}Ar` : fieldName;
  const specificValue = obj[specificField];

  if (specificValue && specificValue.trim() !== '') {
    return specificValue.trim();
  }

  // Fallback to the other language
  const fallbackField = language === 'ar' ? fieldName : `${fieldName}Ar`;
  const fallbackValue = obj[fallbackField];

  if (fallbackToAny && fallbackValue && fallbackValue.trim() !== '') {
    return fallbackValue.trim();
  }

  // Return undefined if no value found
  return undefined;
}

/**
 * Get localized name with fallback logic
 */
export function getLocalizedName(
  obj: { name?: string; nameAr?: string },
  language: Language = 'en'
): string {
  const name = getLocalizedField(obj, 'name', language, true);
  return name || '';
}

/**
 * Get localized description with fallback logic
 */
export function getLocalizedDescription(
  obj: { description?: string; descriptionAr?: string },
  language: Language = 'en'
): string {
  const description = getLocalizedField(obj, 'description', language, true);
  return description || '';
}

/**
 * Get localized fitment notes with fallback logic
 */
export function getLocalizedFitmentNotes(
  obj: { fitmentNotes?: string; fitmentNotesAr?: string },
  language: Language = 'en'
): string {
  const notes = getLocalizedField(obj, 'fitmentNotes', language, true);
  return notes || '';
}

/**
 * Get localized alt text for images
 */
export function getLocalizedAltText(
  obj: { altText?: string; altTextAr?: string },
  language: Language = 'en'
): string {
  const altText = getLocalizedField(obj, 'altText', language, true);
  return altText || '';
}

// =================================
// Number and Currency Localization
// =================================

/**
 * Format price according to locale
 */
export function formatPrice(
  price: number,
  currency: string = 'USD',
  language: Language = 'en'
): string {
  try {
    const locale = language === 'ar' ? 'ar-SA' : 'en-US';

    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  } catch (error) {
    // Fallback formatting
    const currencySymbol = getCurrencySymbol(currency);
    return `${currencySymbol}${price.toFixed(2)}`;
  }
}

/**
 * Format number according to locale
 */
export function formatNumber(
  number: number,
  language: Language = 'en',
  options?: Intl.NumberFormatOptions
): string {
  try {
    const locale = language === 'ar' ? 'ar-SA' : 'en-US';
    return new Intl.NumberFormat(locale, options).format(number);
  } catch (error) {
    // Fallback formatting
    return number.toString();
  }
}

/**
 * Format percentage according to locale
 */
export function formatPercentage(
  value: number,
  language: Language = 'en',
  decimals = 1
): string {
  return formatNumber(value, language, {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Get currency symbol
 */
export function getCurrencySymbol(currency: string): string {
  const symbols: Record<string, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    AED: 'د.إ',
    SAR: 'ر.س',
    KWD: 'د.ك',
    QAR: 'ر.ق',
    BHD: 'د.ب',
    OMR: 'ر.ع',
    JOD: 'د.أ',
  };

  return symbols[currency] || currency;
}

/**
 * Format weight according to locale and unit system
 */
export function formatWeight(
  weight: number,
  unit: 'kg' | 'lbs' = 'kg',
  language: Language = 'en'
): string {
  const formattedNumber = formatNumber(weight, language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  const unitNames = {
    kg: { en: 'kg', ar: 'كجم' },
    lbs: { en: 'lbs', ar: 'رطل' },
  };

  return `${formattedNumber} ${unitNames[unit][language]}`;
}

/**
 * Format dimensions according to locale
 */
export function formatDimensions(
  dimensions: { length?: number; width?: number; height?: number; unit?: string },
  language: Language = 'en'
): string {
  const { length = 0, width = 0, height = 0, unit = 'mm' } = dimensions;

  if (length === 0 && width === 0 && height === 0) {
    return '';
  }

  const formattedL = formatNumber(length, language);
  const formattedW = formatNumber(width, language);
  const formattedH = formatNumber(height, language);

  const unitNames = {
    mm: { en: 'mm', ar: 'مم' },
    cm: { en: 'cm', ar: 'سم' },
    in: { en: 'in', ar: 'بوصة' },
  };

  const unitLabel = unitNames[unit]?.[language] || unit;

  if (length > 0 && width > 0 && height > 0) {
    return `${formattedL} × ${formattedW} × ${formattedH} ${unitLabel}`;
  } else if (length > 0 && width > 0) {
    return `${formattedL} × ${formattedW} ${unitLabel}`;
  } else if (length > 0) {
    return `${formattedL} ${unitLabel}`;
  }

  return '';
}

// =================================
// Date and Time Localization
// =================================

/**
 * Format date according to locale
 */
export function formatDate(
  date: Date | string,
  language: Language = 'en',
  options?: Intl.DateTimeFormatOptions
): string {
  try {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    const locale = language === 'ar' ? 'ar-SA' : 'en-US';

    const defaultOptions: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    };

    return new Intl.DateTimeFormat(locale, { ...defaultOptions, ...options }).format(dateObj);
  } catch (error) {
    // Fallback formatting
    return date.toString();
  }
}

/**
 * Format date with time according to locale
 */
export function formatDateTime(
  date: Date | string,
  language: Language = 'en'
): string {
  return formatDate(date, language, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Format relative time (e.g., "2 days ago")
 */
export function formatRelativeTime(
  date: Date | string,
  language: Language = 'en'
): string {
  try {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    const now = new Date();
    const diffMs = now.getTime() - dateObj.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    const locale = language === 'ar' ? 'ar-SA' : 'en-US';

    if (diffDays === 0) {
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHours === 0) {
        const diffMinutes = Math.floor(diffMs / (1000 * 60));
        if (diffMinutes === 0) {
          return language === 'ar' ? 'الآن' : 'Just now';
        }
        return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-diffMinutes, 'minute');
      }
      return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-diffHours, 'hour');
    } else if (diffDays < 7) {
      return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-diffDays, 'day');
    } else {
      return formatDate(dateObj, language);
    }
  } catch (error) {
    // Fallback to absolute date
    return formatDate(date, language);
  }
}

// =================================
// Text Localization Helpers
// =================================

/**
 * Get localized error message
 */
export function getLocalizedError(
  errorKey: string,
  language: Language = 'en',
  params?: Record<string, string>
): string {
  const messages: Record<string, Record<Language, string>> = {
    'part.not_found': {
      en: 'Part not found',
      ar: 'القطعة غير موجودة',
    },
    'category.not_found': {
      en: 'Category not found',
      ar: 'الفئة غير موجودة',
    },
    'brand.not_found': {
      en: 'Brand not found',
      ar: 'العلامة التجارية غير موجودة',
    },
    'image.not_found': {
      en: 'Image not found',
      ar: 'الصورة غير موجودة',
    },
    'invalid.part_number': {
      en: 'Invalid part number format',
      ar: 'تنسيق رقم القطعة غير صالح',
    },
    'duplicate.part_number': {
      en: 'Part number already exists',
      ar: 'رقم القطعة موجود بالفعل',
    },
    'invalid.price': {
      en: 'Price must be a positive number',
      ar: 'يجب أن يكون السعر رقماً موجباً',
    },
    'invalid.quantity': {
      en: 'Quantity must be a positive integer',
      ar: 'يجب أن تكون الكمية عدداً صحيحاً موجباً',
    },
    'file.too_large': {
      en: 'File size exceeds maximum limit',
      ar: 'حجم الملف يتجاوز الحد الأقصى',
    },
    'invalid.file_type': {
      en: 'Invalid file type',
      ar: 'نوع الملف غير صالح',
    },
    'required.field': {
      en: 'This field is required',
      ar: 'هذا الحقل مطلوب',
    },
    'invalid.email': {
      en: 'Invalid email format',
      ar: 'تنسيق البريد الإلكتروني غير صالح',
    },
    'invalid.phone': {
      en: 'Invalid phone number format',
      ar: 'تنسيق رقم الهاتف غير صالح',
    },
  };

  let message = messages[errorKey]?.[language] || errorKey;

  // Replace parameters in message
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      message = message.replace(`{{${key}}}`, value);
    });
  }

  return message;
}

/**
 * Get localized status text
 */
export function getLocalizedStatus(
  status: string,
  language: Language = 'en'
): string {
  const statusTranslations: Record<string, Record<Language, string>> = {
    active: { en: 'Active', ar: 'نشط' },
    inactive: { en: 'Inactive', ar: 'غير نشط' },
    discontinued: { en: 'Discontinued', ar: 'متوقف' },
    superseded: { en: 'Superseded', ar: 'تم استبداله' },
    restricted: { en: 'Restricted', ar: 'مقيد' },
    new: { en: 'New', ar: 'جديد' },
    used: { en: 'Used', ar: 'مستعمل' },
    refurbished: { en: 'Refurbished', ar: 'مجدد' },
    remanufactured: { en: 'Remanufactured', ar: 'معاد تصنيعه' },
    oem_takeoff: { en: 'OEM Take-off', ar: 'مزيل من المصنع' },
    core: { en: 'Core', ar: 'النواة' },
  };

  return statusTranslations[status]?.[language] || status;
}

/**
 * Get localized condition text
 */
export function getLocalizedCondition(
  condition: string,
  language: Language = 'en'
): string {
  return getLocalizedStatus(condition, language);
}

/**
 * Get localized brand type text
 */
export function getLocalizedBrandType(
  brandType: string,
  language: Language = 'en'
): string {
  const brandTypeTranslations: Record<string, Record<Language, string>> = {
    oem: { en: 'OEM', ar: 'المصنع الأصلي' },
    oem_specified: { en: 'OEM Specified', ar: 'محدد من المصنع' },
    aftermarket: { en: 'Aftermarket', ar: 'ما بعد البيع' },
    remanufactured: { en: 'Remanufactured', ar: 'معاد التصنيع' },
    used: { en: 'Used', ar: 'مستعمل' },
    performance: { en: 'Performance', ar: 'أداء عالي' },
  };

  return brandTypeTranslations[brandType]?.[language] || brandType;
}

/**
 * Get localized quality rating text
 */
export function getLocalizedQualityRating(
  rating: string,
  language: Language = 'en'
): string {
  const ratingTranslations: Record<string, Record<Language, string>> = {
    economy: { en: 'Economy', ar: 'اقتصادي' },
    standard: { en: 'Standard', ar: 'قياسي' },
    premium: { en: 'Premium', ar: 'مميز' },
    oem_equivalent: { en: 'OEM Equivalent', ar: 'معادل للمصنع' },
    oem: { en: 'OEM', ar: 'المصنع الأصلي' },
  };

  return ratingTranslations[rating]?.[language] || rating;
}

/**
 * Check if text contains RTL (right-to-left) characters
 */
export function isRTL(text: string): boolean {
  const rtlRegex = /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;
  return rtlRegex.test(text);
}

/**
 * Get text direction based on language
 */
export function getTextDirection(language: Language): 'ltr' | 'rtl' {
  return language === 'ar' ? 'rtl' : 'ltr';
}

/**
 * Get appropriate CSS class for language-specific styling
 */
export function getLanguageClass(language: Language): string {
  return language === 'ar' ? 'rtl-text' : 'ltr-text';
}

// =================================
// Validation for Localization
// =================================

/**
 * Validate that both English and Arabic text are provided when required
 */
export function validateBilingualContent(
  englishText: string,
  arabicText: string,
  requireArabic = false
): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  // English text validation
  if (!englishText || englishText.trim().length === 0) {
    errors.push('English text is required');
  } else if (englishText.trim().length < 2) {
    errors.push('English text must be at least 2 characters long');
  }

  // Arabic text validation (if required)
  if (requireArabic) {
    if (!arabicText || arabicText.trim().length === 0) {
      errors.push('Arabic text is required');
    } else if (!isRTL(arabicText)) {
      errors.push('Arabic text must contain Arabic characters');
    } else if (arabicText.trim().length < 2) {
      errors.push('Arabic text must be at least 2 characters long');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Normalize text for search and comparison
 */
export function normalizeSearchText(text: string, language: Language = 'en'): string {
  if (!text) return '';

  let normalized = text.toLowerCase().trim();

  // Remove diacritics for Arabic text
  if (language === 'ar') {
    normalized = normalized
      .replace(/[\u064B-\u065F]/g, '') // Remove Arabic diacritics
      .replace(/[\u0640]/g, ''); // Remove tatweel
  }

  // Remove special characters and extra spaces
  normalized = normalized
    .replace(/[^\w\s\u0600-\u06FF]/g, '') // Keep alphanumerics, spaces, and Arabic
    .replace(/\s+/g, ' ') // Normalize spaces
    .trim();

  return normalized;
}