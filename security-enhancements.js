/**
 * SECURITY ENHANCEMENTS MODULE - POS SISTEM v2.1.0
 * Dodatne sigurnosne mjere za produkciju
 * 
 * Ove mjere se mogu aktivirati po potrebi
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Logger = require('./logger');
const logger = new Logger();

// ============================================================================
// 1. API KEY ROTATION
// ============================================================================

class APIKeyManager {
  constructor(config) {
    this.config = config;
    this.keyCreatedAt = Date.now();
  }
  
  async rotateKey(intervalDays = 30) {
    try {
      // Generiraj novi token
      const newToken = await this.generateNewToken();
      
      // Ažuriraj .env datoteku
      const fs = require('fs');
      const envPath = require('path').join(__dirname, '.env');
      let envContent = fs.readFileSync(envPath, 'utf8');
      
      // Zamijeni stari token
      envContent = envContent.replace(
        /LOYVERSE_TOKEN=.*/,
        `LOYVERSE_TOKEN=${newToken}`
      );
      
      fs.writeFileSync(envPath, envContent);
      logger.info('✅ API key rotated successfully', { newKeyDate: new Date().toISOString() });
      
      return newToken;
    } catch (error) {
      logger.error('❌ API key rotation failed', { error: error.message });
      throw error;
    }
  }
  
  async validateKeyAge() {
    const age = Date.now() - this.keyCreatedAt;
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    
    if (age > thirtyDays) {
      logger.warn('⚠️ API key is older than 30 days, rotating...', { ageDays: Math.floor(age / (24 * 60 * 60 * 1000)) });
      return await this.rotateKey();
    }
    
    return this.config.LOYVERSE_TOKEN;
  }
  
  async generateNewToken() {
    // Generiraj novi token (u praksi bi to bio poziv Loyverse API-ju)
    // Za demo, generiraj pseudo-token
    return 'new_' + crypto.randomBytes(20).toString('hex');
  }
}

// ============================================================================
// 2. RATE LIMITING PO ENDPOINT-U
// ============================================================================

class PerEndpointRateLimiter {
  constructor() {
    this.limits = {
      '/api/checkout': { max: 10, window: 60000 },           // 10 req/min
      '/api/order': { max: 20, window: 60000 },              // 20 req/min
      '/api/items': { max: 100, window: 600000 },            // 100 req/10min
      '/api/inventory': { max: 50, window: 600000 },         // 50 req/10min
      '/health': { max: 1000, window: 600000 },              // 1000 req/10min (zdravstveni check)
      'default': { max: 100, window: 600000 }                // 100 req/10min (ostalo)
    };
    
    this.requestCounts = {};
  }
  
  checkLimit(pathname, ip) {
    const now = Date.now();
    const key = `${ip}:${pathname}`;
    
    if (!this.requestCounts[key]) {
      this.requestCounts[key] = [];
    }
    
    // Očisti stare zahtjeve
    const limit = this.limits[pathname] || this.limits['default'];
    this.requestCounts[key] = this.requestCounts[key].filter(
      timestamp => now - timestamp < limit.window
    );
    
    // Provjeri ako je prekoračen limit
    if (this.requestCounts[key].length >= limit.max) {
      logger.warn(`⚠️ Rate limit exceeded for ${pathname} from ${ip}`, {
        endpoint: pathname,
        ip,
        count: this.requestCounts[key].length,
        limit: limit.max
      });
      return false;
    }
    
    // Dodaj novi zahtjev
    this.requestCounts[key].push(now);
    return true;
  }
  
  middleware(req, res, next) {
    const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    
    if (!this.checkLimit(req.pathname, ip)) {
      return res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        error: true,
        status: 429,
        message: 'Rate limit exceeded for this endpoint',
        retryAfter: 60
      }));
    }
    
    next();
  }
}

// ============================================================================
// 3. REQUEST SIGNING sa HMAC-SHA256
// ============================================================================

class RequestSigner {
  constructor(secret) {
    this.secret = secret;
  }
  
  signRequest(method, path, body) {
    const timestamp = Date.now();
    const payload = `${method}\n${path}\n${timestamp}\n${JSON.stringify(body || {})}`;
    
    const signature = crypto
      .createHmac('sha256', this.secret)
      .update(payload)
      .digest('hex');
    
    return {
      'X-Request-Timestamp': timestamp.toString(),
      'X-Request-Signature': signature
    };
  }
  
