const express = require('express');
const jwt = require('jsonwebtoken');
const {
  getOrdersByPhone,
  getOrderById,
} = require('../models/database');
const { asyncHandler } = require('../middleware/errorHandler');
const {
  formatCurrency,
  getOrderStatusPersian,
  formatDate,
  generateTrackingUrl,
} = require('../utils/helpers');
const { syncOrdersForPhone } = require('../services/orderSyncService');

const router = express.Router();

// JWT Authentication Middleware
async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      error: 'Access token required',
      message: 'Please provide a valid authentication token',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({
      error: 'Invalid token',
      message: 'Token is expired or invalid',
    });
  }
}

const AUTO_SYNC_ON_MISS = process.env.AUTO_SYNC_ORDERS_ON_MISS !== 'false';

function shouldForceSync(refreshParam) {
  if (!refreshParam) return false;
  const value = String(refreshParam).toLowerCase();
  return value === 'true' || value === '1' || value === 'yes';
}

async function fetchOrdersWithOptionalSync(phoneNumber, options = {}) {
  const { forceSync = false, reason = 'auto', orderId = null } = options;
  let orders = await getOrdersByPhone(phoneNumber);
  let syncMeta = null;

  const shouldSync = forceSync || (AUTO_SYNC_ON_MISS && orders.length === 0);

  if (shouldSync) {
    try {
      syncMeta = await syncOrdersForPhone(phoneNumber, {
        trigger: reason,
        orderId,
      });

      if (syncMeta && syncMeta.success) {
        orders = await getOrdersByPhone(phoneNumber);
      }
    } catch (syncError) {
      console.error('Order sync error:', syncError);
      syncMeta = {
        success: false,
        error: syncError.message || 'Sync failed',
      };
    }
  }

  return { orders, syncMeta };
}

