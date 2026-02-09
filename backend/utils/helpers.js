const crypto = require('crypto');

/**
 * Generate a 6-digit verification code
 */
function generateVerificationCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Generate a random string for various purposes
 */
function generateRandomString(length = 32) {
  return crypto.randomBytes(length).toString('hex');
}

/**
 * Validate Iranian phone number
 */
function validateIranianPhone(phoneNumber) {
  // Iranian mobile numbers: 09xxxxxxxxx (11 digits)
  const regex = /^09\d{9}$/;
  return regex.test(phoneNumber);
}

/**
 * Format phone number for display
 */
function formatPhoneNumber(phoneNumber) {
  if (!phoneNumber || phoneNumber.length !== 11) return phoneNumber;
  
  // Format: 0912 345 6789
  return `${phoneNumber.slice(0, 4)} ${phoneNumber.slice(4, 7)} ${phoneNumber.slice(7)}`;
}

/**
 * Sanitize phone number (remove spaces, dashes, etc.)
 */
function sanitizePhoneNumber(phoneNumber) {
  if (!phoneNumber) return '';
  return phoneNumber.replace(/\D/g, '');
}

/**
 * Format currency amount
 */
function formatCurrency(amount, currency = 'تومان') {
  if (!amount) return '0 ' + currency;
  
  // Add thousand separators
  const formatted = new Intl.NumberFormat('fa-IR').format(amount);
  return `${formatted} ${currency}`;
}

/**
 * Convert English digits to Persian
 */
function toPersianDigits(str) {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const englishDigits = '0123456789';
  
  return str.replace(/[0-9]/g, (digit) => {
    return persianDigits[englishDigits.indexOf(digit)];
  });
}

/**
 * Convert Persian digits to English
 */
function toEnglishDigits(str) {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const englishDigits = '0123456789';
  
  return str.replace(/[۰-۹]/g, (digit) => {
    return englishDigits[persianDigits.indexOf(digit)];
  });
}

/**
 * Get status color for orders
 */
function getOrderStatusColor(status) {
  const statusColors = {
    'pending': '#f59e0b',
    'processing': '#3b82f6',
    'shipped': '#06b6d4',
    'delivered': '#10b981',
    'cancelled': '#ef4444',
    'returned': '#8b5cf6'
  };
  
  return statusColors[status] || '#6b7280';
}

/**
 * Get Persian status text
 */
function getOrderStatusPersian(status) {
  const statusMap = {
    'pending': 'در انتظار',
    'processing': 'در حال پردازش',
    'shipped': 'ارسال شده',
    'delivered': 'تحویل شده',
    'cancelled': 'لغو شده',
    'returned': 'مرجوع شده'
  };
  
  return statusMap[status] || 'نامشخص';
}

/**
 * Validate and format date
 */
function formatDate(dateString, locale = 'fa-IR') {
  if (!dateString) return '';
  
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString(locale);
  } catch (error) {
    return dateString;
  }
}

/**
 * Calculate delivery estimate
 */
function calculateDeliveryEstimate(orderDate, processingDays = 2, shippingDays = 3) {
  if (!orderDate) return null;
  
  const order = new Date(orderDate);
  const estimatedDelivery = new Date(order);
  estimatedDelivery.setDate(order.getDate() + processingDays + shippingDays);
  
  return estimatedDelivery.toISOString();
}

/**
 * Generate order tracking URL
 */
function generateTrackingUrl(trackingNumber, carrier = 'post') {
  if (!trackingNumber) return null;
  
  const trackingUrls = {
    'post': `https://tracking.post.ir/search.aspx?id=${trackingNumber}`,
    'tipax': `https://tipax.ir/tracking/?code=${trackingNumber}`,
    'chapar': `https://chapar.post.ir/tracking?code=${trackingNumber}`
  };
  
  return trackingUrls[carrier] || trackingUrls['post'];
}

/**
 * Mask sensitive data
 */
function maskPhoneNumber(phoneNumber) {
  if (!phoneNumber || phoneNumber.length < 8) return phoneNumber;
  
  const start = phoneNumber.slice(0, 4);
  const end = phoneNumber.slice(-3);
  const middle = '*'.repeat(phoneNumber.length - 7);
  
  return `${start}${middle}${end}`;
}

/**
 * Rate limiting helper
 */
function createRateLimitKey(ip, endpoint, userId = null) {
  const base = `${ip}:${endpoint}`;
  return userId ? `${base}:${userId}` : base;
}

/**
 * Sleep utility for delays
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry utility with exponential backoff
 */
async function retryWithBackoff(fn, maxRetries = 3, baseDelay = 1000) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === maxRetries - 1) throw error;
      
      const delay = baseDelay * Math.pow(2, attempt);
      console.log(`Retry attempt ${attempt + 1} failed, waiting ${delay}ms...`);
      await sleep(delay);
    }
  }
}

module.exports = {
  generateVerificationCode,
  generateRandomString,
  validateIranianPhone,
  formatPhoneNumber,
  sanitizePhoneNumber,
  formatCurrency,
  toPersianDigits,
  toEnglishDigits,
  getOrderStatusColor,
  getOrderStatusPersian,
  formatDate,
  calculateDeliveryEstimate,
  generateTrackingUrl,
  maskPhoneNumber,
  createRateLimitKey,
  sleep,
  retryWithBackoff
};

