/**
 * Configuration Module
 */

const Config = {
    // Server Configuration
    PORT: parseInt(process.env.PORT || '3001', 10),
    HOST: process.env.HOST || '0.0.0.0',
    
    // Loyverse Configuration
    LOYVERSE_API: process.env.LOYVERSE_API || 'https://api.loyverse.com/v1.0',
    LOYVERSE_API_BASE: process.env.LOYVERSE_API || 'https://api.loyverse.com/v1.0',
    LOYVERSE_TOKEN: process.env.LOYVERSE_TOKEN || 'd35608e47e1047dfabb0a23e34cf3252',

    // BIS ERP Configuration
    BIS_API: process.env.BIS_API_URL || 'https://www.bis-erp.com/WSBIS_WEB/awws/internetProdaja',
    BIS_ZALIHE_URL: process.env.BIS_ZALIHE_URL || 'https://www.bis-erp.com/WSBIS_WEB/awws/zalihe',
    BIS_USER: process.env.BIS_USER || '',
    BIS_PASS: process.env.BIS_PASSWORD || '',
    BIS_FIRMA: process.env.BIS_FIRMA || '',

    // Logging Configuration
    LOG_LEVEL: process.env.LOG_LEVEL || 'info',

    // API Configuration
    TIMEOUT: parseInt(process.env.API_TIMEOUT || '5000', 10),
    RETRY_ATTEMPTS: parseInt(process.env.RETRY_ATTEMPTS || '3', 10),
    
    // Security
    CORS_ALLOWED_ORIGINS: (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3001,http://127.0.0.1:3001,http://192.168.1.*:3001,http://10.0.0.*:3001,*').split(','),
    RATE_LIMIT_REQUESTS: parseInt(process.env.RATE_LIMIT_REQUESTS || '100', 10),
    RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '600000', 10)
};

/**
 * Mask credentials for logging
 */
function maskCredentials(obj) {
    const masked = { ...obj };
    if (masked.LOYVERSE_TOKEN) {
        masked.LOYVERSE_TOKEN = masked.LOYVERSE_TOKEN.substring(0, 10) + '***';
    }
    if (masked.BIS_PASS) {
        masked.BIS_PASS = '***';
    }
    return masked;
}

/**
 * Get CORS headers for specific origin
 */
function getCorsHeaders(origin) {
    // Check for wildcard patterns
    const isAllowed = Config.CORS_ALLOWED_ORIGINS.includes(origin) || 
                     Config.CORS_ALLOWED_ORIGINS.includes('*') ||
                     Config.CORS_ALLOWED_ORIGINS.some(allowed => {
                         if (allowed.includes('*')) {
                             const pattern = allowed.replace(/\*/g, '.*');
                             return new RegExp(`^${pattern}$`).test(origin);
                         }
                         return false;
                     });
    
    return {
        'Access-Control-Allow-Origin': isAllowed ? (origin || '*') : Config.CORS_ALLOWED_ORIGINS[0],
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, HEAD, PATCH',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Expose-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '3600'
    };
}

/**
 * Validate configuration
 * BIS credentials are OPTIONAL - only Loyverse token is required
 */
function validateConfig() {
    // Only Loyverse token is absolutely required
    if (!Config.LOYVERSE_TOKEN) {
        throw new Error('LOYVERSE_TOKEN is required. Please set it in .env file.');
    }
    
    // BIS integration is optional
    if (Config.BIS_USER && !Config.BIS_PASS) {
        throw new Error('BIS_PASS is required if BIS_USER is configured');
    }
    if (Config.BIS_PASS && !Config.BIS_USER) {
        throw new Error('BIS_USER is required if BIS_PASS is configured');
    }
    
    return true;
}

/**
 * Generate CSP nonce for inline scripts and styles
 */
function generateCSPNonce() {
    const crypto = require('crypto');
    return crypto.randomBytes(16).toString('base64');
}

/**
 * Create Content Security Policy header
 */
function createCSPHeader(nonce = null) {
    const policies = [
        "default-src 'self'",
        `script-src 'self' ${nonce ? `'nonce-${nonce}'` : ''} 'unsafe-eval' 'sha256-IviyPhb3r03xjuHlR7bC1bdvF0lIC8Eaxt+hzWrKhyk=' https://cdn.socket.io https://cdnjs.cloudflare.com https://unpkg.com`,
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        "connect-src 'self' ws: wss: https: http: https://api.loyverse.com https://www.bis-erp.com",
        "manifest-src 'self'",
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "upgrade-insecure-requests"
    ];
    return policies.join('; ');
}

/**
 * Get security headers for responses
 */
function getSecurityHeaders(nonce = null) {
    return {
        'Content-Security-Policy': createCSPHeader(nonce),
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY', 
        'X-XSS-Protection': '1; mode=block',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'geolocation=(), microphone=(), camera=(), payment=()',
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
    };
}

module.exports = {
    Config,
    maskCredentials,
    validateConfig,
    getCorsHeaders,
    generateCSPNonce,
    createCSPHeader,
    getSecurityHeaders
};
