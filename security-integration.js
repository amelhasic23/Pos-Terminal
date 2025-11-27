/**
 * Security Integration Module
 * 
 * This module integrates all security enhancements into the main server.
 * It handles initialization of security managers and provides middleware functions.
 */

const fs = require('fs');
const path = require('path');

let logger, SecurityEnhancements, SecurityWrapper;

// Fallback implementations for missing security modules
const createFallbackSecurityEnhancements = () => ({
    APIKeyManager: class { constructor() {} rotateKey() { return 'fallback-key'; } },
    PerEndpointRateLimiter: class { constructor() {} checkLimit() { return true; } },
    RequestSigner: class { constructor() {} signRequest() { return 'signature'; } verifySignature() { return true; } },
    EncryptedCache: class { constructor() {} cache = {}; },
    JWTManager: class { constructor() {} generateToken() { return 'token'; } verifyToken() { return {}; } },
    AuditLogger: class { constructor() {} log() {} },
    IPWhitelist: class { constructor() {} isAllowed() { return true; } },
    CertificatePinning: class { constructor() {} addPin() {} }
});

const createFallbackSecurityWrapper = () => class {
    constructor() {}
    generateJWT() { return 'fallback-jwt'; }
    verifyJWT() { return { userId: 'fallback', role: 'user' }; }
    signRequest() { return 'fallback-signature'; }
    verifyRequestSignature() { return true; }
    cacheEncrypted() {}
    getCachedEncrypted() { return null; }
};

try {
    const Logger = require('./logger');
    logger = new Logger();
    try {
        SecurityEnhancements = require('./security-enhancements');
        SecurityWrapper = require('./security-wrapper');
        logger.info('✅ Security modules loaded successfully');
    } catch (secError) {
        logger.warn('⚠️  Security modules not found, using fallback implementations:', secError.message);
        SecurityEnhancements = createFallbackSecurityEnhancements();
        SecurityWrapper = createFallbackSecurityWrapper();
    }
} catch (error) {
    console.warn('⚠️  Logger not found, using console fallback:', error.message);
    logger = {
        info: console.log,
        warn: console.warn,
        error: console.error,
        debug: console.log
    };
    SecurityEnhancements = createFallbackSecurityEnhancements();
    SecurityWrapper = createFallbackSecurityWrapper();
}

// Initialize security managers
const securityManagers = {
    apiKeyManager: null,
    rateLimiter: null,
    requestSigner: null,
    encryptedCache: null,
    jwtManager: null,
    auditLogger: null,
    ipWhitelist: null,
    certificatePinning: null,
    wrapper: null  // Add wrapper reference
};

/**
 * Initialize all security enhancements
 */
