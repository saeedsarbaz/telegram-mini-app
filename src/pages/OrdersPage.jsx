import React from 'react';
import { motion } from 'framer-motion';
import { Package, Search, Filter } from 'lucide-react';

const OrdersPage = () => {
  const orders = [
    {
      id: 'TUR5359',
      status: 'shipping',
      statusText: 'در حال ارسال',
      items: 'یلک اویشو مدیوم، سوشرت زیپ دار',
      amount: 850000,
      date: '2024-01-15'
    },
    {
      id: 'TUR5342',
      status: 'processing',
      statusText: 'در حال پردازش',
      items: 'لاک پییرکاردین، لاک فلورمار',
      amount: 450000,
      date: '2024-01-14'
    },
    {
      id: 'TUR5355',
      status: 'delivered',
      statusText: 'تحویل شده',
      items: 'لباس بچه یو اس پولو، روغن نارگیل',
      amount: 1200000,
      date: '2024-01-13'
    }
  ];

  const getStatusColor = (status) => {
    switch (status) {
      case 'delivered': return 'text-green-400 bg-green-500/20 border-green-500/30';
      case 'shipping': return 'text-blue-400 bg-blue-500/20 border-blue-500/30';
      case 'processing': return 'text-yellow-400 bg-yellow-500/20 border-yellow-500/30';
      default: return 'text-gray-400 bg-gray-500/20 border-gray-500/30';
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('fa-IR').format(price) + ' تومان';
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('fa-IR');
  };

  return (
    <div className="p-4 space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-center justify-between"
      >
        <h1 className="text-2xl font-bold text-white">سفارشات من</h1>
        <div className="flex gap-2">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="p-2 bg-white/10 rounded-xl text-gray-300 hover:text-white transition-colors"
          >
            <Search className="w-5 h-5" />
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="p-2 bg-white/10 rounded-xl text-gray-300 hover:text-white transition-colors"
          >
            <Filter className="w-5 h-5" />
          </motion.button>
        </div>
      </motion.div>

      {/* Orders List */}
      <div className="space-y-4">
        {orders.map((order, index) => (
          <motion.div
            key={order.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            className="glass-card p-4"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <Package className="w-5 h-5 text-blue-400" />
                <span className="font-medium text-white">{order.id}</span>
              </div>
              <span className={`status-badge ${getStatusColor(order.status)}`}>
                {order.statusText}
              </span>
            </div>
            
            <p className="text-gray-300 text-sm mb-2">{order.items}</p>
            
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-400">{formatDate(order.date)}</span>
              <span className="text-white font-medium">{formatPrice(order.amount)}</span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Empty State */}
      {orders.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-12"
        >
          <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">هیچ سفارشی یافت نشد</h3>
          <p className="text-gray-400">هنوز سفارشی ثبت نکرده‌اید</p>
        </motion.div>
      )}
    </div>
  );
};

export default OrdersPage;





