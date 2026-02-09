# PINAR Online Shop Backend

Real authentication and Bigin integration backend for the PINAR Telegram Mini App.

## Features

- 🔐 **SMS-based Authentication** (Iranian phone numbers)
- 📱 **JWT Token Management** 
- 🗄️ **SQLite Database** with order caching
- 🔄 **Bigin CRM Integration** with automatic sync
- 📊 **Order Management** API
- 🚀 **Rate Limiting & Security**
- 📱 **SMS Notifications** (multiple providers)

## Quick Start

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment

Copy `config.env` to `.env` and update with your credentials:

```bash
cp config.env .env
```

### 3. Start Development Server

```bash
npm run dev
```

The backend will start on `http://localhost:3001`

## API Endpoints

### Authentication
- `POST /api/auth/send-code` - Send verification code
- `POST /api/auth/verify-code` - Verify code and login
- `GET /api/auth/verify-token` - Check token validity
- `POST /api/auth/logout` - Logout

### Orders
- `GET /api/orders` - Get user orders
- `GET /api/orders/:orderId` - Get specific order
- `GET /api/orders/stats/summary` - Get order statistics

### Bigin Integration (Admin)
- `POST /api/bigin/sync` - Manual sync from Bigin
- `GET /api/bigin/sync/status` - Get sync logs
- `GET /api/bigin/test` - Test Bigin connection

### Health Check
- `GET /health` - Server health status

## Configuration

### Required Environment Variables

```env
# Server
PORT=3001
NODE_ENV=development
JWT_SECRET=your-jwt-secret

# Database
DATABASE_PATH=./data/pinar.db

# Admin access
ADMIN_API_KEY=your-admin-key

# Bigin CRM
BIGIN_CLIENT_ID=your-client-id
BIGIN_CLIENT_SECRET=your-client-secret
BIGIN_REFRESH_TOKEN=your-refresh-token
BIGIN_TOKEN_URL=https://accounts.zoho.eu/oauth/v2/token
BIGIN_API_BASE_URL=https://www.zohoapis.eu/crm/v2
BIGIN_BASE_URL=https://bigin.zoho.eu/api/v1
# Optional proxy (http://user:pass@host:port)
BIGIN_PROXY_URL=
BIGIN_TIMEOUT_MS=30000
```

### SMS Providers (choose one)

**Kavenegar (Recommended for Iran):**
```env
KAVENEGAR_API_KEY=your-api-key
KAVENEGAR_SENDER=10008663
```

**SMS.ir:**
```env
SMSIR_API_KEY=your-api-key
SMSIR_LINE_NUMBER=30007732
```

**Twilio (International):**
```env
TWILIO_ACCOUNT_SID=your-sid
TWILIO_AUTH_TOKEN=your-token
TWILIO_PHONE_NUMBER=your-number
```

## Database Schema

### Users
- Phone number authentication
- Verification tracking
- Login history

### Orders
- Cached from Bigin CRM
- Real-time status updates
- User-specific access

### Sync Logs
- Bigin sync monitoring
- Error tracking
- Performance metrics

## Bigin Integration

### Automatic Sync
- Every 30 minutes (production)
- Daily full sync at 2 AM
- Manual trigger via API

### Field Mapping
Configure in `routes/bigin.js`:

```javascript
// Map Bigin fields to order fields
const orderNumber = pipeline.Name;
const phoneNumber = pipeline.Phone;
const items = pipeline.field24; // Adjust field names
const trackingNumber = pipeline.field25;
```

### Status Mapping
```javascript
const statusMapping = {
  'Qualification': 'pending',
  'Needs Analysis': 'processing',
  'Shipped': 'shipped',
  'Delivered': 'delivered',
  'Closed Won': 'delivered',
  'Closed Lost': 'cancelled'
};
```

## Security Features

- JWT authentication
- Rate limiting (IP-based)
- Input validation
- SQL injection prevention
- CORS protection
- Helmet security headers

## Development vs Production

### Development
- Mock SMS (codes logged to console)
- Verbose error messages
- No automatic sync scheduling

### Production
- Real SMS sending
- Error message sanitization
- Automatic sync scheduling
- Performance optimizations

## Frontend Integration

Update your frontend `AuthContext.jsx` to use real backend:

```javascript
const API_BASE_URL = 'http://localhost:3001/api';

// In production:
const API_BASE_URL = 'https://your-backend-domain.com/api';
```

## Deployment

### Docker (Recommended)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3001
CMD ["npm", "start"]
```

### Environment Setup
1. Update production environment variables
2. Configure SMS provider credentials
3. Set up Bigin CRM access
4. Configure domain and SSL

## Monitoring

- Health check endpoint: `/health`
- Sync logs in database
- Console logging with timestamps
- Error tracking and reporting

## Testing

```bash
# Test authentication
curl -X POST http://localhost:3001/api/auth/send-code \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "09123456789"}'

# Test Bigin connection (with admin key)
curl -X GET http://localhost:3001/api/bigin/test \
  -H "x-admin-key: pinar-admin-development-key"
```

## Support

For questions or issues:
1. Check the logs in console
2. Verify environment variables
3. Test API endpoints individually
4. Check database connections

---

**PINAR Online Shop Backend - Ready for Production! 🚀**
