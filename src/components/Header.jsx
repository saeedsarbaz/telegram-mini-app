import React from 'react';
import { motion } from 'framer-motion';
import { Bell, Menu } from 'lucide-react';
import { useAuth } from '../utils/AuthContext';
import pinarLogo from '../assets/pinar-logo.jpg';

const Header = () => {
  const { user } = useAuth();

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="sticky top-0 z-50 bg-gradient-to-r from-slate-900/95 to-blue-900/95 backdrop-blur-lg border-b border-white/10"
    >
      <div className="flex items-center justify-between px-4 py-3">
        {/* Logo */}
        <motion.div
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="flex items-center"
        >
          <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/20 backdrop-blur-sm flex items-center justify-center p-1">
            <img 
              src={pinarLogo} 
              alt="PINAR Online Shop" 
              className="w-full h-full object-contain rounded-lg"
              onError={(e) => {
                e.target.style.display = 'none';
                e.target.nextSibling.style.display = 'flex';
              }}
            />
            <div className="w-full h-full bg-gradient-to-br from-blue-600 to-blue-800 rounded-lg hidden items-center justify-center">
              <span className="text-white text-sm font-bold">P</span>
            </div>
          </div>
        </motion.div>

        {/* Right side */}
        <div className="flex items-center gap-3">
          {/* Notifications */}
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="relative p-2 text-gray-300 hover:text-white transition-colors"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full"></span>
          </motion.button>

          {/* Menu */}
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="p-2 text-gray-300 hover:text-white transition-colors"
          >
            <Menu className="w-5 h-5" />
          </motion.button>
        </div>
      </div>

      {/* User welcome */}
      {user && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.3 }}
          className="px-4 pb-3"
        >
          <p className="text-sm text-gray-300">
            خوش آمدید، <span className="text-blue-400 font-medium">{user.name}</span>
          </p>
        </motion.div>
      )}
    </motion.header>
  );
};

export default Header;