  verifyRequestSignature(req) {
    const signature = req.headers['x-request-signature'];
    const timestamp = parseInt(req.headers['x-request-timestamp']);
    
    if (!signature || !timestamp) {
      throw new Error('Missing signature headers');
    }
    
    // Provjeri ako je zahtjev stariji od 5 minuta
    if (Date.now() - timestamp > 5 * 60 * 1000) {
      throw new Error('Request signature expired');
    }
    
    // Regeneriraj signature i usporedi
    let body = '';
    if (req.method !== 'GET') {
      body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    }
    
    const payload = `${req.method}\n${req.url}\n${timestamp}\n${body}`;
    const expectedSig = crypto
      .createHmac('sha256', this.secret)
      .update(payload)
      .digest('hex');
    
    if (signature !== expectedSig) {
      throw new Error('Invalid request signature');
    }
    
    logger.info('✅ Request signature verified', { method: req.method, path: req.url });
    return true;
  }
  
  middleware(req, res, next) {
    try {
      this.verifyRequestSignature(req);
      next();
    } catch (err) {
      logger.warn('⚠️ Signature verification failed', { error: err.message });
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        error: true,
        status: 401,
        message: 'Unauthorized: Invalid signature',
        details: err.message
      }));
    }
  }
}

// ============================================================================
// 4. DATABASE ENCRYPTION (za Redis cache)
// ============================================================================

class EncryptedCache {
  constructor(encryptionKey) {
    if (typeof encryptionKey === 'string') {
      // Ako je string, heširaj ga na 32 bajta (256-bit key)
      this.key = crypto.createHash('sha256').update(encryptionKey).digest();
    } else {
      this.key = encryptionKey;
    }
  }
  
  encrypt(data) {
    try {
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv('aes-256-cbc', this.key, iv);
      
      let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const result = iv.toString('hex') + ':' + encrypted;
      logger.debug('✅ Data encrypted', { size: JSON.stringify(data).length });
      
      return result;
    } catch (error) {
      logger.error('❌ Encryption failed', { error: error.message });
      throw error;
    }
  }
  
  decrypt(encryptedData) {
    try {
      const [ivHex, encrypted] = encryptedData.split(':');
      if (!ivHex || !encrypted) {
        throw new Error('Invalid encrypted data format');
      }
      
      const iv = Buffer.from(ivHex, 'hex');
      const decipher = crypto.createDecipheriv('aes-256-cbc', this.key, iv);
      
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      logger.debug('✅ Data decrypted');
      return JSON.parse(decrypted);
    } catch (error) {
      logger.error('❌ Decryption failed', { error: error.message });
      throw error;
    }
  }
  
  // Redis primjer:
  async setSecure(redis, key, value) {
    const encrypted = this.encrypt(value);
    await redis.set(key, encrypted);
    logger.info('✅ Secure data stored in Redis', { key });
  }
  
  async getSecure(redis, key) {
    const encrypted = await redis.get(key);
    if (!encrypted) return null;
    return this.decrypt(encrypted);
  }
}

// ============================================================================
// 5. JWT MANAGER
// ============================================================================

class JWTManager {
  constructor(secret) {
    this.secret = secret;
  }
  
  generateToken(payload, expiresIn = '24h') {
    try {
      const token = jwt.sign(payload, this.secret, { expiresIn });
      logger.info('✅ JWT token generated', { expiresIn });
      return token;
    } catch (error) {
      logger.error('❌ JWT generation failed', { error: error.message });
      throw error;
    }
  }
  
  generateRefreshToken(payload) {
    return jwt.sign(payload, this.secret, { expiresIn: '7d' });
  }
  
  verifyToken(token) {
    try {
      const decoded = jwt.verify(token, this.secret);
      logger.info('✅ JWT token verified', { userId: decoded.userId });
      return decoded;
    } catch (err) {
      logger.warn('⚠️ JWT verification failed', { error: err.message });
      throw new Error('Invalid or expired token');
    }
  }
  
  refreshToken(refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, this.secret);
      const newToken = this.generateToken({
        userId: decoded.userId,
        role: decoded.role
      });
      logger.info('✅ JWT token refreshed', { userId: decoded.userId });
      return newToken;
    } catch (err) {
      logger.error('❌ JWT refresh failed', { error: err.message });
      throw new Error('Invalid refresh token');
    }
  }
  
  middleware(req, res, next) {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        error: true,
        status: 401,
        message: 'Missing authorization token'
      }));
    }
    
    try {
      req.user = this.verifyToken(token);
      next();
    } catch (err) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        error: true,
        status: 401,
        message: 'Unauthorized',
        details: err.message
      }));
    }
  }
}

// ============================================================================
// 6. AUDIT LOGGER
// ============================================================================

class AuditLogger {
  constructor(logFile = 'audit.log') {
    this.logFile = logFile;
  }
  
