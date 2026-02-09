const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Ensure data directory exists
const dataDir = path.dirname(process.env.DATABASE_PATH || './data/pinar.db');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = process.env.DATABASE_PATH || './data/pinar.db';
const db = new sqlite3.Database(dbPath);

// Database initialization
async function initializeDatabase() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Users table for authentication
      db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          phone_number TEXT UNIQUE NOT NULL,
          is_verified BOOLEAN DEFAULT FALSE,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          last_login DATETIME,
          verification_attempts INTEGER DEFAULT 0,
          is_blocked BOOLEAN DEFAULT FALSE
        )
      `);

      // Verification codes table
      db.run(`
        CREATE TABLE IF NOT EXISTS verification_codes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          phone_number TEXT NOT NULL,
          code TEXT NOT NULL,
          expires_at DATETIME NOT NULL,
          is_used BOOLEAN DEFAULT FALSE,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          attempts INTEGER DEFAULT 0
        )
      `);

      // Orders cache table (synced from Bigin)
      db.run(`
        CREATE TABLE IF NOT EXISTS orders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          order_id TEXT UNIQUE NOT NULL,
          phone_number TEXT NOT NULL,
          status TEXT NOT NULL,
          status_persian TEXT,
          items TEXT,
          amount REAL,
          currency TEXT DEFAULT 'تومان',
          order_date DATE,
          delivery_date DATE,
          tracking_number TEXT,
          bigin_id TEXT,
          bigin_data TEXT, -- JSON string of raw Bigin data
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (phone_number) REFERENCES users (phone_number)
        )
      `);

      // Bigin sync log
      db.run(`
        CREATE TABLE IF NOT EXISTS sync_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          sync_type TEXT NOT NULL, -- 'full', 'incremental', 'user_specific'
          status TEXT NOT NULL, -- 'success', 'error', 'partial'
          records_processed INTEGER DEFAULT 0,
          records_updated INTEGER DEFAULT 0,
          records_created INTEGER DEFAULT 0,
          error_message TEXT,
          started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          completed_at DATETIME,
          duration_ms INTEGER
        )
      `);

      // Bigin Contacts table
      db.run(`
        CREATE TABLE IF NOT EXISTS bigin_contacts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          bigin_id TEXT UNIQUE NOT NULL,
          first_name TEXT,
          last_name TEXT,
          email TEXT,
          phone TEXT,
          mobile TEXT,
          company TEXT,
          owner_id TEXT,
          created_time DATETIME,
          modified_time DATETIME,
          raw_data TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Bigin Deals table
      db.run(`
        CREATE TABLE IF NOT EXISTS bigin_deals (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          bigin_id TEXT UNIQUE NOT NULL,
          deal_name TEXT,
          stage TEXT,
          amount REAL,
          closing_date DATE,
          contact_name TEXT,
          contact_id TEXT,
          owner_id TEXT,
          created_time DATETIME,
          modified_time DATETIME,
          raw_data TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (contact_id) REFERENCES bigin_contacts (bigin_id)
        )
      `);

      // Bigin Activities table
      db.run(`
        CREATE TABLE IF NOT EXISTS bigin_activities (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          bigin_id TEXT UNIQUE NOT NULL,
          subject TEXT,
          start_datetime DATETIME,
          end_datetime DATETIME,
          status TEXT,
          type TEXT,
          contact_id TEXT,
          deal_id TEXT,
          owner_id TEXT,
          created_time DATETIME,
          modified_time DATETIME,
          raw_data TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (contact_id) REFERENCES bigin_contacts (bigin_id),
          FOREIGN KEY (deal_id) REFERENCES bigin_deals (bigin_id)
        )
      `);

      // Create indexes for better performance
      db.run(`CREATE INDEX IF NOT EXISTS idx_users_phone ON users (phone_number)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_verification_phone ON verification_codes (phone_number)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders (phone_number)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_orders_id ON orders (order_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_sync_log_type ON sync_log (sync_type, status)`);

      // Bigin indexes
      db.run(`CREATE INDEX IF NOT EXISTS idx_bigin_contacts_phone ON bigin_contacts (phone, mobile)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_bigin_contacts_email ON bigin_contacts (email)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_bigin_deals_contact ON bigin_deals (contact_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_bigin_activities_contact ON bigin_activities (contact_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_bigin_activities_deal ON bigin_activities (deal_id)`);

      console.log('✅ Database tables created/verified successfully');
      resolve();
    });

    db.on('error', (err) => {
      console.error('❌ Database error:', err);
      reject(err);
    });
  });
}