// Get all orders for authenticated user
router.get('/', authenticateToken, asyncHandler(async (req, res) => {
  const { phoneNumber } = req.user;
  const { status, limit = 50, offset = 0, refresh } = req.query;

  try {
    const forceSync = shouldForceSync(refresh);
    const { orders: cachedOrders, syncMeta } = await fetchOrdersWithOptionalSync(phoneNumber, {
      forceSync,
      reason: forceSync ? 'manual-refresh' : 'auto-miss',
    });

    let orders = cachedOrders;

    if (status && status !== 'all') {
      orders = orders.filter(order => order.status === status);
    }

    const parsedLimit = parseInt(limit, 10);
    const parsedOffset = parseInt(offset, 10);

    const total = orders.length;
    const paginatedOrders = orders.slice(parsedOffset, parsedOffset + parsedLimit);

    const formattedOrders = paginatedOrders.map(order => ({
      id: order.order_id,
      orderNumber: order.order_id,
      status: order.status,
      statusText: order.status_persian || getOrderStatusPersian(order.status),
      items: order.items || 'اطلاعات محصولات در دسترس نیست',
      amount: order.amount || 0,
      formattedAmount: formatCurrency(order.amount, order.currency),
      currency: order.currency || 'تومان',
      orderDate: order.order_date,
      formattedOrderDate: formatDate(order.order_date),
      deliveryDate: order.delivery_date,
      formattedDeliveryDate: order.delivery_date ? formatDate(order.delivery_date) : null,
      trackingNumber: order.tracking_number,
      trackingUrl: order.tracking_number ? generateTrackingUrl(order.tracking_number) : null,
      updatedAt: order.updated_at,
    }));

    const stats = {
      total,
      pending: orders.filter(o => o.status === 'pending').length,
      processing: orders.filter(o => o.status === 'processing').length,
      shipped: orders.filter(o => o.status === 'shipped').length,
      delivered: orders.filter(o => o.status === 'delivered').length,
      cancelled: orders.filter(o => o.status === 'cancelled').length,
    };

    res.json({
      success: true,
      data: {
        orders: formattedOrders,
        pagination: {
          total,
          limit: parsedLimit,
          offset: parsedOffset,
          hasMore: (parsedOffset + parsedLimit) < total,
        },
        stats,
      },
      sync: syncMeta,
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({
      error: 'Failed to fetch orders',
      message: 'خطا در دریافت اطلاعات سفارشات',
    });
  }
}));

// Get order statistics for dashboard
router.get('/stats/summary', authenticateToken, asyncHandler(async (req, res) => {
  const { phoneNumber } = req.user;

  try {
    const { orders, syncMeta } = await fetchOrdersWithOptionalSync(phoneNumber, {
      forceSync: false,
      reason: 'stats-snapshot',
    });

    const stats = {
      totalOrders: orders.length,
      activeOrders: orders.filter(o => ['pending', 'processing', 'shipped'].includes(o.status)).length,
      deliveredOrders: orders.filter(o => o.status === 'delivered').length,
      totalSpent: orders
        .filter(o => o.status === 'delivered')
        .reduce((sum, order) => sum + (order.amount || 0), 0),
      formattedTotalSpent: formatCurrency(
        orders
          .filter(o => o.status === 'delivered')
          .reduce((sum, order) => sum + (order.amount || 0), 0),
      ),
      recentOrders: orders
        .sort((a, b) => new Date(b.order_date) - new Date(a.order_date))
        .slice(0, 3)
        .map(order => ({
          id: order.order_id,
          status: order.status,
          statusText: order.status_persian || getOrderStatusPersian(order.status),
          items: order.items || 'اطلاعات محصولات در دسترس نیست',
          amount: order.amount || 0,
          formattedAmount: formatCurrency(order.amount, order.currency),
          date: formatDate(order.order_date),
        })),
    };

    res.json({
      success: true,
      data: stats,
      sync: syncMeta,
    });
  } catch (error) {
    console.error('Get order stats error:', error);
    res.status(500).json({
      error: 'Failed to fetch order statistics',
      message: 'خطا در دریافت آمار سفارشات',
    });
  }
}));

// Get specific order by ID
router.get('/:orderId', authenticateToken, asyncHandler(async (req, res) => {
  const { phoneNumber } = req.user;
  const { orderId } = req.params;

  try {
    let order = await getOrderById(orderId, phoneNumber);
    let syncMeta = null;

    if (!order) {
      syncMeta = await syncOrdersForPhone(phoneNumber, {
        trigger: 'order-lookup',
        orderId,
      });

      if (syncMeta && syncMeta.success) {
        order = await getOrderById(orderId, phoneNumber);
      }
    }

    if (!order) {
      return res.status(404).json({
        error: 'Order not found',
        message: 'سفارش مورد نظر یافت نشد',
        sync: syncMeta,
      });
    }

    let biginData = {};
    if (order.bigin_data) {
      try {
        biginData = JSON.parse(order.bigin_data);
      } catch (e) {
        console.warn('Failed to parse bigin_data for order:', orderId);
      }
    }

    const formattedOrder = {
      id: order.order_id,
      orderNumber: order.order_id,
      status: order.status,
      statusText: order.status_persian || getOrderStatusPersian(order.status),
      items: order.items || 'اطلاعات محصولات در دسترس نیست',
      amount: order.amount || 0,
      formattedAmount: formatCurrency(order.amount, order.currency),
      currency: order.currency || 'تومان',
      orderDate: order.order_date,
      formattedOrderDate: formatDate(order.order_date),
      deliveryDate: order.delivery_date,
      formattedDeliveryDate: order.delivery_date ? formatDate(order.delivery_date) : null,
      trackingNumber: order.tracking_number,
      trackingUrl: order.tracking_number ? generateTrackingUrl(order.tracking_number) : null,
      biginData,
      timeline: generateOrderTimeline(order),
      updatedAt: order.updated_at,
    };

    res.json({
      success: true,
      data: formattedOrder,
      sync: syncMeta,
    });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({
      error: 'Failed to fetch order',
      message: 'خطا در دریافت اطلاعات سفارش',
    });
  }
}));

// Helper function to generate order timeline
function generateOrderTimeline(order) {
  const timeline = [
    {
      status: 'pending',
      statusText: 'ثبت سفارش',
      date: order.order_date,
      completed: true,
      icon: 'package',
    },
  ];

  if (['processing', 'shipped', 'delivered'].includes(order.status)) {
    timeline.push({
      status: 'processing',
      statusText: 'در حال پردازش',
      date: order.updated_at,
      completed: true,
      icon: 'clock',
    });
  }

  if (['shipped', 'delivered'].includes(order.status)) {
    timeline.push({
      status: 'shipped',
      statusText: 'ارسال شده',
      date: order.updated_at,
      completed: true,
      icon: 'truck',
      trackingNumber: order.tracking_number,
    });
  }

  if (order.status === 'delivered') {
    timeline.push({
      status: 'delivered',
      statusText: 'تحویل شده',
      date: order.delivery_date || order.updated_at,
      completed: true,
      icon: 'check-circle',
    });
  }

  return timeline;
}

module.exports = router;
