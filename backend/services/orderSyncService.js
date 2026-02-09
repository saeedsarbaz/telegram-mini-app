const {
  upsertOrder,
  upsertBiginContact,
  upsertBiginDeal,
  logSyncStart,
  logSyncComplete,
} = require('../models/database');
const {
  getContacts,
  getContactDetails,
} = require('../utils/bigin');
const {
  sanitizePhoneNumber,
  getOrderStatusPersian,
} = require('../utils/helpers');

const STAGE_STATUS_MAP = {
  qualification: 'pending',
  'needs analysis': 'processing',
  'value proposition': 'processing',
  'negotiation/review': 'processing',
  'negotiation / review': 'processing',
  'demo scheduled': 'processing',
  'po/quote shared': 'processing',
  invoiced: 'processing',
  shipped: 'shipped',
  delivered: 'delivered',
  'closed won': 'delivered',
  'closed lost': 'cancelled',
  cancelled: 'cancelled',
  lost: 'cancelled',
  returned: 'returned',
};

const DEFAULT_CURRENCY = 'تومان';

function normalizePhoneNumber(rawPhone) {
  if (!rawPhone) return null;

  let digits = sanitizePhoneNumber(String(rawPhone));
  if (!digits) return null;

  if (digits.startsWith('0098')) {
    digits = digits.slice(2); // remove leading 00
  }

  if (digits.startsWith('98')) {
    digits = `0${digits.slice(2)}`;
  }

  if (digits.startsWith('+98')) {
    digits = `0${digits.slice(3)}`;
  }

  if (digits.length === 10 && digits.startsWith('9')) {
    digits = `0${digits}`;
  }

  if (!digits.startsWith('0')) {
    digits = `0${digits}`;
  }

  if (digits.length !== 11) {
    return null;
  }

  return digits;
}

function buildPhoneVariants(phone) {
  const variants = new Set();
  variants.add(phone);
  variants.add(phone.replace(/^0/, '98'));
  variants.add(`0098${phone.slice(1)}`);
  variants.add(`+98${phone.slice(1)}`);
  return Array.from(variants);
}

function extractFieldValue(source, keys) {
  if (!source) return null;

  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key]) {
      return source[key];
    }

    const camelKey = key
      .replace(/_([a-z])/g, (_, char) => char.toUpperCase())
      .replace(/\s+/g, '')
      .replace(/^./, (char) => char.toLowerCase());

    if (Object.prototype.hasOwnProperty.call(source, camelKey) && source[camelKey]) {
      return source[camelKey];
    }

    const pascalKey = camelKey.replace(/^./, (char) => char.toUpperCase());
    if (Object.prototype.hasOwnProperty.call(source, pascalKey) && source[pascalKey]) {
      return source[pascalKey];
    }
  }

  return null;
}

function toIsoDate(value) {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
}

function stringifyItems(items) {
  if (!items) return null;

  if (Array.isArray(items)) {
    return items
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          return (
            item.Product_Name ||
            item.productName ||
            item.name ||
            JSON.stringify(item)
          );
        }
        return String(item);
      })
      .join(', ');
  }

  if (typeof items === 'object') {
    const productName =
      items.Product_Name ||
      items.productName ||
      items.name;

    if (productName) {
      return String(productName);
    }

    return JSON.stringify(items);
  }

  return String(items);
}