// Database helper functions
const dbHelpers = {
  // User operations
  async createUser(phoneNumber) {
    return new Promise((resolve, reject) => {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO users (phone_number) 
        VALUES (?)
      `);
      stmt.run([phoneNumber], function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, phoneNumber });
      });
      stmt.finalize();
    });
  },

  async getUserByPhone(phoneNumber) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM users WHERE phone_number = ?',
        [phoneNumber],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  },

  async getAllUserPhoneNumbers(limit = 1000, offset = 0) {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT phone_number FROM users
         WHERE phone_number IS NOT NULL AND phone_number != ''
         ORDER BY (last_login IS NULL), last_login DESC, created_at DESC
         LIMIT ? OFFSET ?`,
        [limit, offset],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        }
      );
    });
  },

  async updateUserLastLogin(phoneNumber) {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE phone_number = ?',
        [phoneNumber],
        function(err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  },

  // Verification code operations
  async saveVerificationCode(phoneNumber, code, expiresAt) {
    return new Promise((resolve, reject) => {
      // First, mark all existing codes for this phone as used
      db.run(
        'UPDATE verification_codes SET is_used = TRUE WHERE phone_number = ? AND is_used = FALSE',
        [phoneNumber],
        (err) => {
          if (err) {
            reject(err);
            return;
          }

          // Insert new verification code
          const stmt = db.prepare(`
            INSERT INTO verification_codes (phone_number, code, expires_at) 
            VALUES (?, ?, ?)
          `);
          stmt.run([phoneNumber, code, expiresAt], function(err) {
            if (err) reject(err);
            else resolve({ id: this.lastID });
          });
          stmt.finalize();
        }
      );
    });
  },

  async verifyCode(phoneNumber, code) {
    return new Promise((resolve, reject) => {
      db.get(`
        SELECT * FROM verification_codes 
        WHERE phone_number = ? AND code = ? AND is_used = FALSE 
        AND expires_at > CURRENT_TIMESTAMP
        ORDER BY created_at DESC LIMIT 1
      `, [phoneNumber, code], (err, row) => {
        if (err) {
          reject(err);
          return;
        }

        if (row) {
          // Mark code as used
          db.run(
            'UPDATE verification_codes SET is_used = TRUE WHERE id = ?',
            [row.id],
            (updateErr) => {
              if (updateErr) reject(updateErr);
              else resolve(true);
            }
          );
        } else {
          resolve(false);
        }
      });
    });
  },

  // Order operations
  async getOrdersByPhone(phoneNumber) {
    return new Promise((resolve, reject) => {
      db.all(`
        SELECT * FROM orders 
        WHERE phone_number = ? 
        ORDER BY order_date DESC, created_at DESC
      `, [phoneNumber], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  },

  async getOrderById(orderId, phoneNumber) {
    return new Promise((resolve, reject) => {
      db.get(`
        SELECT * FROM orders 
        WHERE order_id = ? AND phone_number = ?
      `, [orderId, phoneNumber], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  async upsertOrder(orderData) {
    return new Promise((resolve, reject) => {
      const stmt = db.prepare(`
        INSERT OR REPLACE INTO orders 
        (order_id, phone_number, status, status_persian, items, amount, currency, 
         order_date, delivery_date, tracking_number, bigin_id, bigin_data, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);
      
      stmt.run([
        orderData.order_id,
        orderData.phone_number,
        orderData.status,
        orderData.status_persian,
        orderData.items,
        orderData.amount,
        orderData.currency,
        orderData.order_date,
        orderData.delivery_date,
        orderData.tracking_number,
        orderData.bigin_id,
        JSON.stringify(orderData.bigin_data)
      ], function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
      stmt.finalize();
    });
  },

  // Sync log operations
  async logSyncStart(syncType) {
    return new Promise((resolve, reject) => {
      const stmt = db.prepare(`
        INSERT INTO sync_log (sync_type, status, started_at) 
        VALUES (?, 'running', CURRENT_TIMESTAMP)
      `);
      stmt.run([syncType], function(err) {
        if (err) reject(err);
        else resolve(this.lastID);
      });
      stmt.finalize();
    });
  },

  async logSyncComplete(logId, status, stats, errorMessage = null) {
    return new Promise((resolve, reject) => {
      const stmt = db.prepare(`
        UPDATE sync_log SET
          status = ?,
          records_processed = ?,
          records_updated = ?,
          records_created = ?,
          error_message = ?,
          completed_at = CURRENT_TIMESTAMP,
          duration_ms = (julianday(CURRENT_TIMESTAMP) - julianday(started_at)) * 24 * 60 * 60 * 1000
        WHERE id = ?
      `);

      stmt.run([
        status,
        stats.processed || 0,
        stats.updated || 0,
        stats.created || 0,
        errorMessage,
        logId
      ], function(err) {
        if (err) reject(err);
        else resolve(this.changes);
      });
      stmt.finalize();
    });
  },

  // Bigin Contact operations
  async upsertBiginContact(contactData) {
    return new Promise((resolve, reject) => {
      const stmt = db.prepare(`
        INSERT OR REPLACE INTO bigin_contacts
        (bigin_id, first_name, last_name, email, phone, mobile, company,
         owner_id, created_time, modified_time, raw_data, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);

      stmt.run([
        contactData.id,
        contactData.First_Name,
        contactData.Last_Name,
        contactData.Email,
        contactData.Phone,
        contactData.Mobile,
        contactData.Company,
        contactData.Owner?.id || contactData.Owner,
        contactData.Created_Time,
        contactData.Modified_Time,
        JSON.stringify(contactData)
      ], function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
      stmt.finalize();
    });
  },

  async getBiginContactByPhone(phoneNumber) {
    return new Promise((resolve, reject) => {
      db.get(`
        SELECT * FROM bigin_contacts
        WHERE phone = ? OR mobile = ?
        ORDER BY modified_time DESC LIMIT 1
      `, [phoneNumber, phoneNumber], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  // Bigin Deal operations
  async upsertBiginDeal(dealData) {
    return new Promise((resolve, reject) => {
      const stmt = db.prepare(`
        INSERT OR REPLACE INTO bigin_deals
        (bigin_id, deal_name, stage, amount, closing_date, contact_name,
         contact_id, owner_id, created_time, modified_time, raw_data, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);

      stmt.run([
        dealData.id,
        dealData.Deal_Name,
        dealData.Stage,
        dealData.Amount,
        dealData.Closing_Date,
        dealData.Contact_Name?.name || dealData.Contact_Name,
        dealData.Contact_Name?.id || null,
        dealData.Owner?.id || dealData.Owner,
        dealData.Created_Time,
        dealData.Modified_Time,
        JSON.stringify(dealData)
      ], function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
      stmt.finalize();
    });
  },

  async getBiginDealsByContact(contactId) {
    return new Promise((resolve, reject) => {
      db.all(`
        SELECT * FROM bigin_deals
        WHERE contact_id = ?
        ORDER BY modified_time DESC
      `, [contactId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  },

  // Bigin Activity operations
  async upsertBiginActivity(activityData) {
    return new Promise((resolve, reject) => {
      const stmt = db.prepare(`
        INSERT OR REPLACE INTO bigin_activities
        (bigin_id, subject, start_datetime, end_datetime, status, type,
         contact_id, deal_id, owner_id, created_time, modified_time, raw_data, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);

      stmt.run([
        activityData.id,
        activityData.Subject,
        activityData.Start_DateTime,
        activityData.End_DateTime,
        activityData.Status,
        activityData.Type,
        activityData.What_Id?.id || null, // Contact ID
        activityData.What_Id?.id || null, // Deal ID (same field in Bigin)
        activityData.Owner?.id || activityData.Owner,
        activityData.Created_Time,
        activityData.Modified_Time,
        JSON.stringify(activityData)
      ], function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
      stmt.finalize();
    });
  },

  async getBiginActivitiesByContact(contactId, limit = 10) {
    return new Promise((resolve, reject) => {
      db.all(`
        SELECT * FROM bigin_activities
        WHERE contact_id = ?
        ORDER BY start_datetime DESC
        LIMIT ?
      `, [contactId, limit], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }
};

module.exports = {
  db,
  initializeDatabase,
  ...dbHelpers
};
