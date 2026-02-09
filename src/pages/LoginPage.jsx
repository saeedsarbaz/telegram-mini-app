import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Phone, MessageCircle, Shield, ArrowLeft, Globe } from 'lucide-react';
import { useAuth } from '../utils/AuthContext';
import toast from 'react-hot-toast';
import pinarLogo from '../assets/pinar-logo.jpg';

const LoginPage = () => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [step, setStep] = useState('phone'); // 'phone' or 'verification'
  const [isLoading, setIsLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [selectedCountry, setSelectedCountry] = useState('IR'); // Default to Iran

  const { sendVerificationCode, verifyCode } = useAuth();

  // Country codes and formats
  const countries = [
    { code: 'IR', name: 'ایران', dialCode: '+98', flag: '🇮🇷', placeholder: '9123456789', maxLength: 10 },
    { code: 'US', name: 'آمریکا', dialCode: '+1', flag: '🇺🇸', placeholder: '1234567890', maxLength: 10 },
    { code: 'GB', name: 'بریتانیا', dialCode: '+44', flag: '🇬🇧', placeholder: '7123456789', maxLength: 10 },
    { code: 'DE', name: 'آلمان', dialCode: '+49', flag: '🇩🇪', placeholder: '15123456789', maxLength: 11 },
    { code: 'FR', name: 'فرانسه', dialCode: '+33', flag: '🇫🇷', placeholder: '612345678', maxLength: 9 },
    { code: 'AE', name: 'امارات', dialCode: '+971', flag: '🇦🇪', placeholder: '501234567', maxLength: 9 },
  ];

  const currentCountry = countries.find(c => c.code === selectedCountry);

  const formatPhoneNumber = (number) => {
    // Remove all non-digit characters
    const cleaned = number.replace(/\D/g, '');

    // Add country code for international format
    if (selectedCountry === 'IR') {
      // For Iran: add +98 prefix
      return `+98${cleaned}`;
    } else {
      // For other countries: add the appropriate country code
      const countryCode = currentCountry.dialCode.replace('+', '');
      return `+${countryCode}${cleaned}`;
    }
  };

  const handlePhoneSubmit = async (e) => {
    e.preventDefault();

    if (!phoneNumber || phoneNumber.replace(/\D/g, '').length < currentCountry.maxLength) {
      toast.error(`لطفاً شماره تلفن معتبر وارد کنید (${currentCountry.maxLength} رقم)`);
      return;
    }

    setIsLoading(true);
    try {
      // Format phone number for backend
      const formattedPhone = formatPhoneNumber(phoneNumber);

      await sendVerificationCode(formattedPhone);
      setStep('verification');
      setCountdown(60);
    } catch (error) {
      console.error('Phone submit error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerificationSubmit = async (e) => {
    e.preventDefault();

    if (!verificationCode || verificationCode.length !== 6) {
      toast.error('لطفاً کد ۶ رقمی را وارد کنید');
      return;
    }

    setIsLoading(true);
    try {
      // Use the same formatted phone number
      const formattedPhone = formatPhoneNumber(phoneNumber);

      await verifyCode(formattedPhone, verificationCode);
    } catch (error) {
      console.error('Verification error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const resendCode = async () => {
    if (countdown > 0) return;
    
    setIsLoading(true);
    try {
      await sendVerificationCode(phoneNumber);
      setCountdown(60);
    } catch (error) {
      // Error is handled by AuthContext
    } finally {
      setIsLoading(false);
    }
  };

  // Countdown timer
  React.useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        {/* Logo and Header */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            className="w-24 h-24 mx-auto mb-4 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center overflow-hidden p-2"
          >
            <img 
              src={pinarLogo} 
              alt="PINAR Online Shop" 
              className="w-full h-full object-contain rounded-xl"
              onError={(e) => {
                e.target.style.display = 'none';
                e.target.nextSibling.style.display = 'flex';
              }}
            />
            <div className="w-full h-full bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl hidden items-center justify-center">
              <span className="text-white text-lg font-bold">P</span>
            </div>
          </motion.div>
          <h1 className="text-2xl font-bold text-white mb-2">PINAR ONLINE SHOP</h1>
          <p className="text-gray-300 text-sm">سیستم پیگیری سفارشات</p>
        </div>

        {/* Login Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="glass-card p-6"
        >
          {step === 'phone' ? (
            <form onSubmit={handlePhoneSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  شماره تلفن
                </label>
                <div className="space-y-3">
                  {/* Country Code Selector */}
                  <div className="flex gap-2">
                    <select
                      value={selectedCountry}
                      onChange={(e) => setSelectedCountry(e.target.value)}
                      className="bg-white/10 border border-white/20 rounded-xl px-3 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent min-w-[120px]"
                    >
                      {countries.map((country) => (
                        <option key={country.code} value={country.code} className="bg-slate-800 text-white">
                          {country.flag} {country.dialCode}
                        </option>
                      ))}
                    </select>
                    <div className="flex-1 relative">
                      <Phone className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                      <input
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                        placeholder={currentCountry.placeholder}
                        className="input-field pr-12 phone-input w-full"
                        dir="ltr"
                        maxLength={currentCountry.maxLength}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-gray-400">
                    کد تایید به شماره {currentCountry.dialCode}{phoneNumber} ارسال خواهد شد
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <MessageCircle className="w-5 h-5" />
                    ارسال کد تایید
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerificationSubmit} className="space-y-6">
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setStep('phone')}
                  className="flex items-center gap-2 text-blue-400 hover:text-blue-300 transition-colors mb-4"
                >
                  <ArrowLeft className="w-4 h-4" />
                  بازگشت
                </button>
                <h2 className="text-lg font-semibold text-white mb-2">تایید شماره تلفن</h2>
                <p className="text-gray-300 text-sm">
                  کد ارسال شده به {phoneNumber} را وارد کنید
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  کد تایید
                </label>
                <div className="relative">
                  <Shield className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="text"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="۱۲۳۴۵۶"
                    className="input-field pr-12 text-center tracking-widest"
                    maxLength="6"
                    dir="ltr"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  'تایید و ورود'
                )}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={resendCode}
                  disabled={countdown > 0 || isLoading}
                  className="text-blue-400 hover:text-blue-300 disabled:text-gray-500 disabled:cursor-not-allowed text-sm"
                >
                  {countdown > 0 
                    ? `ارسال مجدد (${countdown})` 
                    : 'ارسال مجدد کد'
                  }
                </button>
              </div>
            </form>
          )}
        </motion.div>

        {/* Footer */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.5 }}
          className="text-center mt-6"
        >
          <p className="text-xs text-gray-400">
            با ورود، شما شرایط استفاده و حریم خصوصی ما را می‌پذیرید
          </p>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default LoginPage;