function mapDealToOrder(deal, phoneNumber) {
  const orderId =
    extractFieldValue(deal, [
      'Order_Id',
      'Order_ID',
      'Order_No',
      'Order_Number',
      'OrderNumber',
      'field21',
      'Deal_Name',
      'Name',
      'id',
    ]) || deal.id;

  if (!orderId) {
    return null;
  }

  const stage = (deal.Stage || deal.stage || '').toString().toLowerCase();
  const status = STAGE_STATUS_MAP[stage] || 'processing';

  const amountValue = extractFieldValue(deal, ['Amount', 'Total', 'Grand_Total']) || 0;
  const amount = Number(amountValue) || 0;

  const currency =
    extractFieldValue(deal, ['Currency', 'Currency_Name', 'currency']) ||
    DEFAULT_CURRENCY;

  const orderDate =
    toIsoDate(
      extractFieldValue(deal, [
        'Order_Date',
        'Closing_Date',
        'Created_Time',
        'created_time',
        'CreatedAt',
      ]) || deal.Created_Time || deal.created_time,
    ) || new Date().toISOString();

  const deliveryDate = toIsoDate(
    extractFieldValue(deal, ['Delivery_Date', 'Closed_Time', 'Closing_Date']) ||
      deal.Closing_Date ||
      deal.Closed_Time,
  );

  const trackingNumber = extractFieldValue(deal, [
    'Tracking_Number',
    'tracking_number',
    'TrackingNo',
    'field25',
  ]);

  const itemsRaw = extractFieldValue(deal, [
    'Items',
    'Line_Items',
    'Product_Details',
    'Products',
    'Description',
    'field24',
  ]);

  const items = stringifyItems(itemsRaw) || 'اطلاعات سفارش در دسترس نیست';

  return {
    order_id: String(orderId),
    phone_number: phoneNumber,
    status,
    status_persian: getOrderStatusPersian(status),
    items,
    amount,
    currency,
    order_date: orderDate,
    delivery_date: deliveryDate,
    tracking_number: trackingNumber ? String(trackingNumber) : null,
    bigin_id: deal.id,
    bigin_data: deal,
  };
}

async function syncOrdersForPhone(rawPhoneNumber, options = {}) {
  const normalizedPhone = normalizePhoneNumber(rawPhoneNumber);
  const stats = { processed: 0, created: 0, updated: 0 };

  if (!normalizedPhone) {
    return {
      success: false,
      message: 'Invalid phone number for sync',
      normalizedPhone: null,
      syncedOrders: 0,
      reason: 'invalid-phone',
    };
  }

  let logId = null;

  try {
    logId = await logSyncStart('user_specific');
  } catch (error) {
    console.warn('Unable to log sync start:', error.message);
  }

  try {
    const phoneVariants = buildPhoneVariants(normalizedPhone);
    let contactRecord = null;

    for (const variant of phoneVariants) {
      try {
        const contactResult = await getContacts({ phone: variant });
        if (contactResult?.data && contactResult.data.length > 0) {
          contactRecord = contactResult.data[0];
          break;
        }
      } catch (contactError) {
        console.error('Bigin contact lookup failed:', contactError.message);
      }
    }

    if (!contactRecord) {
      if (logId) {
        await logSyncComplete(logId, 'partial', stats, 'Contact not found');
      }
      return {
        success: false,
        message: 'Contact not found in Bigin',
        normalizedPhone,
        syncedOrders: 0,
        reason: 'contact-not-found',
      };
    }

    try {
      await upsertBiginContact(contactRecord);
    } catch (contactSaveError) {
      console.warn('Failed to cache Bigin contact locally:', contactSaveError.message);
    }

    const contactDetails = await getContactDetails(contactRecord.id);
    const deals = contactDetails?.deals || [];
    stats.processed = deals.length;

    let syncedOrders = 0;

    for (const deal of deals) {
      try {
        await upsertBiginDeal(deal);
      } catch (dealSaveError) {
        console.warn('Failed to cache Bigin deal locally:', dealSaveError.message);
      }

      const orderPayload = mapDealToOrder(deal, normalizedPhone);
      if (!orderPayload) {
        continue;
      }

      try {
        const result = await upsertOrder(orderPayload);
        if (result && typeof result.changes === 'number' && result.changes > 0) {
          syncedOrders += 1;
          stats.updated += 1;
        }
      } catch (orderError) {
        console.error('Failed to upsert order from Bigin:', orderError.message);
      }
    }

    if (logId) {
      await logSyncComplete(logId, 'success', {
        processed: stats.processed,
        updated: stats.updated,
        created: syncedOrders,
      });
    }

    return {
      success: true,
      message: syncedOrders > 0 ? 'Orders synced from Bigin' : 'No deals available for contact',
      normalizedPhone,
      contactId: contactRecord.id,
      syncedOrders,
      stats: {
        processed: stats.processed,
        synced: syncedOrders,
      },
      reason: options.trigger || 'auto',
    };
  } catch (error) {
    if (logId) {
      try {
        await logSyncComplete(logId, 'error', stats, error.message);
      } catch (logError) {
        console.warn('Unable to log sync failure:', logError.message);
      }
    }

    throw error;
  }
}

module.exports = {
  syncOrdersForPhone,
  normalizePhoneNumber,
};
