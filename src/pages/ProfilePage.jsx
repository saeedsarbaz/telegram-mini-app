import React from 'react';
import { motion } from 'framer-motion';
import { User, Settings, LogOut } from 'lucide-react';

const ProfilePage = () => {
  return (
    <div className="p-4 space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h1 className="text-2xl font-bold text-white">پروفایل</h1>
      </motion.div>
      
      <div className="glass-card p-4">
        <p className="text-white">پروفایل در حال توسعه...</p>
      </div>
    </div>
  );
};

export default ProfilePage;