  async logOperation(userId, action, resource, changes, metadata = {}) {
    try {
      const auditEntry = {
        timestamp: new Date().toISOString(),
        userId,
        action,                // 'CREATE', 'UPDATE', 'DELETE', 'READ'
        resource,              // 'order', 'inventory', 'price', etc.
        changes,               // { before: {}, after: {} }
        ip: metadata.ip,
        userAgent: metadata.userAgent,
        severity: this.getSeverity(action, resource)
      };
      
      // Ispis u log
      logger.info(`AUDIT: ${userId} ${action} ${resource}`, {
        audit: true,
        ...auditEntry
      });
      
      // Spremi u datoteku
      const fs = require('fs');
      fs.appendFileSync(this.logFile, JSON.stringify(auditEntry) + '\n');
      
      // Upozorenja za kritične akcije
      if (auditEntry.severity === 'HIGH') {
        logger.warn(`🚨 HIGH SEVERITY AUDIT: ${userId} ${action} ${resource}`);
      }
      
    } catch (error) {
      logger.error('❌ Audit logging failed', { error: error.message });
    }
  }
  
  getSeverity(action, resource) {
    const criticalResources = ['inventory', 'price', 'payment'];
    const criticalActions = ['DELETE', 'UPDATE'];
    
    if (criticalActions.includes(action) && criticalResources.includes(resource)) {
      return 'HIGH';
    }
    
    return 'NORMAL';
  }
}

// ============================================================================
// 7. IP WHITELIST
// ============================================================================

class IPWhitelist {
  constructor(whitelistedIPs = []) {
    this.whitelist = whitelistedIPs || [
      '127.0.0.1',
      '::1',
      '192.168.1.0/24'  // Interno networks
    ];
  }
  
  isIPWhitelisted(req) {
    const clientIP = req.headers['x-forwarded-for'] || 
                    req.connection.remoteAddress;
    
    const isWhitelisted = this.whitelist.some(ip => {
      // Jednostavna provjera (u praksi bi trebalo subnet checking)
      return ip === clientIP || clientIP.startsWith(ip.split('/')[0]);
    });
    
    if (!isWhitelisted) {
      logger.warn(`⚠️ Unauthorized IP access attempt: ${clientIP}`);
    }
    
    return isWhitelisted;
  }
  
  middleware(req, res, next) {
    if (!this.isIPWhitelisted(req)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        error: true,
        status: 403,
        message: 'Access denied: IP not whitelisted'
      }));
    }
    
    next();
  }
}

// ============================================================================
// 8. SSL CERTIFICATE PINNING
// ============================================================================

class CertificatePinning {
  constructor(pins = {}) {
    this.pins = pins;  // { 'api.loyverse.com': 'sha256/...' }
  }
  
  createSecureAgent(hostname) {
    const https = require('https');
    
    return new https.Agent({
      rejectUnauthorized: true,
      checkServerIdentity: (cert, host) => {
        const expectedPin = this.pins[host];
        
        if (!expectedPin) {
          logger.warn(`⚠️ No pin configured for ${host}, allowing...`);
          return;
        }
        
        // Hash certifikata
        const certHash = crypto
          .createHash('sha256')
          .update(cert.raw)
          .digest('base64');
        
        const pinHash = expectedPin.replace('sha256/', '');
        
        if (certHash !== pinHash) {
          throw new Error(`Certificate pinning failed for ${host}`);
        }
        
        logger.info(`✅ Certificate pin verified for ${host}`);
      }
    });
  }
}

// ============================================================================
// KORIŠTENJE U CORS PROXY SERVERU
// ============================================================================

/**
 * Primjer integracije u cors-proxy-server.js:
 * 
 * const apiKeyManager = new APIKeyManager(Config);
 * const perEndpointLimiter = new PerEndpointRateLimiter();
 * const requestSigner = new RequestSigner(Config.REQUEST_SIGNING_SECRET);
 * const auditLogger = new AuditLogger();
 * const ipWhitelist = new IPWhitelist(Config.ALLOWED_IPS);
 * const jwtManager = new JWTManager(Config.JWT_SECRET);
 * 
 * // U HTTP serveru:
 * server.on('request', (req, res) => {
 *   // 1. IP Whitelist check (opcionalno)
 *   // if (!ipWhitelist.isIPWhitelisted(req)) { ... }
 *   
 *   // 2. Request signature verification (opcionalno)
 *   // requestSigner.middleware(req, res, () => { ... })
 *   
 *   // 3. Per-endpoint rate limiting
 *   // if (!perEndpointLimiter.checkLimit(req.pathname, ip)) { ... }
 *   
 *   // 4. JWT token verification (opcionalno)
 *   // jwtManager.middleware(req, res, () => { ... })
 *   
 *   // 5. API key age check
 *   // const validToken = await apiKeyManager.validateKeyAge();
 *   
 *   // ... ostatak logike ...
 *   
 *   // 6. Audit log za kritične operacije
 *   // await auditLogger.logOperation(userId, action, resource, changes);
 * });
 */

// ============================================================================
// EXPORT
// ============================================================================

module.exports = {
  APIKeyManager,
  PerEndpointRateLimiter,
  RequestSigner,
  EncryptedCache,
  JWTManager,
  AuditLogger,
  IPWhitelist,
  CertificatePinning
};
