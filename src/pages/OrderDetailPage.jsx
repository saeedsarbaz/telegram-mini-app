import React from 'react';
import { motion } from 'framer-motion';
import { Package, Truck, CheckCircle, Clock } from 'lucide-react';

const OrderDetailPage = () => {
  return (
    <div className="p-4 space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h1 className="text-2xl font-bold text-white">جزئیات سفارش</h1>
        <p className="text-gray-300">TUR5359</p>
      </motion.div>
      
      <div className="glass-card p-4">
        <p className="text-white">جزئیات سفارش در حال توسعه...</p>
      </div>
    </div>
  );
};

export default OrderDetailPage;





