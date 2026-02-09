# 🚀 پینار آنلاینشاپ - Telegram Mini App

A modern, beautiful Telegram Mini App for Pinar Online Shop with Persian/Farsi interface, phone verification, order tracking, and customer support.

## ✨ Features

### 🎨 **Modern UI/UX**
- **Dark Blue Modern Theme** - Beautiful gradient backgrounds
- **Persian/Farsi Interface** - Full RTL support with Vazirmatn font
- **Glass Morphism Design** - Modern glass card effects
- **Smooth Animations** - Framer Motion animations throughout
- **Responsive Design** - Works perfectly on all devices

### 🔐 **Authentication**
- **Phone Number Login** - Secure phone verification
- **SMS Verification** - 6-digit code verification
- **Session Management** - Persistent login state
- **Mock SMS** - Development mode shows verification codes

### 📦 **Order Management**
- **Order Tracking** - Real-time order status updates
- **Order History** - Complete order history
- **Order Details** - Detailed item information
- **Status Indicators** - Visual status with Persian labels

### 👤 **User Profile**
- **Profile Management** - Update personal information
- **Address Management** - Add/edit delivery addresses
- **Email Updates** - Change email with verification
- **Phone Updates** - Update phone number

### 💬 **Support System**
- **Ticket System** - Create support tickets
- **AI Chat Agent** - Chat with Pinar AI assistant
- **Live Support** - Direct communication with support team

## 🛠️ Tech Stack

- **Frontend**: React 18 + Vite
- **Styling**: Tailwind CSS + Custom CSS
- **Animations**: Framer Motion
- **Icons**: Lucide React
- **Routing**: React Router DOM
- **State Management**: React Context + Hooks
- **Notifications**: React Hot Toast
- **Font**: Vazirmatn (Persian)

## 🚀 Quick Start

### 1. **Install Dependencies**
```bash
cd /root/telegram-mini-app
npm install
```

### 2. **Start Development Server**
```bash
./start.sh
# or
npm run dev
```

### 3. **Access the App**
- **Local**: http://localhost:3001
- **Network**: http://your-server-ip:3001

## 📱 Telegram Bot Setup

### 1. **Create Bot with @BotFather**
```
/newbot
Bot Name: Pinar Online Shop
Username: pinar_online_shop_bot
```

### 2. **Set Mini App URL**
```
/mybots
Select your bot
Bot Settings
Menu Button
Set Menu Button URL: http://your-server-ip:3001
```

### 3. **Test in Telegram**
- Open your bot in Telegram
- Click the Menu Button
- The Mini App will open

## 🎨 Design System

### **Color Palette**
```css
Primary Blue: #1e40af
Secondary Blue: #3b82f6
Accent Blue: #60a5fa
Dark Background: #0f172a
Glass Effect: rgba(255, 255, 255, 0.1)
```

### **Typography**
- **Font**: Vazirmatn (Persian)
- **Direction**: RTL (Right-to-Left)
- **Weights**: 100-900

### **Components**
- **Glass Cards**: Backdrop blur with transparency
- **Gradient Buttons**: Blue gradient with hover effects
- **Status Badges**: Color-coded order status
- **Input Fields**: Glass morphism with focus states

## 📁 Project Structure

```
src/
├── components/          # Reusable components
│   ├── Header.jsx      # App header with logo
│   ├── LoadingSpinner.jsx
│   └── BottomNavigation.jsx
├── pages/              # Page components
│   ├── LoginPage.jsx   # Phone verification
│   ├── DashboardPage.jsx
│   ├── OrdersPage.jsx
│   ├── OrderDetailPage.jsx
│   ├── ProfilePage.jsx
│   ├── SupportPage.jsx
│   └── ChatPage.jsx
├── utils/              # Utilities and context
│   └── AuthContext.jsx # Authentication context
├── assets/             # Static assets
├── App.jsx             # Main app component
├── main.jsx            # Entry point
└── index.css           # Global styles
```

## 🔧 Configuration

### **Environment Variables**
Create `.env` file:
```env
VITE_APP_NAME=Pinar Online Shop
VITE_API_URL=http://your-api-url
VITE_TELEGRAM_BOT_TOKEN=your-bot-token
```

### **Customization**
- **Colors**: Edit `tailwind.config.js`
- **Fonts**: Update `index.css`
- **Animations**: Modify `framer-motion` components

## 📊 Features in Detail

### **Authentication Flow**
1. User enters phone number
2. SMS verification code sent
3. User enters 6-digit code
4. Account created/logged in
5. Redirected to dashboard

### **Order Tracking**
- **Status Types**:
  - 🟢 تحویل شده (Delivered)
  - 🟡 در حال ارسال (Shipping)
  - 🔴 در حال پردازش (Processing)
  - ❌ لغو شده (Cancelled)

### **Profile Management**
- Update personal information
- Change delivery address
- Update email/phone
- View order history

### **Support System**
- Create support tickets
- Chat with AI assistant
- Live chat with support
- FAQ section

## 🚀 Deployment

### **Production Build**
```bash
npm run build
```

### **Serve Production**
```bash
npm run serve
```

### **Nginx Configuration**
```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    location / {
        root /root/telegram-mini-app/dist;
        try_files $uri $uri/ /index.html;
    }
}
```

## 🔒 Security Features

- **Phone Verification** - Secure authentication
- **Session Management** - Secure token storage
- **Input Validation** - Client-side validation
- **XSS Protection** - React built-in protection
- **HTTPS Ready** - Secure communication

## 📱 Mobile Optimization

- **Touch Friendly** - Large touch targets
- **Responsive Design** - Works on all screen sizes
- **Fast Loading** - Optimized bundle size
- **Offline Ready** - Service worker support (future)

## 🎯 Future Enhancements

- [ ] **Real API Integration** - Connect to Bigin CRM
- [ ] **Push Notifications** - Order status updates
- [ ] **Payment Integration** - In-app payments
- [ ] **Offline Mode** - Work without internet
- [ ] **Analytics** - User behavior tracking
- [ ] **Multi-language** - English support
- [ ] **Dark/Light Mode** - Theme switching

## 🐛 Troubleshooting

### **Common Issues**

1. **Port Already in Use**
   ```bash
   # Kill process on port 3001
   sudo lsof -ti:3001 | xargs kill -9
   ```

2. **Node Modules Issues**
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

3. **Build Errors**
   ```bash
   npm run build --verbose
   ```

### **Development Tips**

- **Hot Reload**: Changes appear instantly
- **Mock Data**: Sample orders for testing
- **Dev Tools**: React DevTools for debugging
- **Network Tab**: Check API calls

## 📞 Support

For questions or contributions, please open an issue on GitHub.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

**🎉 Ready to launch your beautiful Telegram Mini App!**