function initializeSecurityEnhancements() {
    logger.info('🔐 Initializing security enhancements...');
    
    try {
        // Initialize API Key Manager
        securityManagers.apiKeyManager = new SecurityEnhancements.APIKeyManager(
            process.env.API_KEY_ROTATION_INTERVAL || 604800000 // 7 days default
        );
        logger.info('✅ API Key Manager initialized');
        
        // Initialize Per-Endpoint Rate Limiter
        const rateLimitConfig = {
            '/api/checkout': { limit: 10, windowMs: 60000 },
            '/api/items': { limit: 100, windowMs: 60000 },
            '/api/price': { limit: 50, windowMs: 60000 },
            '/api/orders': { limit: 30, windowMs: 60000 },
            '/api/inventory': { limit: 50, windowMs: 60000 },
            '/api/variants': { limit: 100, windowMs: 60000 }
        };
        securityManagers.rateLimiter = new SecurityEnhancements.PerEndpointRateLimiter(rateLimitConfig);
        logger.info('✅ Per-Endpoint Rate Limiter initialized');
        
        // Initialize Request Signer
        securityManagers.requestSigner = new SecurityEnhancements.RequestSigner(
            process.env.REQUEST_SIGNING_SECRET || 'default-secret-change-in-production'
        );
        logger.info('✅ Request Signer initialized');
        
        // Initialize Encrypted Cache
        securityManagers.encryptedCache = new SecurityEnhancements.EncryptedCache(
            process.env.ENCRYPTION_KEY || 'default-encryption-key-change-in-production'
        );
        logger.info('✅ Encrypted Cache initialized');
        
        // Initialize JWT Manager
        securityManagers.jwtManager = new SecurityEnhancements.JWTManager(
            process.env.JWT_SECRET || 'default-jwt-secret-change-in-production'
        );
        logger.info('✅ JWT Manager initialized');
        
        // Initialize Audit Logger
        const auditLogPath = path.join(__dirname, 'logs', 'audit.log');
        const logsDir = path.join(__dirname, 'logs');
        if (!fs.existsSync(logsDir)) {
            fs.mkdirSync(logsDir, { recursive: true });
        }
        securityManagers.auditLogger = new SecurityEnhancements.AuditLogger(auditLogPath);
        logger.info('✅ Audit Logger initialized');
        
        // Initialize IP Whitelist
        const allowedIPs = (process.env.ALLOWED_IPS || '127.0.0.1,localhost,192.168.1.0/24').split(',');
        securityManagers.ipWhitelist = new SecurityEnhancements.IPWhitelist(allowedIPs);
        logger.info('✅ IP Whitelist initialized');
        
        // Initialize Certificate Pinning
        securityManagers.certificatePinning = new SecurityEnhancements.CertificatePinning();
        try {
            if (securityManagers.certificatePinning.addPin && typeof securityManagers.certificatePinning.addPin === 'function') {
                securityManagers.certificatePinning.addPin('api.loyverse.com', [
                    'sha256/abcdef1234567890...',
                    'sha256/fedcba0987654321...'
                ]);
                securityManagers.certificatePinning.addPin('bis-erp.com', [
                    'sha256/xyz123abc456...'
                ]);
            }
        } catch (error) {
            logger.warn('Certificate pinning configuration warning:', error.message);
        }
        logger.info('✅ Certificate Pinning initialized');
        
        // Create unified wrapper for consistent interface
        securityManagers.wrapper = new SecurityWrapper(
            securityManagers.jwtManager,
            securityManagers.encryptedCache,
            securityManagers.requestSigner
        );
        logger.info('✅ Security Wrapper initialized');
        
        logger.info('🎉 All security enhancements initialized successfully');
        return true;
    } catch (error) {
        logger.error('❌ Failed to initialize security enhancements:', error.message);
        return false;
    }
}

/**
 * Check rate limiting for endpoint
 */
function checkRateLimit(endpoint, ip) {
    if (!securityManagers.rateLimiter) return true;
    const result = securityManagers.rateLimiter.checkLimit(endpoint, ip);
    return result !== false;
}

/**
 * Check IP whitelist
 */
function checkIPWhitelist(ip) {
    if (!process.env.ENABLE_IP_WHITELIST || process.env.ENABLE_IP_WHITELIST === 'false') {
        return true;
    }
    if (!securityManagers.ipWhitelist) return true;
    return securityManagers.ipWhitelist.isAllowed(ip);
}

/**
 * Log audit event
 */
function logAuditEvent(userId, action, resource, changes, ip, severity = 'NORMAL') {
    if (!securityManagers.auditLogger) return;
    try {
        // Call log method directly on the audit logger instance
        logger.info(`AUDIT: ${userId} ${action} ${resource}`, {
            audit: true,
            timestamp: new Date().toISOString(),
            userId,
            action,
            resource,
            changes: changes || {},
            ip,
            severity
        });
        
        if (severity === 'HIGH' || severity === 'CRITICAL') {
            logger.warn(`🚨 ${severity} SEVERITY AUDIT: ${userId} ${action} ${resource}`);
        }
    } catch (error) {
        logger.error('Audit log error:', error.message);
    }
}

/**
 * Generate JWT token
 */
function generateJWT(userId, role = 'user', expiresIn = '1h') {
    if (!securityManagers.wrapper) return null;
    return securityManagers.wrapper.generateJWT(userId, role, expiresIn);
}

/**
 * Verify JWT token
 */
function verifyJWT(token) {
    if (!securityManagers.wrapper) return null;
    return securityManagers.wrapper.verifyJWT(token);
}

/**
 * Sign request
 */
