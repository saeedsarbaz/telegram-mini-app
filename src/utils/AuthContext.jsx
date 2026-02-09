import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // API base URL - always point to backend
  const API_BASE_URL = window.location.protocol === 'https:'
    ? 'https://n10n.pinar.company'
    : 'http://localhost:3002';

  // Check for existing session on app load
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const savedUser = localStorage.getItem('pinar_user');
        const savedToken = localStorage.getItem('pinar_token');

        if (savedUser && savedToken) {
          // Verify token with backend
          const isValid = await verifyToken(savedToken);
          if (isValid) {
            setUser(JSON.parse(savedUser));
            setIsAuthenticated(true);
          } else {
            // Clear invalid session
            localStorage.removeItem('pinar_user');
            localStorage.removeItem('pinar_token');
          }
        }
      } catch (error) {
        console.error('Auth check failed:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  // Real API functions - send verification code via SMS
  const sendVerificationCode = async (phoneNumber) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/send-code`, {
        phoneNumber: phoneNumber
      });

      if (response.data.success) {
        // In development mode, show the code for testing
        if (process.env.NODE_ENV === 'development' && response.data.code) {
          toast.success(`کد تایید: ${response.data.code}`, { duration: 10000 });
        }

        toast.success('کد تایید ارسال شد');
        return { success: true, message: response.data.message };
      } else {
        throw new Error(response.data.message || 'خطا در ارسال کد تایید');
      }
    } catch (error) {
      console.error('Send verification code error:', error);
      const message = error.response?.data?.message || 'خطا در ارسال کد تایید';
      toast.error(message);
      throw new Error(message);
    }
  };

  const verifyCode = async (phoneNumber, code) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/verify-code`, {
        phoneNumber: phoneNumber,
        code: code
      });

      if (response.data.success) {
        // Save user data and token
        const userData = response.data.user;
        const token = response.data.token;

        localStorage.setItem('pinar_user', JSON.stringify(userData));
        localStorage.setItem('pinar_token', token);

        setUser(userData);
        setIsAuthenticated(true);

        toast.success('ورود موفقیت‌آمیز بود');
        return { success: true, user: userData };
      } else {
        throw new Error(response.data.message || 'کد ورودی شما اشتباه هست');
      }
    } catch (error) {
      console.error('Verify code error:', error);
      const message = error.response?.data?.message || 'کد ورودی شما اشتباه هست';
      toast.error(message);
      throw new Error(message);
    }
  };

  const verifyToken = async (token) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/verify-token`, {}, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      return response.data.valid || false;
    } catch (error) {
      console.error('Token verification error:', error);
      return false;
    }
  };

  const updateProfile = async (userData) => {
    try {
      const token = localStorage.getItem('pinar_token');
      const response = await axios.put(`${API_BASE_URL}/api/auth/profile`, userData, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.data.success) {
        const updatedUser = { ...user, ...userData };
        setUser(updatedUser);
        localStorage.setItem('pinar_user', JSON.stringify(updatedUser));

        toast.success('پروفایل بروزرسانی شد');
        return { success: true, user: updatedUser };
      } else {
        throw new Error(response.data.message || 'خطا در بروزرسانی پروفایل');
      }
    } catch (error) {
      console.error('Update profile error:', error);
      const message = error.response?.data?.message || 'خطا در بروزرسانی پروفایل';
      toast.error(message);
      throw new Error(message);
    }
  };

  const logout = () => {
    setUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('pinar_user');
    localStorage.removeItem('pinar_token');
    toast.success('خروج موفقیت‌آمیز بود');
  };

  const value = {
    user,
    isAuthenticated,
    isLoading,
    sendVerificationCode,
    verifyCode,
    updateProfile,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};





