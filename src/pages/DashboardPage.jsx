import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { 
  Package, 
  Truck, 
  CheckCircle, 
  Clock, 
  TrendingUp, 
  DollarSign,
  ArrowRight,
  RefreshCw,
  MessageCircle
} from 'lucide-react';
import { useAuth } from '../utils/AuthContext';

const DashboardPage = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalOrders: 12,
    activeOrders: 3,
    deliveredOrders: 8,
    totalSpent: 4500000
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Simulate loading data
    const loadData = async () => {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setRecentOrders([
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
      ]);
      
      setIsLoading(false);
    };

    loadData();
  }, []);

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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6">


      {/* Stats Cards */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="grid grid-cols-2 gap-4"
      >
        <div className="glass-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-300 text-sm">کل سفارشات</p>
              <p className="text-2xl font-bold text-white">{stats.totalOrders}</p>
            </div>
            <Package className="w-8 h-8 text-blue-400" />
          </div>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-300 text-sm">سفارشات فعال</p>
              <p className="text-2xl font-bold text-white">{stats.activeOrders}</p>
            </div>
            <Truck className="w-8 h-8 text-green-400" />
          </div>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-300 text-sm">تحویل شده</p>
              <p className="text-2xl font-bold text-white">{stats.deliveredOrders}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-400" />
          </div>
        </div>

        <div className="glass-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-300 text-sm">کل خرید</p>
              <p className="text-lg font-bold text-white">
                {formatPrice(stats.totalSpent)}
              </p>
            </div>
            <DollarSign className="w-8 h-8 text-yellow-400" />
          </div>
        </div>
      </motion.div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="space-y-4"
      >
        <h2 className="text-lg font-semibold text-white">عملیات سریع</h2>
        
        <div className="grid grid-cols-2 gap-4">
          <Link to="/orders">
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="glass-card p-4 text-center"
            >
              <Package className="w-8 h-8 text-blue-400 mx-auto mb-2" />
              <p className="text-white font-medium">مشاهده سفارشات</p>
            </motion.div>
          </Link>

          <Link to="/chat">
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="glass-card p-4 text-center"
            >
              <MessageCircle className="w-8 h-8 text-purple-400 mx-auto mb-2" />
              <p className="text-white font-medium">چت با پشتیبانی</p>
            </motion.div>
          </Link>
        </div>
      </motion.div>

      {/* Recent Orders */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">آخرین سفارشات</h2>
          <Link to="/orders" className="text-blue-400 text-sm flex items-center gap-1">
            مشاهده همه
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="space-y-3">
          {recentOrders.map((order, index) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.4 + index * 0.1 }}
            >
              <Link to={`/orders/${order.id}`}>
                <div className="glass-card p-4">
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
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Refresh Button */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.5 }}
        className="text-center"
      >
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="btn-secondary flex items-center gap-2 mx-auto"
        >
          <RefreshCw className="w-4 h-4" />
          بروزرسانی اطلاعات
        </motion.button>
      </motion.div>
    </div>
  );
};

export default DashboardPage;