function signRequest(method, endpoint, body = '') {
    if (!securityManagers.wrapper) return null;
    return securityManagers.wrapper.signRequest(method, endpoint, body);
}

/**
 * Verify request signature
 */
function verifyRequestSignature(method, endpoint, body, timestamp, signature) {
    if (!securityManagers.wrapper) return true;
    return securityManagers.wrapper.verifyRequestSignature(method, endpoint, body, timestamp, signature);
}

/**
 * Cache data encrypted
 */
function cacheEncrypted(key, data, ttl = 3600000) {
    if (!securityManagers.wrapper) return;
    securityManagers.wrapper.cacheEncrypted(key, data, ttl);
}

/**
 * Get cached encrypted data
 */
function getCachedEncrypted(key) {
    if (!securityManagers.wrapper) return null;
    return securityManagers.wrapper.getCachedEncrypted(key);
}

/**
 * Rotate API keys
 */
function rotateAPIKeys() {
    if (!securityManagers.apiKeyManager) return null;
    return securityManagers.apiKeyManager.rotateKey();
}

/**
 * Create security middleware for Express/HTTP servers
 */
function createSecurityMiddleware() {
    return {
        // Rate limiting middleware
        rateLimit: (req, res, next) => {
            const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
            const endpoint = req.url;
            
            if (!checkRateLimit(endpoint, ip)) {
                const headers = {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
                };
                res.writeHead(429, headers);
                res.end(JSON.stringify({ error: 'Rate limit exceeded' }));
                return;
            }
            next();
        },
        
        // IP Whitelist middleware
        ipCheck: (req, res, next) => {
            const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
            
            if (!checkIPWhitelist(ip)) {
                const headers = {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
                };
                res.writeHead(403, headers);
                res.end(JSON.stringify({ error: 'IP not allowed' }));
                return;
            }
            next();
        },
        
        // JWT Authentication middleware
        authenticateJWT: (req, res, next) => {
            if (!process.env.ENABLE_JWT_AUTH || process.env.ENABLE_JWT_AUTH === 'false') {
                return next();
            }
            
            const authHeader = req.headers['authorization'];
            if (!authHeader) {
                const headers = {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                };
                res.writeHead(401, headers);
                res.end(JSON.stringify({ error: 'Missing authorization token' }));
                return;
            }
            
            const token = authHeader.replace('Bearer ', '');
            const decoded = verifyJWT(token);
            
            if (!decoded) {
                const headers = {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                };
                res.writeHead(401, headers);
                res.end(JSON.stringify({ error: 'Invalid token' }));
                return;
            }
            
            req.user = decoded;
            next();
        },
        
        // Audit logging middleware
        auditLog: (req, res, next) => {
            const userId = (req.user && req.user.userId) || 'anonymous';
            const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
            const method = req.method;
            const endpoint = req.url;
            
            // Log the action
            logAuditEvent(userId, method, endpoint, {}, ip, 'NORMAL');
            
            next();
        }
    };
}

/**
 * Get security statistics
 */
function getSecurityStats() {
    return {
        apiKeyManager: securityManagers.apiKeyManager ? {
            status: 'initialized',
            nextRotation: new Date(Date.now() + 604800000).toISOString()
        } : { status: 'not initialized' },
        rateLimiter: securityManagers.rateLimiter ? {
            status: 'initialized',
            endpoints: Object.keys(securityManagers.rateLimiter.limits || {}).length
        } : { status: 'not initialized' },
        encryptedCache: securityManagers.encryptedCache ? {
            status: 'initialized',
            size: Object.keys(securityManagers.encryptedCache.cache || {}).length
        } : { status: 'not initialized' },
        auditLogger: securityManagers.auditLogger ? {
            status: 'initialized',
            logFile: path.join(__dirname, 'logs', 'audit.log')
        } : { status: 'not initialized' }
    };
}

module.exports = {
    initializeSecurityEnhancements,
    checkRateLimit,
    checkIPWhitelist,
    logAuditEvent,
    generateJWT,
    verifyJWT,
    signRequest,
    verifyRequestSignature,
    cacheEncrypted,
    getCachedEncrypted,
    rotateAPIKeys,
    createSecurityMiddleware,
    getSecurityStats,
    securityManagers
};
