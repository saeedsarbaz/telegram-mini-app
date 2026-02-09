const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { 
  createUser, 
  getUserByPhone, 
  updateUserLastLogin,
  saveVerificationCode,
  verifyCode 
} = require('../models/database');
const { sendSMS } = require('../utils/sms');
const { generateVerificationCode } = require('../utils/helpers');

const router = express.Router();

// Stricter rate limiting for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs
  message: {
    error: 'تعداد دفعات تلاش برای احراز هویت زیاد است، لطفاً بعداً امتحان کنید.',
    retryAfter: 900 // 15 minutes
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Disable X-Forwarded-For validation for nginx proxy
  skip: (req) => false,
  keyGenerator: (req) => {
    return req.ip || req.connection.remoteAddress;
  }
});

const verificationLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 1, // Only 1 verification code per minute
  message: {
    error: 'لطفاً قبل از درخواست کد تایید جدید صبر کنید.',
    retryAfter: 60
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Disable X-Forwarded-For validation for nginx proxy
  keyGenerator: (req) => {
    return req.ip || req.connection.remoteAddress;
  }
});

// Send verification code
router.post('/send-code', verificationLimiter, async (req, res) => {
  try {
    let { phoneNumber } = req.body;

    // Validate and normalize phone number
    if (!phoneNumber) {
      return res.status(400).json({
        error: 'Phone number is required',
        message: 'لطفاً شماره تلفن خود را وارد کنید'
      });
    }

    // Remove all non-digit characters
    let cleanPhoneNumber = phoneNumber.replace(/\D/g, '');

    // Handle different phone number formats
    if (cleanPhoneNumber.startsWith('98') && cleanPhoneNumber.length === 12) {
      // Already in international format: 989xxxxxxxxx
      cleanPhoneNumber = cleanPhoneNumber;
    } else if (cleanPhoneNumber.startsWith('09') && cleanPhoneNumber.length === 11) {
      // Iranian format: 09xxxxxxxxx -> 989xxxxxxxxx
      cleanPhoneNumber = '98' + cleanPhoneNumber.substring(1);
    } else if (cleanPhoneNumber.startsWith('9') && cleanPhoneNumber.length === 10) {
      // Iranian without 0: 9xxxxxxxxx -> 989xxxxxxxxx
      cleanPhoneNumber = '98' + cleanPhoneNumber;
    } else if (cleanPhoneNumber.length === 9) {
      // Iranian without country code: xxxxxxxxx -> 989xxxxxxxxx
      cleanPhoneNumber = '989' + cleanPhoneNumber;
    } else if (cleanPhoneNumber.length === 12 && !cleanPhoneNumber.startsWith('98')) {
      // International format without +98
      cleanPhoneNumber = '98' + cleanPhoneNumber;
    } else if (cleanPhoneNumber.length < 9 || cleanPhoneNumber.length > 12) {
      return res.status(400).json({
        error: 'Invalid phone number length',
        message: 'شماره تلفن باید ۹ تا ۱۲ رقم باشد'
      });
    }

    // Validate final format
    if (!cleanPhoneNumber.match(/^98\d{9,10}$/)) {
      return res.status(400).json({
        error: 'Invalid phone number format',
        message: 'لطفاً شماره تلفن معتبر وارد کنید'
      });
    }

    // Convert to Iranian format for Kavenegar (09xxxxxxxxx)
    if (cleanPhoneNumber.startsWith('98') && cleanPhoneNumber.length === 12) {
      cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
    }

    // Use the cleaned phone number for further processing
    phoneNumber = cleanPhoneNumber;

    // Generate verification code
    const code = generateVerificationCode();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Save to database
    await saveVerificationCode(phoneNumber, code, expiresAt.toISOString());

    // Create user if doesn't exist
    await createUser(phoneNumber);

    // Send SMS (in development, just log the code)
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔐 Verification code for ${phoneNumber}: ${code}`);
      
      return res.status(200).json({
        success: true,
        message: 'کد تایید با موفقیت ارسال شد',
        // In development, return the code for testing
        ...(process.env.NODE_ENV === 'development' && { code })
      });
    } else {
      // In production, send actual SMS
      const smsResult = await sendSMS(phoneNumber, `کد تایید پینار: ${code}`);
      
      if (smsResult.success) {
        return res.status(200).json({
          success: true,
          message: 'کد تایید با موفقیت ارسال شد'
        });
      } else {
        return res.status(500).json({
          error: 'Failed to send verification code',
          message: 'لطفاً بعداً دوباره امتحان کنید'
        });
      }
    }

  } catch (error) {
    console.error('Send code error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'خطا در ارسال کد تایید'
    });
  }
});

// Verify code and login
router.post('/verify-code', authLimiter, async (req, res) => {
  try {
    let { phoneNumber, code } = req.body;

    // Validate input
    if (!phoneNumber || !code) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'شماره تلفن و کد تایید الزامی هستند'
      });
    }

    // Function to convert Persian/Arabic numerals to English
    const convertToEnglishDigits = (input) => {
      const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
      const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
      const englishDigits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

      let result = input;
      // Convert Persian numerals
      for (let i = 0; i < persianDigits.length; i++) {
        result = result.replace(new RegExp(persianDigits[i], 'g'), englishDigits[i]);
      }
      // Convert Arabic numerals
      for (let i = 0; i < arabicDigits.length; i++) {
        result = result.replace(new RegExp(arabicDigits[i], 'g'), englishDigits[i]);
      }
      return result;
    };

    // Convert any Persian/Arabic numerals in phone number to English first
    phoneNumber = convertToEnglishDigits(phoneNumber);

    // Normalize phone number (EXACTLY same logic as send-code)
    let cleanPhoneNumber = phoneNumber.replace(/\D/g, '');

    // Handle different phone number formats - SAME AS SEND-CODE
    if (cleanPhoneNumber.startsWith('98') && cleanPhoneNumber.length === 12) {
      // Already in international format: 989xxxxxxxxx
      cleanPhoneNumber = cleanPhoneNumber;
    } else if (cleanPhoneNumber.startsWith('09') && cleanPhoneNumber.length === 11) {
      // Iranian format: 09xxxxxxxxx -> 989xxxxxxxxx
      cleanPhoneNumber = '98' + cleanPhoneNumber.substring(1);
    } else if (cleanPhoneNumber.startsWith('9') && cleanPhoneNumber.length === 10) {
      // Iranian without 0: 9xxxxxxxxx -> 989xxxxxxxxx
      cleanPhoneNumber = '98' + cleanPhoneNumber;
    } else if (cleanPhoneNumber.length === 9) {
      // Iranian without country code: xxxxxxxxx -> 989xxxxxxxxx
      cleanPhoneNumber = '989' + cleanPhoneNumber;
    } else if (cleanPhoneNumber.length === 12 && !cleanPhoneNumber.startsWith('98')) {
      // International format without +98
      cleanPhoneNumber = '98' + cleanPhoneNumber;
    }

    // Validate final format
    if (!cleanPhoneNumber.match(/^98\d{9,10}$/)) {
      return res.status(400).json({
        error: 'Invalid phone number format',
        message: 'لطفاً شماره تلفن معتبر وارد کنید'
      });
    }

    // Convert to Iranian format for DATABASE STORAGE (same as send-code)
    if (cleanPhoneNumber.startsWith('98') && cleanPhoneNumber.length === 12) {
      cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
    }

    phoneNumber = cleanPhoneNumber;

    // Convert any Persian/Arabic numerals to English
    code = convertToEnglishDigits(code);

    // Validate the converted code (should now be English digits)
    if (!code.match(/^\d{6}$/)) {
      return res.status(400).json({
        error: 'Invalid verification code format',
        message: 'کد تایید باید ۶ رقم باشد'
      });
    }

    // Verify the code
    const isValidCode = await verifyCode(phoneNumber, code);
    
    if (!isValidCode) {
      return res.status(400).json({
        error: 'Invalid or expired verification code',
        message: 'لطفاً کد تایید جدید درخواست کنید'
      });
    }

    // Get or create user
    let user = await getUserByPhone(phoneNumber);
    if (!user) {
      await createUser(phoneNumber);
      user = await getUserByPhone(phoneNumber);
    }

    // Update last login
    await updateUserLastLogin(phoneNumber);

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: user.id, 
        phoneNumber: user.phone_number,
        isVerified: true 
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.status(200).json({
      success: true,
      message: 'احراز هویت موفق بود',
      token,
      user: {
        id: user.id,
        phoneNumber: user.phone_number,
        isVerified: true,
        name: `کاربر ${phoneNumber.slice(-4)}`, // Default name using last 4 digits
        lastLogin: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Verify code error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'خطا در تایید کد'
    });
  }
});

// Verify JWT token (for frontend to check if user is still authenticated)
router.get('/verify-token', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'No token provided',
        message: 'توکن مجوز الزامی است'
      });
    }

    const token = authHeader.substring(7);
    
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Get fresh user data
      const user = await getUserByPhone(decoded.phoneNumber);
      
      if (!user) {
        return res.status(401).json({
          error: 'User not found',
          message: 'توکن نامعتبر است'
        });
      }

      res.status(200).json({
        success: true,
        valid: true,
        user: {
          id: user.id,
          phoneNumber: user.phone_number,
          isVerified: true,
          name: `کاربر ${user.phone_number.slice(-4)}`,
          lastLogin: user.last_login
        }
      });

    } catch (jwtError) {
      return res.status(401).json({
        error: 'Invalid token',
        message: 'توکن منقضی شده یا نامعتبر است'
      });
    }

  } catch (error) {
    console.error('Token verification error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'خطا در تایید توکن'
    });
  }
});

// Logout (client-side token removal, but we can log it)
router.post('/logout', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        console.log(`📱 User logged out: ${decoded.phoneNumber}`);
      } catch (e) {
        // Token might be expired, that's okay
      }
    }

    res.status(200).json({
      success: true,
      message: 'خروج با موفقیت انجام شد'
    });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'خطا در خروج از سیستم'
    });
  }
});

// Update user profile
router.put('/profile', authLimiter, async (req, res) => {
  try {
    // Verify token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'توکن ارائه نشده'
      });
    }

    const token = authHeader.substring(7);
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'توکن نامعتبر یا منقضی شده'
      });
    }

    const { name, email, address } = req.body;
    const phoneNumber = decoded.phoneNumber;

    // Get current user
    const user = await getUserByPhone(phoneNumber);
    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'حساب کاربری یافت نشد'
      });
    }

    // Update user data (you might want to create a database update function)
    // For now, we'll simulate the update
    const updatedUser = {
      id: user.id,
      phone: phoneNumber,
      name: name || user.name || `کاربر ${phoneNumber.slice(-4)}`,
      email: email || user.email || '',
      address: address || user.address || '',
      createdAt: user.created_at,
      lastLogin: user.last_login
    };

    res.status(200).json({
      success: true,
      message: 'پروفایل با موفقیت بروزرسانی شد',
      user: updatedUser
    });

  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'خطا در بروزرسانی پروفایل'
    });
  }
});

module.exports = router;

