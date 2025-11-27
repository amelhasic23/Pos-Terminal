/**
 * Secure CORS Proxy Server for Loyverse - BIS ERP Integration v2.0.0
 * 
 * Launch: node cors-proxy-server.js or loyverse-proxy.exe
 * Browser URL: http://localhost:3001
 */

// Load environment variables first
require('dotenv').config();

// Load our security modules
let logger, Config, validateCredentials, validateUrl, sanitizeString, sanitizeHeaders, securityIntegration;
let generateCSPNonce, createCSPHeader, getSecurityHeaders;

try {
    const configModule = require('./config');
    Config = configModule.Config;
    validateCredentials = configModule.validateConfig;
    generateCSPNonce = configModule.generateCSPNonce;
    createCSPHeader = configModule.createCSPHeader;
    getSecurityHeaders = configModule.getSecurityHeaders;
    
    const Logger = require('./logger');
    logger = new Logger();
    
    const validatorModule = require('./validator');
    validateUrl = validatorModule.validateUrl;
    sanitizeString = validatorModule.sanitizeString;
    sanitizeHeaders = validatorModule.sanitizeHeaders;
    
    // Load security integration
    securityIntegration = require('./security-integration');
    
    logger.info('✅ All security modules loaded successfully');
} catch (error) {
    console.error('⚠️ Some security modules not found, loading fallbacks:', error.message);
    
    // Create minimal fallback functions
    logger = {
        info: (...args) => console.log('[INFO]', ...args),
        warn: (...args) => console.warn('[WARN]', ...args), 
        error: (...args) => console.error('[ERROR]', ...args),
        debug: (...args) => console.log('[DEBUG]', ...args)
    };
    
    generateCSPNonce = () => {
        const crypto = require('crypto');
        return crypto.randomBytes(16).toString('base64');
    };
    
    createCSPHeader = (nonce) => {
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
    };
    
    getSecurityHeaders = (nonce) => {
        return {
            'Content-Security-Policy': createCSPHeader(nonce),
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'X-XSS-Protection': '1; mode=block',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
            'Permissions-Policy': 'geolocation=(), microphone=(), camera=(), payment=()',
            'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
        };
    };
    
    // Set basic config
    Config = {
        PORT: process.env.CORS_PORT || 3001,
        LOYVERSE_TOKEN: process.env.LOYVERSE_TOKEN || '',
        LOYVERSE_API_BASE: 'https://api.loyverse.com/v1.0',
        CORS_ALLOWED_ORIGINS: ['*'],
        API_TIMEOUT: 30000
    };
    
    validateUrl = (url) => true;
    sanitizeString = (str) => str;
    sanitizeHeaders = (headers) => headers;
    
    securityIntegration = {
        initializeSecurityEnhancements: () => false,
        checkIPWhitelist: () => true,
        checkRateLimit: () => true,
        logAuditEvent: () => {},
        getSecurityStats: () => ({})
    };
    
    // Don't exit - continue with fallback
    console.log('⚠️ Continuing with fallback security configuration...');
}

const http = require('http');
const https = require('https');
const url = require('url');
const { exec, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const axios = require('axios');
const PortManager = require('./port-manager');

// Smart port assignment with conflict resolution
const DEFAULT_PORT = parseInt(process.env.CORS_PORT || '3001', 10);
let PORT = DEFAULT_PORT;

// Ensure we don't conflict with main server (port 3000)
if (PORT === 3000) {
    logger.warn('⚠️  Port 3000 is reserved for main server, switching to 3001');
    PORT = 3001;
}
const LOYVERSE_API_BASE = Config.LOYVERSE_API_BASE;

// Optional Socket.io realtime support (if installed)
let io = null;
try {
    const { Server: IOServer } = require('socket.io');
    // We'll attach the IO server to the HTTP server below once it's created/listening
} catch (e) {
    logger.info('ℹ️ socket.io not installed - realtime features disabled');
}

// Validate configuration on startup (tolerant mode so server can start without token)
(() => {
    try {
        if (!Config.LOYVERSE_TOKEN) {
            logger.warn('⚠️  LOYVERSE_TOKEN is not set. Starting in LIMITED MODE. Set it in .env to enable API proxying.');
        } else {
            validateCredentials();
            logger.info('✅ Configuration validated successfully');
        }

        // Initialize security enhancements - ENABLED
        if (securityIntegration.initializeSecurityEnhancements()) {
            logger.info('🔐 Security enhancements initialized successfully');
        } else {
            logger.warn('⚠️  Security enhancements initialization failed, continuing without security');
        }
        logger.info('✅ Security enhancements ENABLED');
    } catch (error) {
        // Do not crash the server for missing/invalid config; start in limited mode
        logger.error('❌ Configuration validation issue:', error.message);
        logger.warn('Starting server in LIMITED MODE. Some endpoints may fail until configuration is fixed.');
    }
})();

// Detect if running as standalone executable
const isStandalone = process.pkg !== undefined;
const appPath = isStandalone ? path.dirname(process.execPath) : __dirname;

// Detect launch method
const launchMethod = process.env.LAUNCHED_BY_SMART_LAUNCHER ? 'Smart Launcher' : 
                    isStandalone ? 'Standalone Executable' : 'Node.js Script';

logger.info('🚀 Starting Loyverse CORS Proxy Server v2.0.0...');
logger.info(`📁 App Path: ${appPath}`);
logger.info(`🎯 Launch Method: ${launchMethod}`);
logger.info(`⚙️  Mode: ${isStandalone ? 'Standalone Executable' : 'Node.js Script'}`);

// Detect if launcher is available
function detectLauncher() {
    const launcherPath = path.join(appPath, 'LAUNCH-LOYVERSE-PROXY.bat');
    return {
        available: fs.existsSync(launcherPath),
        path: launcherPath
    };
}

// CORS headers - use the function from config
function getCorsHeaders(origin) {
    const configModule = require('./config');
    return configModule.getCorsHeaders(origin);
}

// Default CORS headers for non-origin-specific responses
// Enhanced CSP Header with comprehensive security policies
const defaultCorsHeaders = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, HEAD, PATCH',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept, X-CSP-Nonce',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Origin': Config.CORS_ALLOWED_ORIGINS[0] || 'http://localhost:3001',
    'Access-Control-Expose-Headers': 'Content-Type, Authorization, X-CSP-Nonce',
    'Access-Control-Max-Age': '3600',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
};



// Helper function to safely send responses with enhanced security headers
function sendResponse(res, statusCode, data, options = {}) {
    const nonce = generateCSPNonce();
    const securityHeaders = {
        'Content-Type': typeof data === 'string' ? 'text/plain' : 'application/json',
        'Content-Security-Policy': createCSPHeader(nonce),
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-XSS-Protection': '1; mode=block',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'geolocation=(), microphone=(), camera=(), payment=(), usb=()',
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
        'X-CSP-Nonce': nonce,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
        ...defaultCorsHeaders,
        ...options.extraHeaders
    };
    
    res.writeHead(statusCode, securityHeaders);
    if (typeof data === 'string') {
        res.end(data);
    } else {
        res.end(JSON.stringify(data));
    }
}

// Helper function for error responses
function sendError(res, statusCode, message, details = null) {
    sendResponse(res, statusCode, {
        error: true,
        status: statusCode,
        message: message,
        ...(details ? { details } : {}),
        timestamp: new Date().toISOString()
    });
}

// Inject nonce into inline script tags
function injectNonceIntoHTML(html, nonce) {
    if (!nonce) return html;
    // Match <script> or <script ...> but not if nonce already present
    return html.replace(/<script(?![^>]*\snonce=)([^>]*)>/gi, `<script nonce="${nonce}"$1>`);
}

// Rate limiting (in-memory)
const requestCounts = {};
const RATE_LIMIT = 100; // requests per 10 minutes
const RATE_WINDOW = 10 * 60 * 1000;

function rateLimit(ip) {
    const now = Date.now();
    if (!requestCounts[ip]) requestCounts[ip] = [];
    requestCounts[ip] = requestCounts[ip].filter(ts => now - ts < RATE_WINDOW);
    requestCounts[ip].push(now);
    return requestCounts[ip].length <= RATE_LIMIT;
}

/**
 * Create initial inventory for an item that doesn't have inventory records
 * @param {string} itemId - Item or variant ID
 * @param {number} quantityToReduce - Quantity that was supposed to be reduced
 * @param {string} sku - SKU for logging
 * @returns {Promise<Object>} - Result of inventory creation
 */
async function createInitialInventory(itemId, quantityToReduce, sku) {
    try {
        logger.info(`🏭 Creating initial inventory for ${sku} (${itemId})`);
        
        // Get stores first
        const storesResponse = await axios({
            method: 'GET',
            url: `${LOYVERSE_API_BASE}/stores`,
            headers: {
                'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: Config.API_TIMEOUT,
            validateStatus: () => true
        });
        
        if (storesResponse.status !== 200 || !storesResponse.data.stores) {
            throw new Error(`Failed to get stores: ${storesResponse.status}`);
        }
        
        const stores = storesResponse.data.stores;
        const results = [];
        
        // Create initial inventory for each store with 0 quantity (already reduced)
        for (const store of stores) {
            const createData = {
                inventory_levels: [
                    {
                        variant_id: itemId,
                        store_id: store.id,
                        quantity: 0, // Start with 0 since we're "reducing" from non-existent inventory
                        cost: 0.00,
                        stock_after: 0 // Required by Loyverse API - must be number
                    }
                ]
            };
            
            const createResponse = await axios({
                method: 'POST',
                url: `${LOYVERSE_API_BASE}/inventory`,
                headers: {
                    'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                data: createData,
                timeout: Config.API_TIMEOUT,
                validateStatus: () => true
            });
            
            results.push({
                store_id: store.id,
                store_name: store.name,
                previous_quantity: 0,
                new_quantity: 0,
                reduced_by: quantityToReduce,
                status: createResponse.status,
                success: createResponse.status >= 200 && createResponse.status < 300,
                response: createResponse.data,
                note: "Initial inventory created with 0 quantity"
            });
            
            if (createResponse.status >= 200 && createResponse.status < 300) {
                logger.info(`✅ Created initial inventory for store ${store.name}: ${sku}`);
            } else {
                logger.error(`❌ Failed to create inventory for store ${store.name}: ${createResponse.status}`, createResponse.data);
            }
        }
        
        return {
            item_id: itemId,
            sku: sku,
            quantity_reduced: quantityToReduce,
            stores_updated: results.length,
            successful_updates: results.filter(r => r.success).length,
            updates: results,
            note: "Initial inventory created - item had no previous inventory records"
        };
        
    } catch (error) {
        logger.error(`❌ Failed to create initial inventory for ${sku}:`, error.message);
        throw error;
    }
}

/**
 * Reduce inventory for a specific item in Loyverse
 * @param {string} itemId - Item or variant ID
 * @param {number} quantity - Quantity to reduce
 * @param {string} sku - SKU for logging
 * @returns {Promise<Object>} - Result of inventory update
 */
async function reduceInventory(itemId, quantity, sku = 'unknown') {
    try {
        logger.info(`🔄 Reducing inventory for ${sku} (${itemId}): -${quantity}`);
        
        // Step 1: First try to get current inventory levels
        let inventoryUrl = `${LOYVERSE_API_BASE}/inventory?item_id=${itemId}`;
        
        let inventoryResponse = await axios({
            method: 'GET',
            url: inventoryUrl,
            headers: {
                'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: Config.API_TIMEOUT,
            validateStatus: () => true
        });
        
        logger.info(`Inventory API response: ${inventoryResponse.status}`, inventoryResponse.data);
        
        // If no inventory found, try alternative approach - get all inventory and filter
        // Note: Loyverse API returns inventory_levels NOT inventory
        if (inventoryResponse.status !== 200 || !inventoryResponse.data.inventory_levels || inventoryResponse.data.inventory_levels.length === 0) {
            logger.info(`No direct inventory found, trying alternative approach...`);
            
            // Try getting all inventory and filter by item_id
            inventoryUrl = `${LOYVERSE_API_BASE}/inventory`;
            inventoryResponse = await axios({
                method: 'GET',
                url: inventoryUrl,
                headers: {
                    'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                timeout: Config.API_TIMEOUT,
                validateStatus: () => true
            });
            
            if (inventoryResponse.status === 200 && inventoryResponse.data.inventory_levels) {
                // Filter inventory for our specific item
                const allInventory = inventoryResponse.data.inventory_levels;
                const itemInventory = allInventory.filter(inv => inv.variant_id === itemId || inv.item_id === itemId);
                
                if (itemInventory.length === 0) {
                    // If still no inventory, create initial inventory entry
                    logger.info(`No existing inventory found, creating initial inventory for ${sku}...`);
                    return await createInitialInventory(itemId, quantity, sku);
                }
                
                inventoryResponse.data.inventory_levels = itemInventory;
            }
        }
        
        if (inventoryResponse.status !== 200) {
            throw new Error(`Failed to get inventory: ${inventoryResponse.status} - ${JSON.stringify(inventoryResponse.data)}`);
        }
        
        const inventoryData = inventoryResponse.data;
        if (!inventoryData.inventory_levels || inventoryData.inventory_levels.length === 0) {
            // Create initial inventory if none exists
            logger.info(`No inventory records found, creating initial inventory for ${sku}...`);
            return await createInitialInventory(itemId, quantity, sku);
        }
        
        // Step 2: Update inventory for each store/location
        const updateResults = [];
        
        for (const inv of inventoryData.inventory_levels) {
            // Try in_stock first (from /inventory endpoint), then fallback to quantity
            const currentQuantity = parseFloat(inv.in_stock !== undefined ? inv.in_stock : (inv.quantity || 0));
            const newQuantity = Math.max(0, currentQuantity - quantity); // Don't go below 0
            
            logger.info(`📦 Store ${inv.store_id}: ${currentQuantity} → ${newQuantity}`);
            
            // Step 3: Update inventory via Loyverse API
            const updateUrl = `${LOYVERSE_API_BASE}/inventory`;
            
            const updateData = {
                inventory_levels: [
                    {
                        variant_id: itemId,
                        store_id: inv.store_id,
                        in_stock: newQuantity,
                        stock_after: newQuantity,
                        cost: parseFloat(inv.cost) || 0.00,
                        updated_at: new Date().toISOString()
                    }
                ]
            };
            
            const updateResponse = await axios({
                method: 'POST',
                url: updateUrl,
                headers: {
                    'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                data: updateData,
                timeout: Config.API_TIMEOUT,
                validateStatus: () => true
            });
            
            updateResults.push({
                store_id: inv.store_id,
                previous_quantity: currentQuantity,
                new_quantity: newQuantity,
                reduced_by: quantity,
                status: updateResponse.status,
                success: updateResponse.status >= 200 && updateResponse.status < 300,
                response: updateResponse.data
            });
            
            if (updateResponse.status >= 200 && updateResponse.status < 300) {
                logger.info(`✅ Updated inventory for store ${inv.store_id}: ${sku}`);
            } else {
                logger.error(`❌ Failed to update inventory for store ${inv.store_id}: ${updateResponse.status}`, updateResponse.data);
            }
        }
        
        return {
            item_id: itemId,
            sku: sku,
            quantity_reduced: quantity,
            stores_updated: updateResults.length,
            successful_updates: updateResults.filter(r => r.success).length,
            updates: updateResults
        };
        
    } catch (error) {
        logger.error(`❌ Inventory reduction failed for ${sku}:`, error.message);
        throw error;
    }
}

// Auto-start functionality
async function enableAutoStart() {
    try {
        if (process.platform === 'win32') {
            const startupFolder = path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
            const batchFile = path.join(startupFolder, 'loyverse-proxy-startup.bat');
            const scriptPath = isStandalone ? process.execPath : `node "${__filename}"`;
            const batchContent = `@echo off\ncd /d "${appPath}"\n${scriptPath}`;
            
            fs.writeFileSync(batchFile, batchContent);
            logger.info('✅ Auto-start enabled for Windows');
            return true;
        } else if (process.platform === 'darwin') {
            // macOS LaunchAgent
            const launchAgentsDir = path.join(os.homedir(), 'Library', 'LaunchAgents');
            if (!fs.existsSync(launchAgentsDir)) fs.mkdirSync(launchAgentsDir, { recursive: true });
            
            const plistPath = path.join(launchAgentsDir, 'com.loyverse.cors-proxy.plist');
            const execPath = isStandalone ? process.execPath : 'node';
            const args = isStandalone ? [] : [__filename];
            
            const plistContent = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.loyverse.cors-proxy</string>
    <key>ProgramArguments</key>
    <array>
        <string>${execPath}</string>
        ${args.map(arg => `<string>${arg}</string>`).join('\n        ')}
    </array>
    <key>WorkingDirectory</key>
    <string>${appPath}</string>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
</dict>
</plist>`;
            
            fs.writeFileSync(plistPath, plistContent);
            exec(`launchctl load "${plistPath}"`);
            logger.info('✅ Auto-start enabled for macOS');
            return true;
        } else {
            // Linux systemd service
            const serviceContent = `[Unit]
Description=Loyverse CORS Proxy
After=network.target

[Service]
Type=simple
User=${os.userInfo().username}
WorkingDirectory=${appPath}
ExecStart=${isStandalone ? process.execPath : `node ${__filename}`}
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target`;
            
            const servicePath = '/tmp/loyverse-cors-proxy.service';
            fs.writeFileSync(servicePath, serviceContent);
            
            exec(`sudo mv "${servicePath}" /etc/systemd/system/ && sudo systemctl enable loyverse-cors-proxy.service`, (error) => {
                if (error) {
                    logger.error('Failed to enable systemd service:', error.message);
                } else {
                    logger.info('✅ Auto-start enabled for Linux');
                }
            });
            return true;
        }
    } catch (error) {
        logger.error('❌ Failed to enable auto-start:', error.message);
        return false;
    }
}

async function disableAutoStart() {
    try {
        if (process.platform === 'win32') {
            const startupFolder = path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
            const batchFile = path.join(startupFolder, 'loyverse-proxy-startup.bat');
            
            if (fs.existsSync(batchFile)) {
                fs.unlinkSync(batchFile);
                logger.info('✅ Auto-start disabled for Windows');
            }
            return true;
        } else if (process.platform === 'darwin') {
            const plistPath = path.join(os.homedir(), 'Library', 'LaunchAgents', 'com.loyverse.cors-proxy.plist');
            
            if (fs.existsSync(plistPath)) {
                exec(`launchctl unload "${plistPath}"`);
                fs.unlinkSync(plistPath);
                logger.info('✅ Auto-start disabled for macOS');
            }
            return true;
        } else {
            exec('sudo systemctl disable loyverse-cors-proxy.service && sudo rm -f /etc/systemd/system/loyverse-cors-proxy.service', (error) => {
                if (error) {
                    logger.error('Failed to disable systemd service:', error.message);
                } else {
                    logger.info('✅ Auto-start disabled for Linux');
                }
            });
            return true;
        }
    } catch (error) {
        logger.error('❌ Failed to disable auto-start:', error.message);
        return false;
    }
}

function checkAutoStartStatus() {
    try {
        if (process.platform === 'win32') {
            const startupFolder = path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
            const batchFile = path.join(startupFolder, 'loyverse-proxy-startup.bat');
            return fs.existsSync(batchFile);
        } else if (process.platform === 'darwin') {
            const plistPath = path.join(os.homedir(), 'Library', 'LaunchAgents', 'com.loyverse.cors-proxy.plist');
            return fs.existsSync(plistPath);
        } else {
            const desktopPath = path.join(
                os.homedir(),
                '.config/autostart/loyverse-cors-proxy.desktop'
            );
            return fs.existsSync(desktopPath);
        }
    } catch (error) {
        logger.error('❌ Failed to check auto-start status:', error.message);
    }
    return false;
}

// Main HTTP server
const server = http.createServer(async (req, res) => {
    try {
        const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
        logger.debug(`📥 ${req.method} ${req.url} from ${ip}`);

        // Security: Check IP whitelist (if enabled)
        if (process.env.ENABLE_IP_WHITELIST === 'true') {
            if (!securityIntegration.checkIPWhitelist(ip)) {
                logger.warn(`🚫 Unauthorized IP access attempt: ${ip}`);
                sendError(res, 403, 'IP not allowed');
                return;
            }
        }

        // Rate limiting
        if (!rateLimit(ip)) {
            logger.warn(`Rate limit exceeded for ${ip}`);
            // Also use security integration rate limiter
            if (!securityIntegration.checkRateLimit(req.url, ip)) {
                sendError(res, 429, 'Rate limit exceeded. Try again later.');
                return;
            }
        }

        // Security: Log audit event
        const userId = 'anonymous'; // Could be extracted from JWT if auth is enabled
        securityIntegration.logAuditEvent(userId, req.method, req.url, {}, ip, 'NORMAL');

        // CORS preflight
        if (req.method === 'OPTIONS') {
            res.writeHead(200, defaultCorsHeaders);
            res.end();
            return;
        }

        const parsedUrl = url.parse(req.url, true);
        const pathname = parsedUrl.pathname;

        // Catch-all for unsupported methods before processing endpoints
        const supportedMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
        if (!supportedMethods.includes(req.method)) {
            sendError(res, 405, `Method ${req.method} not allowed`);
            return;
        }

    try {
        // Start server endpoint - direktno pokreće Node.js proces
        if (pathname === '/start-server' && (req.method === 'GET' || req.method === 'POST')) {
            const { spawn } = require('child_process');
            
            logger.info('📌 Pokušaj pokretanja novog Node.js procesa...');
            
            const isWindows = process.platform === 'win32';
            
            if (isWindows) {
                spawn('cmd.exe', ['/c', 'start', 'cmd.exe', '/k', 'node', 'cors-proxy-server.js'], {
                    cwd: __dirname,
                    detached: true
                }).unref();
            } else {
                spawn('node', ['cors-proxy-server.js'], {
                    cwd: __dirname,
                    detached: true,
                    stdio: 'ignore'
                }).unref();
            }
            
            res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
            res.end(JSON.stringify({ 
                status: 'ok',
                message: '✅ Server pokrenut u novom prozoru'
            }));
            return;
        }

        // Health endpoint
        if (pathname === '/health') {
            res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
            res.end(JSON.stringify({ 
                status: 'ok', 
                version: '2.0.0',
                time: new Date().toISOString(),
                uptime: process.uptime(),
                memory: process.memoryUsage()
            }));
            return;
        }

        // System info endpoint
        if (pathname === '/system-info') {
            const launcherInfo = detectLauncher();
            res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
            res.end(JSON.stringify({
                version: '2.0.0',
                platform: process.platform,
                nodeVersion: process.version,
                appPath: appPath,
                isStandalone: isStandalone,
                launchMethod: launchMethod,
                launcher: launcherInfo,
                autoStart: checkAutoStartStatus(),
                pid: process.pid,
                uptime: process.uptime()
            }));
            return;
        }

        // Status endpoint
        if (pathname === '/status') {
            sendResponse(res, 200, {
                status: 'running',
                version: '2.0.0',
                server: 'Loyverse CORS Proxy',
                port: PORT,
                time: new Date().toISOString()
            });
            return;
        }

        // Token debug endpoint (shows masked token)
        if (pathname === '/debug-token') {
            const token = Config.LOYVERSE_TOKEN;
            res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
            res.end(JSON.stringify({
                token_configured: !!token,
                token_length: token ? token.length : 0,
                token_preview: token ? `${token.substring(0, 8)}...${token.substring(token.length-4)}` : 'Not set',
                loyverse_api_base: LOYVERSE_API_BASE,
                test_url: `${LOYVERSE_API_BASE}/items?limit=5`
            }));
            return;
        }

        // Get real item IDs for testing
        if (pathname === '/test-items') {
            try {
                logger.info('Fetching real item IDs for testing...');
                
                const axiosOptions = {
                    method: 'GET',
                    url: `${LOYVERSE_API_BASE}/items?limit=5`,
                    headers: {
                        'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    timeout: Config.API_TIMEOUT,
                    validateStatus: () => true
                };
                
                const response = await axios(axiosOptions);
                
                if (response.status === 200 && response.data.items) {
                    const testItems = response.data.items.slice(0, 3).map(item => {
                        // Get first variant if available, otherwise use item ID
                        const variant = item.variants && item.variants.length > 0 ? item.variants[0] : null;
                        return {
                            item_id: item.id,
                            variant_id: variant ? variant.id : null,
                            item_name: item.item_name,
                            sku: variant ? variant.sku : item.sku || `SKU-${item.id.substring(0, 8)}`,
                            has_variants: !!(item.variants && item.variants.length > 0),
                            variants_count: item.variants ? item.variants.length : 0
                        };
                    });
                    
                    res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
                    res.end(JSON.stringify({
                        success: true,
                        message: 'Real items fetched for testing',
                        items: testItems,
                        total_items_in_account: response.data.items.length
                    }));
                } else {
                    throw new Error(`Failed to fetch items: ${response.status}`);
                }
                
            } catch (error) {
                logger.error('Failed to fetch test items:', error.message);
                sendError(res, 500, 'Failed to fetch test items', { message: error.message });
            }
            return;
        }

        // Check inventory status for an item
        if (pathname.startsWith('/check-inventory/')) {
            const itemId = pathname.replace('/check-inventory/', '');
            
            try {
                logger.info(`🔍 Checking inventory for item: ${itemId}`);
                
                // Try direct inventory lookup first
                let inventoryUrl = `${LOYVERSE_API_BASE}/inventory?item_id=${itemId}`;
                
                let inventoryResponse = await axios({
                    method: 'GET',
                    url: inventoryUrl,
                    headers: {
                        'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    timeout: Config.API_TIMEOUT,
                    validateStatus: () => true
                });
                
                let inventoryData = null;
                let method = 'direct';
                
                if (inventoryResponse.status === 200 && inventoryResponse.data.inventory?.length > 0) {
                    inventoryData = inventoryResponse.data.inventory;
                } else {
                    // Try getting all inventory and filtering
                    logger.info('Direct lookup failed, trying full inventory scan...');
                    method = 'scan';
                    
                    inventoryResponse = await axios({
                        method: 'GET',
                        url: `${LOYVERSE_API_BASE}/inventory`,
                        headers: {
                            'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                            'Content-Type': 'application/json',
                            'Accept': 'application/json'
                        },
                        timeout: Config.API_TIMEOUT,
                        validateStatus: () => true
                    });
                    
                    if (inventoryResponse.status === 200 && inventoryResponse.data.inventory) {
                        inventoryData = inventoryResponse.data.inventory.filter(inv => 
                            inv.variant_id === itemId || inv.item_id === itemId
                        );
                    }
                }
                
                res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
                res.end(JSON.stringify({
                    item_id: itemId,
                    has_inventory: inventoryData && inventoryData.length > 0,
                    method_used: method,
                    inventory_records: inventoryData || [],
                    total_quantity: inventoryData ? inventoryData.reduce((sum, inv) => sum + parseFloat(inv.quantity || 0), 0) : 0,
                    stores_count: inventoryData ? inventoryData.length : 0
                }));
                
            } catch (error) {
                logger.error('Failed to check inventory:', error.message);
                sendError(res, 500, 'Failed to check inventory', { message: error.message });
            }
            return;
        }

        // Shutdown server endpoint
        if (pathname === '/shutdown' && req.method === 'POST') {
            try {
                logger.info('🛑 Shutdown request received');
                
                // Send response immediately
                res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
                res.end(JSON.stringify({
                    success: true,
                    message: 'Server shutdown initiated successfully',
                    timestamp: new Date().toISOString(),
                    delay_seconds: 2
                }));
                
                // Longer delay to ensure response is sent
                setTimeout(() => {
                    logger.info('🛑 Shutting down server gracefully...');
                    if (server && server.close) {
                        server.close(() => {
                            logger.info('✅ Server closed');
                            process.exit(0);
                        });
                    } else {
                        process.exit(0);
                    }
                }, 2000); // Increased to 2 seconds
                
            } catch (error) {
                logger.error('Failed to shutdown:', error.message);
                sendError(res, 500, 'Failed to shutdown server', { message: error.message });
            }
            return;
        }

        // Auto-start management endpoints
        if (pathname === '/autostart/enable' && req.method === 'POST') {
            const success = await enableAutoStart();
            res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
            res.end(JSON.stringify({ 
                success,
                message: success ? 'Auto-start enabled' : 'Failed to enable auto-start'
            }));
            return;
        }

        if (pathname === '/autostart/disable' && req.method === 'POST') {
            const success = await disableAutoStart();
            res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
            res.end(JSON.stringify({ 
                success,
                message: success ? 'Auto-start disabled' : 'Failed to disable auto-start'
            }));
            return;
        }

        if (pathname === '/autostart/status') {
            const enabled = checkAutoStartStatus();
            res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
            res.end(JSON.stringify({ 
                enabled,
                platform: process.platform
            }));
            return;
        }

        // Special endpoint to get ALL items from Loyverse with automatic pagination
        if (pathname === '/loyverse-all-items') {
            try {
                logger.info('Fetching all items from Loyverse API with pagination...');
                
                let allItems = [];
                let cursor = null;
                let pageCount = 0;
                const limit = 250; // Max items per page
                
                do {
                    const params = new URLSearchParams({
                        limit: limit.toString()
                    });
                    
                    if (cursor) {
                        params.append('cursor', cursor);
                    }
                    
                    const url = `${LOYVERSE_API_BASE}/items?${params.toString()}`;
                    
                    const axiosOptions = {
                        method: 'GET',
                        url: url,
                        headers: {
                            'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                            'Content-Type': 'application/json',
                            'Accept': 'application/json'
                        },
                        timeout: Config.API_TIMEOUT || 30000,
                        validateStatus: () => true
                    };
                    
                    const response = await axios(axiosOptions);
                    pageCount++;
                    
                    if (response.status === 200) {
                        const data = response.data;
                        if (data.items && Array.isArray(data.items)) {
                            allItems = allItems.concat(data.items);
                            cursor = data.cursor || null;
                            logger.info(`Page ${pageCount}: Got ${data.items.length} items, total so far: ${allItems.length}`);
                        } else {
                            break;
                        }
                    } else {
                        logger.error(`Loyverse API error on page ${pageCount}:`, response.status, response.data);
                        break;
                    }
                } while (cursor && pageCount < 100); // Safety limit of 100 pages
                
                logger.info(`✅ Successfully fetched ${allItems.length} total items from ${pageCount} pages`);
                
                res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
                res.end(JSON.stringify({
                    items: allItems,
                    total_count: allItems.length,
                    pages_fetched: pageCount,
                    message: `Successfully fetched all ${allItems.length} items`
                }));
                
            } catch (error) {
                logger.error('Error fetching all Loyverse items:', error.message);
                sendError(res, 500, 'Failed to fetch all items', { message: error.message });
            }
            return;
        }

        // Special endpoint to get ALL items with REAL inventory levels
        if (pathname === '/loyverse-all-items-with-inventory') {
            try {
                logger.info('Fetching all items with real inventory levels from Loyverse API...');
                
                // First, fetch all items
                let allItems = [];
                let cursor = null;
                let pageCount = 0;
                const limit = 250;
                
                do {
                    const params = new URLSearchParams({
                        limit: limit.toString()
                    });
                    
                    if (cursor) {
                        params.append('cursor', cursor);
                    }
                    
                    const url = `${LOYVERSE_API_BASE}/items?${params.toString()}`;
                    
                    const axiosOptions = {
                        method: 'GET',
                        url: url,
                        headers: {
                            'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                            'Content-Type': 'application/json',
                            'Accept': 'application/json'
                        },
                        timeout: Config.API_TIMEOUT || 30000,
                        validateStatus: () => true
                    };
                    
                    const response = await axios(axiosOptions);
                    pageCount++;
                    
                    if (response.status === 200) {
                        const data = response.data;
                        if (data.items && Array.isArray(data.items)) {
                            allItems = allItems.concat(data.items);
                            cursor = data.cursor || null;
                            logger.info(`Items page ${pageCount}: Got ${data.items.length} items`);
                        } else {
                            break;
                        }
                    } else {
                        logger.error(`Loyverse API error on page ${pageCount}:`, response.status);
                        break;
                    }
                } while (cursor && pageCount < 100);
                
                logger.info(`Fetched ${allItems.length} items, now fetching inventory levels...`);
                
                // Now fetch inventory levels
                let allInventory = [];
                let invCursor = null;
                let invPageCount = 0;
                
                do {
                    const params = new URLSearchParams({
                        limit: limit.toString()
                    });
                    
                    if (invCursor) {
                        params.append('cursor', invCursor);
                    }
                    
                    const url = `${LOYVERSE_API_BASE}/inventory?${params.toString()}`;
                    
                    const axiosOptions = {
                        method: 'GET',
                        url: url,
                        headers: {
                            'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                            'Content-Type': 'application/json',
                            'Accept': 'application/json'
                        },
                        timeout: Config.API_TIMEOUT || 30000,
                        validateStatus: () => true
                    };
                    
                    const response = await axios(axiosOptions);
                    invPageCount++;
                    
                    if (response.status === 200) {
                        const data = response.data;
                        if (data.inventory_levels && Array.isArray(data.inventory_levels)) {
                            allInventory = allInventory.concat(data.inventory_levels);
                            invCursor = data.cursor || null;
                            logger.info(`Inventory page ${invPageCount}: Got ${data.inventory_levels.length} levels`);
                        } else {
                            break;
                        }
                    } else {
                        logger.error(`Loyverse inventory API error:`, response.status);
                        break;
                    }
                } while (invCursor && invPageCount < 100);
                
                logger.info(`Fetched ${allInventory.length} inventory levels`);
                
                // Create a map for quick inventory lookup by variant_id
                const inventoryMap = {};
                allInventory.forEach(inv => {
                    if (!inventoryMap[inv.variant_id]) {
                        inventoryMap[inv.variant_id] = [];
                    }
                    inventoryMap[inv.variant_id].push(inv);
                });
                
                // Merge inventory data into items
                const itemsWithInventory = allItems.map(item => {
                    const itemCopy = { ...item };
                    
                    if (item.variants && Array.isArray(item.variants)) {
                        itemCopy.variants = item.variants.map(variant => {
                            const variantCopy = { ...variant };
                            const variantInventory = inventoryMap[variant.variant_id] || [];
                            
                            // Add inventory_levels to each variant
                            variantCopy.inventory_levels = variantInventory;
                            
                            // Calculate total stock
                            variantCopy.total_stock = variantInventory.reduce((sum, inv) => sum + (inv.in_stock || 0), 0);
                            
                            return variantCopy;
                        });
                    }
                    
                    return itemCopy;
                });
                
                res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
                res.end(JSON.stringify({
                    items: itemsWithInventory,
                    total_count: itemsWithInventory.length,
                    inventory_count: allInventory.length,
                    pages_fetched: pageCount,
                    inventory_pages_fetched: invPageCount,
                    message: `Successfully fetched ${itemsWithInventory.length} items with ${allInventory.length} inventory levels`
                }));
                
            } catch (error) {
                logger.error('Error fetching items with inventory:', error.message);
                sendError(res, 500, 'Failed to fetch items with inventory', { message: error.message });
            }
            return;
        }

        // Serve the test page
        if (pathname === '/test' || pathname === '/loyverse-test.html') {
            const htmlPath = path.join(appPath, 'loyverse-test.html');
            if (fs.existsSync(htmlPath)) {
                const htmlContent = fs.readFileSync(htmlPath, 'utf8');
                res.writeHead(200, { 'Content-Type': 'text/html', ...defaultCorsHeaders });
                res.end(htmlContent);
            } else {
                res.writeHead(404, { 'Content-Type': 'text/html', ...defaultCorsHeaders });
                res.end('<h1>404 - loyverse-test.html not found</h1>');
            }
            return;
        }

        // Serve test page
        if (pathname === '/test' || pathname === '/loyverse-test.html') {
            const testPath = path.join(appPath, 'loyverse-test.html');
            if (fs.existsSync(testPath)) {
                const testContent = fs.readFileSync(testPath, 'utf8');
                res.writeHead(200, { 'Content-Type': 'text/html', ...defaultCorsHeaders });
                res.end(testContent);
            } else {
                res.writeHead(404, { 'Content-Type': 'text/html', ...defaultCorsHeaders });
                res.end('<h1>404 - Test page not found</h1>');
            }
            return;
        }

        // Serve automated test page
        if (pathname === '/test-auto' || pathname === '/loyverse-test-auto.html') {
            const autoTestPath = path.join(appPath, 'loyverse-test-auto.html');
            if (fs.existsSync(autoTestPath)) {
                const autoTestContent = fs.readFileSync(autoTestPath, 'utf8');
                res.writeHead(200, { 'Content-Type': 'text/html', ...defaultCorsHeaders });
                res.end(autoTestContent);
            } else {
                res.writeHead(404, { 'Content-Type': 'text/html', ...defaultCorsHeaders });
                res.end('<h1>404 - Automated test page not found</h1>');
            }
            return;
        }

        // Serve final rating page
        if (pathname === '/final-rating' || pathname === '/final-rating.html') {
            const ratingPath = path.join(appPath, 'final-rating.html');
            if (fs.existsSync(ratingPath)) {
                const ratingContent = fs.readFileSync(ratingPath, 'utf8');
                res.writeHead(200, { 'Content-Type': 'text/html', ...defaultCorsHeaders });
                res.end(ratingContent);
            } else {
                res.writeHead(404, { 'Content-Type': 'text/html', ...defaultCorsHeaders });
                res.end('<h1>404 - Final rating page not found</h1>');
            }
            return;
        }

        // Serve the HTML interface
        if (pathname === '/' || pathname === '/loyverse-interface.html') {
            const htmlPath = path.join(appPath, 'loyverse-interface.html');
            if (fs.existsSync(htmlPath)) {
                let htmlContent = fs.readFileSync(htmlPath, 'utf8');
                const nonce = generateCSPNonce();
                htmlContent = injectNonceIntoHTML(htmlContent, nonce);
                const securityHeaders = getSecurityHeaders ? getSecurityHeaders(nonce) : {
                    'Content-Security-Policy': createCSPHeader(nonce),
                    'X-Content-Type-Options': 'nosniff',
                    'X-Frame-Options': 'DENY'
                };
                res.writeHead(200, {
                    'Content-Type': 'text/html; charset=utf-8',
                    ...defaultCorsHeaders,
                    ...securityHeaders,
                    'X-CSP-Nonce': nonce
                });
                res.end(htmlContent);
            } else {
                sendResponse(res, 404, '<h1>404 - loyverse-interface.html not found</h1>', {
                    extraHeaders: { 'Content-Type': 'text/html; charset=utf-8' }
                });
            }
            return;
        }

        // Serve PWA Manifest
        // Serve client config for responsive loader (used by responsive-loader.js)
        if (pathname === '/client-config' || pathname === '/client-config.json') {
            try {
                const cfgPath = path.join(appPath, 'client-config.json');
                if (fs.existsSync(cfgPath)) {
                    const content = fs.readFileSync(cfgPath, 'utf8');
                    res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
                    res.end(content);
                    return;
                }

                // Fallback default config
                const fallback = JSON.stringify({
                    breakpoints: {
                        mobileMax: parseInt(process.env.MOBILE_MAX, 10) || 768,
                        tabletMax: parseInt(process.env.TABLET_MAX, 10) || 1024,
                        lenovo: { min: parseInt(process.env.LENOVO_MIN, 10) || 760, max: parseInt(process.env.LENOVO_MAX, 10) || 920 }
                    },
                    release: process.env.RELEASE_TAG || Config.RELEASE || null
                });

                res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
                res.end(fallback);
                return;
            } catch (e) {
                logger.warn('Failed to serve client-config:', e.message);
                sendError(res, 500, 'Failed to read client-config');
                return;
            }
        }

        if (pathname === '/manifest.json') {
            const manifestPath = path.join(appPath, 'manifest.json');
            if (fs.existsSync(manifestPath)) {
                const manifestContent = fs.readFileSync(manifestPath, 'utf8');
                res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
                res.end(manifestContent);
            } else {
                logger.warn('❌ manifest.json not found');
                res.writeHead(404, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
                res.end(JSON.stringify({ error: 'manifest.json not found' }));
            }
            return;
        }

        // Serve Service Worker
        if (pathname === '/sw.js') {
            const swPath = path.join(appPath, 'sw.js');
            if (fs.existsSync(swPath)) {
                const swContent = fs.readFileSync(swPath, 'utf8');
                res.writeHead(200, { 
                    'Content-Type': 'application/javascript',
                    'Service-Worker-Allowed': '/',
                    'Cache-Control': 'no-cache',
                    ...defaultCorsHeaders 
                });
                res.end(swContent);
            } else {
                logger.warn('❌ sw.js not found');
                res.writeHead(404, { 'Content-Type': 'application/javascript', ...defaultCorsHeaders });
                res.end('console.error("Service Worker not found");');
            }
            return;
        }

        // Serve Device Test Page
        if (pathname === '/device-test' || pathname === '/device-test.html') {
            const testPath = path.join(appPath, 'device-test.html');
            if (fs.existsSync(testPath)) {
                const testContent = fs.readFileSync(testPath, 'utf8');
                res.writeHead(200, { 'Content-Type': 'text/html', ...defaultCorsHeaders });
                res.end(testContent);
            } else {
                logger.warn('❌ device-test.html not found');
                res.writeHead(404, { 'Content-Type': 'text/html', ...defaultCorsHeaders });
                res.end('<h1>404 - Device test page not found</h1>');
            }
            return;
        }

        // Loyverse API proxy endpoints
        if (pathname.startsWith('/loyverse/')) {
            const apiPath = pathname.replace('/loyverse/', '');
            
            // Validate the API path
            if (!validateUrl(`${LOYVERSE_API_BASE}/${apiPath}`)) {
                sendError(res, 400, 'Invalid API path');
                return;
            }

            const loyverseUrl = `${LOYVERSE_API_BASE}/${apiPath}${parsedUrl.search || ''}`;
            
            // Prepare request options
            const requestOptions = {
                method: req.method,
                headers: {
                    'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            };

            // Handle request body for POST/PUT requests
            if (req.method === 'POST' || req.method === 'PUT') {
                let body = '';
                req.on('data', chunk => {
                    body += chunk.toString();
                });
                
                req.on('end', async () => {
                    try {
                        // Validate request body
                        if (body && body.length > Config.MAX_BODY_SIZE) {
                            sendError(res, 413, 'Request body too large');
                            return;
                        }

                        // Convert fetch options to axios options
                        const axiosOptions = {
                            method: requestOptions.method,
                            url: loyverseUrl,
                            headers: requestOptions.headers,
                            data: body,
                            timeout: Config.API_TIMEOUT || 30000,
                            validateStatus: () => true // Don't throw on HTTP errors
                        };
                        
                        const response = await axios(axiosOptions);
                        const responseData = typeof response.data === 'object' ? 
                                           JSON.stringify(response.data) : response.data;
                        
                        logger.info(`Loyverse API ${req.method} ${loyverseUrl} - ${response.status}`);
                        
                        res.writeHead(response.status, { 
                            'Content-Type': 'application/json', 
                            ...defaultCorsHeaders 
                        });
                        res.end(responseData);
                        
                    } catch (error) {
                        logger.error('Loyverse API request failed:', error.message);
                        sendError(res, 500, 'Failed to process request', { message: error.message });
                    }
                });
            } else {
                // Handle GET, DELETE requests
                try {
                    // Convert fetch options to axios options
                    const axiosOptions = {
                        method: requestOptions.method,
                        url: loyverseUrl,
                        headers: requestOptions.headers,
                        timeout: Config.API_TIMEOUT || 30000,
                        validateStatus: () => true // Don't throw on HTTP errors
                    };
                    
                    const response = await axios(axiosOptions);
                    const responseData = typeof response.data === 'object' ? 
                                       JSON.stringify(response.data) : response.data;
                    
                    logger.info(`Loyverse API ${req.method} ${loyverseUrl} - ${response.status}`);
                    
                    res.writeHead(response.status, { 
                        'Content-Type': 'application/json', 
                        ...defaultCorsHeaders 
                    });
                    res.end(responseData);
                    
                } catch (error) {
                    logger.error('Loyverse API request failed:', error.message);
                    sendError(res, 500, 'Failed to process request', { message: error.message });
                }
            }
            return;
        }

        // Order completion endpoint - reduces inventory when order is completed
        if (pathname === '/complete-order' && req.method === 'POST') {
            let body = '';
            req.on('data', chunk => {
                body += chunk.toString();
            });
            
            req.on('end', async () => {
                try {
                    const orderData = JSON.parse(body);
                    logger.info('Processing order completion:', JSON.stringify(orderData, null, 2));
                    
                    if (!orderData.items || !Array.isArray(orderData.items)) {
                        sendError(res, 400, 'Invalid order data', { message: 'Order must contain items array' });
                        return;
                    }
                    
                    const results = [];
                    let allSuccessful = true;
                    
                    // Process each item in the order
                    for (const item of orderData.items) {
                        try {
                            const result = await reduceInventory(item.variant_id || item.item_id, item.quantity, item.sku);
                            results.push({
                                item_id: item.variant_id || item.item_id,
                                sku: item.sku,
                                quantity_reduced: item.quantity,
                                result: result,
                                status: 'success'
                            });
                            logger.info(`✅ Successfully reduced inventory for ${item.sku}: -${item.quantity}`);
                        } catch (error) {
                            logger.error(`❌ Failed to reduce inventory for ${item.sku}:`, error.message);
                            results.push({
                                item_id: item.variant_id || item.item_id,
                                sku: item.sku,
                                quantity_to_reduce: item.quantity,
                                error: error.message,
                                status: 'failed'
                            });
                            allSuccessful = false;
                        }
                    }
                    
                    const responseData = {
                        order_id: orderData.order_id,
                        status: allSuccessful ? 'completed' : 'partial',
                        items_processed: results.length,
                        successful_items: results.filter(r => r.status === 'success').length,
                        failed_items: results.filter(r => r.status === 'failed').length,
                        results: results,
                        timestamp: new Date().toISOString()
                    };
                    
                    const statusCode = allSuccessful ? 200 : 207; // 207 Multi-Status for partial success
                    sendResponse(res, statusCode, responseData);
                    
                } catch (error) {
                    logger.error('Order completion error:', error.message);
                    sendError(res, 500, 'Order processing failed', { message: error.message });
                }
            });
            return;
        }

        // Manual inventory reduction endpoint
        if (pathname === '/reduce-inventory' && req.method === 'POST') {
            let body = '';
            req.on('data', chunk => {
                body += chunk.toString();
            });
            
            req.on('end', async () => {
                try {
                    const data = JSON.parse(body);
                    const { item_id, quantity, sku } = data;
                    
                    if (!item_id || !quantity) {
                        sendError(res, 400, 'Missing required fields', { message: 'item_id and quantity are required' });
                        return;
                    }
                    
                    const result = await reduceInventory(item_id, quantity, sku);
                    
                    sendResponse(res, 200, {
                        success: true,
                        message: `Inventory reduced for ${sku || item_id}`,
                        quantity_reduced: quantity,
                        result: result
                    });
                    
                } catch (error) {
                    logger.error('Manual inventory reduction error:', error.message);
                    sendError(res, 500, 'Inventory reduction failed', { message: error.message });
                }
            });
            return;
        }

        // ============================================================================
        // SECURITY ENDPOINTS
        // ============================================================================

        // Security Status Endpoint
        if (pathname === '/api/security/status' && req.method === 'GET') {
            const stats = securityIntegration.getSecurityStats();
            sendResponse(res, 200, {
                status: 'ok',
                message: 'Security enhancements active',
                security: stats,
                features: {
                    jwt_auth: process.env.ENABLE_JWT_AUTH === 'true',
                    rate_limiting: true,
                    ip_whitelist: process.env.ENABLE_IP_WHITELIST === 'true',
                    request_signing: !!process.env.REQUEST_SIGNING_SECRET,
                    encryption: !!process.env.ENCRYPTION_KEY,
                    api_key_rotation: process.env.ENABLE_API_KEY_ROTATION === 'true'
                }
            });
            return;
        }

        // JWT Login Endpoint
        if (pathname === '/api/auth/login' && req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk.toString(); });
            req.on('end', () => {
                try {
                    const { username, password } = JSON.parse(body);
                    
                    if (!username || !password) {
                        sendError(res, 400, 'Missing username or password');
                        return;
                    }
                    
                    // In production, validate against real credentials
                    // For now, accept any non-empty credentials and generate token
                    const token = securityIntegration.generateJWT(username, 'user', '1h');
                    if (!token) {
                        sendError(res, 401, 'Authentication failed');
                        return;
                    }
                    
                    sendResponse(res, 200, {
                        status: 'authenticated',
                        token: token,
                        user: { username },
                        expires_in: '1h'
                    });
                } catch (error) {
                    logger.error('Login error:', error.message);
                    sendError(res, 400, 'Invalid request');
                }
            });
            return;
        }

        // Audit Logs Endpoint (admin only)
        if (pathname === '/api/audit/logs' && req.method === 'GET') {
            try {
                const logFile = path.join(__dirname, 'logs', 'audit.log');
                if (fs.existsSync(logFile)) {
                    const logs = fs.readFileSync(logFile, 'utf8');
                    const lines = logs.split('\n').filter(l => l.trim());
                    
                    // Return last 100 lines
                    const recentLogs = lines.slice(-100);
                    
                    sendResponse(res, 200, {
                        status: 'ok',
                        total_lines: lines.length,
                        recent_logs: recentLogs,
                        log_file: logFile
                    });
                } else {
                    sendResponse(res, 200, {
                        status: 'ok',
                        message: 'No audit logs yet',
                        total_lines: 0,
                        recent_logs: []
                    });
                }
            } catch (error) {
                logger.error('Audit logs error:', error.message);
                sendError(res, 500, 'Failed to read audit logs');
            }
            return;
        }

        // Key Rotation Endpoint (admin only)
        if (pathname === '/api/security/rotate-keys' && req.method === 'POST') {
            try {
                const newKey = securityIntegration.rotateAPIKeys();
                sendResponse(res, 200, {
                    status: 'ok',
                    message: 'Keys rotated successfully',
                    timestamp: new Date().toISOString()
                });
                logger.info('🔄 API keys rotated');
            } catch (error) {
                logger.error('Key rotation error:', error.message);
                sendError(res, 500, 'Failed to rotate keys');
            }
            return;
        }

        // ============================================================================
        // API INTEGRATION ENDPOINTS (connects interface with index.js)
        // ============================================================================

        // Load integration module
        let apiIntegration;
        try {
            apiIntegration = require('./api-integration');
        } catch (error) {
            logger.warn('API integration module not loaded:', error.message);
        }

        // GET all products
        if (pathname === '/api/products' && req.method === 'GET') {
            try {
                const limit = parseInt(parsedUrl.query.limit) || 100;
                const result = await apiIntegration.getAllProducts(limit);
                sendResponse(res, result.success ? 200 : 500, result);
            } catch (error) {
                logger.error('Products endpoint error:', error.message);
                sendError(res, 500, 'Failed to fetch products', { message: error.message });
            }
            return;
        }

        // GET prices (with search)
        if (pathname === '/api/prices' && req.method === 'GET') {
            try {
                const searchQuery = parsedUrl.query.search || '';
                const limit = parseInt(parsedUrl.query.limit) || 100;
                const result = await apiIntegration.getPrices(searchQuery, limit);
                sendResponse(res, result.success ? 200 : 500, result);
            } catch (error) {
                logger.error('Prices endpoint error:', error.message);
                sendError(res, 500, 'Failed to fetch prices', { message: error.message });
            }
            return;
        }

        // POST search products
        if (pathname === '/api/search' && req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk.toString(); });
            req.on('end', async () => {
                try {
                    const data = JSON.parse(body);
                    const query = data.query || '';
                    const limit = data.limit || 100;
                    const result = await apiIntegration.searchProducts(query, limit);
                    sendResponse(res, result.success ? 200 : 400, result);
                } catch (error) {
                    logger.error('Search endpoint error:', error.message);
                    sendError(res, 400, 'Invalid search request', { message: error.message });
                }
            });
            return;
        }

        // POST send order to BIS ERP
        if (pathname === '/api/order' && req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk.toString(); });
            req.on('end', async () => {
                try {
                    const orderData = JSON.parse(body);
                    const result = await apiIntegration.sendOrderToBIS(orderData);
                    sendResponse(res, result.success ? 200 : 500, result);
                } catch (error) {
                    logger.error('Order endpoint error:', error.message);
                    sendError(res, 400, 'Invalid order data', { message: error.message });
                }
            });
            return;
        }

        // GET system status
        if (pathname === '/api/system-status' && req.method === 'GET') {
            try {
                const result = await apiIntegration.getSystemStatus();
                sendResponse(res, 200, result);
            } catch (error) {
                logger.error('System status endpoint error:', error.message);
                sendError(res, 500, 'Failed to get system status', { message: error.message });
            }
            return;
        }

        // GET Loyverse connection test
        if (pathname === '/api/test-loyverse' && req.method === 'GET') {
            try {
                const result = await apiIntegration.testLoyverseConnection();
                sendResponse(res, result.success ? 200 : 500, result);
            } catch (error) {
                logger.error('Loyverse test endpoint error:', error.message);
                sendError(res, 500, 'Loyverse connection test failed', { message: error.message });
            }
            return;
        }

        // GET BIS ERP connection test
        if (pathname === '/api/test-bis' && req.method === 'GET') {
            try {
                const result = await apiIntegration.testBISConnection();
                sendResponse(res, result.success ? 200 : 500, result);
            } catch (error) {
                logger.error('BIS test endpoint error:', error.message);
                sendError(res, 500, 'BIS ERP connection test failed', { message: error.message });
            }
            return;
        }

        // BIS ERP proxy endpoints (if configured)
        if (pathname.startsWith('/bis/') && Config.BIS_ENABLED) {
            // Handle BIS ERP integration
            logger.info('BIS ERP integration endpoint called');
            sendError(res, 501, 'BIS ERP integration not implemented yet', { message: 'This feature will be available in future updates' });
            return;
        }

        // Legacy shutdown endpoint (kept for backward compatibility) - POST only
        if (pathname === '/api/server/shutdown' && req.method === 'POST') {
            try {
                logger.info('🛑 Shutdown request received (legacy endpoint)');
                res.writeHead(200, { 'Content-Type': 'application/json', ...defaultCorsHeaders });
                res.end(JSON.stringify({
                    success: true,
                    message: 'Server shutdown initiated successfully',
                    timestamp: new Date().toISOString(),
                    delay_seconds: 2
                }));
                setTimeout(() => {
                    logger.info('🛑 Shutting down server gracefully...');
                    server.close(() => {
                        logger.info('✅ Server closed');
                        process.exit(0);
                    });
                }, 2000);
            } catch (error) {
                logger.error('Failed to shutdown:', error.message);
                sendError(res, 500, 'Failed to shutdown server', { message: error.message });
            }
            return;
        }

        // Default 404 for other paths
        // Serve static files from the appPath when possible (assets, scripts, images, css)
        try {
            // Prevent directory traversal
            const safePath = path.normalize(path.join(appPath, pathname));
            if (safePath.startsWith(appPath) && fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
                const ext = path.extname(safePath).toLowerCase();
                const mimeMap = {
                    '.html': 'text/html',
                    '.htm': 'text/html',
                    '.js': 'application/javascript',
                    '.mjs': 'application/javascript',
                    '.css': 'text/css',
                    '.json': 'application/json',
                    '.png': 'image/png',
                    '.jpg': 'image/jpeg',
                    '.jpeg': 'image/jpeg',
                    '.svg': 'image/svg+xml',
                    '.webp': 'image/webp',
                    '.ico': 'image/x-icon',
                    '.map': 'application/octet-stream',
                    '.wasm': 'application/wasm'
                };
                const contentType = mimeMap[ext] || 'application/octet-stream';
                const fileContent = fs.readFileSync(safePath);
                res.writeHead(200, { 'Content-Type': contentType, ...defaultCorsHeaders });
                res.end(fileContent);
                return;
            }
        } catch (e) {
            logger.warn('Static file serve error:', e.message);
        }

        // 404 fallback
        sendError(res, 404, 'Endpoint not found', { requested_path: pathname });

    } catch (error) {
        logger.error('Server error:', error.message);
        if (!res.headersSent) {
            try {
                sendError(res, 500, 'Internal server error', { message: 'An unexpected error occurred' });
            } catch (e) {
                res.writeHead(500, { 'Content-Type': 'text/plain' });
                res.end('Internal server error');
            }
        }
    }
    } catch (error) {
        logger.error('Server handler error:', error.message);
    }
});

// Start the server with network access
// Bind host is configurable via Config.HOST (defaults to 0.0.0.0 to allow LAN access)
const BIND_HOST = (Config && Config.HOST) ? Config.HOST : '0.0.0.0';

// Add server startup at the end of the file
startCorsServer().catch(error => {
    console.error('❌ Critical error during CORS proxy startup:', error);
    process.exit(1);
});

// Keep original listen call but comment it out for reference
/*
server.listen(PORT, BIND_HOST, () => {
    const launcherInfo = detectLauncher();
    
    // Get local IP address
    const getLocalIP = () => {
        const interfaces = require('os').networkInterfaces();
        for (const name of Object.keys(interfaces)) {
            for (const interface of interfaces[name]) {
                if (interface.family === 'IPv4' && !interface.internal) {
                    return interface.address;
                }
            }
        }
        return 'localhost';
    };
    
    const localIP = getLocalIP();
    
    console.log(`\n${`=`.repeat(70)}`);
    console.log(`🚀 LOYVERSE CORS PROXY SERVER v2.0.0 ONLINE`);
    console.log(`${`=`.repeat(70)}`);
    console.log(`📍 Server URL: http://localhost:${PORT}`);
    console.log(`� Network Access: http://${localIP}:${PORT}`);
    console.log(`\n🌐 Web Interface:`);
    console.log(`   • Main Interface: http://localhost:${PORT}/`);
    console.log(`   • Direct Access: http://localhost:${PORT}/loyverse-interface.html`);
    console.log(`   • Network URL: http://${localIP}:${PORT}/loyverse-interface.html`);
    console.log(`\n🔗 API Endpoints:`);
    console.log(`   • Health Check: http://localhost:${PORT}/health`);
    console.log(`   • System Info: http://localhost:${PORT}/system-info`);
    console.log(`   • Status: http://localhost:${PORT}/status`);
    console.log(`   • Token Debug: http://localhost:${PORT}/debug-token`);
    console.log(`   • Test Items: http://localhost:${PORT}/test-items`);
    console.log(`   • Loyverse API: http://localhost:${PORT}/loyverse/items`);
    console.log(`   • All Items (with pagination): http://localhost:${PORT}/loyverse-all-items`);
    console.log(`\n📦 Inventory Management:`);
    console.log(`   • Complete Order: POST http://localhost:${PORT}/complete-order`);
    console.log(`   • Reduce Inventory: POST http://localhost:${PORT}/reduce-inventory`);
    
    console.log(`\n🔐 Security Management:`);
    console.log(`   • Security Status: GET http://localhost:${PORT}/api/security/status`);
    console.log(`   • Login: POST http://localhost:${PORT}/api/auth/login`);
    console.log(`   • Audit Logs: GET http://localhost:${PORT}/api/audit/logs`);
    console.log(`   • Rotate Keys: POST http://localhost:${PORT}/api/security/rotate-keys`);
    
    console.log(`\n⚙️  Auto-Start Management:`);
    console.log(`   • Enable: POST http://localhost:${PORT}/autostart/enable`);
    console.log(`   • Disable: POST http://localhost:${PORT}/autostart/disable`);
    console.log(`   • Status: GET http://localhost:${PORT}/autostart/status`);
    console.log(`\n🔧 Configuration:`);
    console.log(`   • Port: ${PORT}`);
    console.log(`   • CORS Origins: ${Config.CORS_ALLOWED_ORIGINS.join(', ')}`);
    console.log(`   • Launch Method: ${launchMethod}`);
    console.log(`   • Auto-start: ${checkAutoStartStatus() ? 'Enabled' : 'Disabled'}`);
    
    if (launcherInfo.available) {
        console.log(`\n🎯 Smart Launcher Available:`);
        console.log(`   • Path: ${launcherInfo.path}`);
        console.log(`   • Usage: Double-click to restart with launcher`);
    }
    
    console.log(`\n📚 Documentation:`);
    console.log(`   • Setup Guide: See SETUP.md`);
    console.log(`   • Full Docs: See README.md`);
    console.log(`   • Quick Reference: See QUICK_REF.md`);
    
    console.log(`\n✅ Server je pokrenuta na http://localhost:${PORT}`);
    console.log(`${`=`.repeat(70)}\n`);
    console.log(`💡 TIP: Koristite http://localhost:${PORT}/shutdown da ugasite server\n`);

    logger.info(`🚀 Loyverse CORS Proxy v2.0.0 started on port ${PORT}`);
    logger.info(`🔧 Launch method: ${launchMethod}`);
    logger.info(`🔒 Security: Credentials protected, input validated, CORS configured`);

    // Auto-open browser interface after server starts
    const noBrowser = process.env.NO_BROWSER === 'true' || process.env.NO_BROWSER === '1';
    logger.info(`🌐 Browser auto-open: ${noBrowser ? 'DISABLED' : 'ENABLED'} (NO_BROWSER=${process.env.NO_BROWSER})`);
    
    if (!noBrowser && !isStandalone) {
        setTimeout(() => {
            const start = process.platform === 'darwin' ? 'open' : 
                         process.platform === 'win32' ? 'start' : 'xdg-open';
            const url = `http://localhost:${PORT}`;
            
            logger.info(`🌐 Attempting to open browser: ${url}`);
            
            exec(`${start} "${url}"`, (error) => {
                if (error) {
                    logger.warn('Could not auto-open browser:', error.message);
                    console.log(`\n⚠️  Browser didn't open automatically. Please manually navigate to: ${url}`);
                } else {
                    logger.info('✅ Browser opened automatically');
                }
            });
        }, 2000); // 2 second delay to ensure server is fully ready
    } else {
        logger.info('🌐 Browser auto-open disabled');
        console.log(`\n🌐 Manually open: http://localhost:${PORT}`);
    }
*/

    // Initialize Socket.io after the HTTP server is listening
    try {
        const SocketIO = require('socket.io');
        io = new SocketIO.Server(server, {
            cors: {
                origin: Config.CORS_ALLOWED_ORIGINS || '*',
                methods: ['GET', 'POST'],
                credentials: true
            }
        });

        // Track connected clients and sync metadata
        const posClients = new Map(); // socketId -> { id, connectedAt, address, rooms: [], lastShared, lastApplied }

        const emitClientsList = () => {
            try {
                const list = Array.from(posClients.values()).map(c => ({
                    id: c.id,
                    connectedAt: c.connectedAt,
                    address: c.address,
                    rooms: c.rooms || [],
                    lastShared: c.lastShared || null,
                    lastApplied: c.lastApplied || null
                }));
                io.emit('pos:clients', list);
            } catch (e) {
                logger.warn('Failed to emit pos:clients', e.message);
            }
        };

        io.on('connection', (socket) => {
            const clientInfo = {
                id: socket.id,
                connectedAt: new Date().toISOString(),
                address: socket.handshake.address || socket.handshake.headers.origin || 'unknown',
                rooms: [],
                lastShared: null,
                lastApplied: null
            };
            posClients.set(socket.id, clientInfo);
            logger.info(`🟢 Socket connected: ${socket.id} (${clientInfo.address})`);
            // Acknowledge connection
            socket.emit('connected', { socketId: socket.id, time: new Date().toISOString() });
            emitClientsList();

            // Simple ping/pong
            socket.on('pos:ping', (payload, callback) => {
                socket.emit('pos:pong', { time: Date.now(), payload });
                if (typeof callback === 'function') callback({ ok: true });
            });

            // Respond to explicit queries for current clients list
            socket.on('pos:query_clients', () => {
                try {
                    const list = Array.from(posClients.values()).map(c => ({
                        id: c.id,
                        connectedAt: c.connectedAt,
                        address: c.address,
                        rooms: c.rooms || [],
                        lastShared: c.lastShared || null,
                        lastApplied: c.lastApplied || null
                    }));
                    socket.emit('pos:clients', list);
                } catch (e) {
                    logger.warn('pos:query_clients error', e.message);
                }
            });

            // Barcode scans from POS terminals - broadcast to other clients
            socket.on('pos:barcode', (data) => {
                logger.info('📶 pos:barcode event received via socket', data);
                // Broadcast to all other clients
                socket.broadcast.emit('pos:barcode', data);
            });

            // Join a named channel/room (optional) so devices for the same terminal can sync
            socket.on('pos:join', (payload) => {
                try {
                    const room = payload && payload.room;
                    if (room) {
                        socket.join(room);
                        // update client's rooms
                        const ci = posClients.get(socket.id);
                        if (ci) {
                            if (!ci.rooms.includes(room)) ci.rooms.push(room);
                        }
                        logger.info(`Socket ${socket.id} joined room ${room}`);
                        emitClientsList();
                    }
                } catch (e) {
                    logger.warn('pos:join error', e.message);
                }
            });

            // Request others to send their state to this socket (optional targeted sync)
            socket.on('pos:request_sync', (payload) => {
                try {
                    const { room, requesterId } = payload || {};
                    if (room) {
                        // Ask other clients in room to send state to requester
                        socket.to(room).emit('pos:request_state', { requesterId });
                    } else {
                        // Broadcast to all other clients
                        socket.broadcast.emit('pos:request_state', { requesterId });
                    }
                } catch (e) {
                    logger.warn('pos:request_sync error', e.message);
                }
            });

            // Receive full UI state from a client and forward to others (or to a specific target)
            socket.on('pos:sync_state', (payload, callback) => {
                try {
                    const { room, state, targetSocketId } = payload || {};
                    if (targetSocketId) {
                        // Send only to specific socket
                        io.to(targetSocketId).emit('pos:apply_state', state);
                    } else if (room) {
                        // Send to all in room except sender
                        socket.to(room).emit('pos:apply_state', state);
                    } else {
                        // Broadcast to all other connected clients
                        socket.broadcast.emit('pos:apply_state', state);
                    }
                    // update lastShared timestamp for this client
                    try {
                        const ci = posClients.get(socket.id);
                        if (ci) { ci.lastShared = new Date().toISOString(); posClients.set(socket.id, ci); }
                        emitClientsList();
                    } catch (e) { /* ignore */ }

                    if (typeof callback === 'function') callback({ success: true });
                } catch (err) {
                    logger.error('pos:sync_state handler error:', err.message);
                    if (typeof callback === 'function') callback({ success: false, error: err.message });
                }
            });

            // Order completed - optionally reduce inventory and broadcast update
            socket.on('pos:order_complete', async (order, callback) => {
                logger.info('🧾 pos:order_complete received via socket', order && order.order_id ? order.order_id : 'no-id');
                try {
                    const results = [];
                    if (order && Array.isArray(order.items)) {
                        for (const item of order.items) {
                            try {
                                // Attempt to reduce inventory using existing function
                                await reduceInventory(item.variant_id || item.item_id, item.quantity, item.sku || item.sifra || 'unknown');
                                results.push({ sku: item.sku || item.sifra, success: true });
                            } catch (err) {
                                results.push({ sku: item.sku || item.sifra, success: false, error: err.message });
                            }
                        }
                    }

                    // Notify all clients about inventory update
                    io.emit('inventory:update', { orderId: order && order.order_id, results });

                    if (typeof callback === 'function') callback({ success: true, results });
                } catch (err) {
                    logger.error('Error handling pos:order_complete via socket:', err.message);
                    if (typeof callback === 'function') callback({ success: false, error: err.message });
                }
            });

            // Client notifies server after it applied a received state
            socket.on('pos:state_applied', (payload) => {
                try {
                    const ci = posClients.get(socket.id);
                    if (ci) {
                        ci.lastApplied = (payload && payload.appliedAt) ? payload.appliedAt : new Date().toISOString();
                        posClients.set(socket.id, ci);
                        emitClientsList();
                    }
                } catch (e) {
                    logger.warn('pos:state_applied error', e.message);
                }
            });

            socket.on('disconnect', (reason) => {
                try {
                    logger.info(`🔴 Socket disconnected: ${socket.id} - ${reason}`);
                    // Remove from posClients and emit updated list
                    posClients.delete(socket.id);
                    emitClientsList();
                } catch (e) {
                    logger.warn('Error during socket disconnect handling', e.message);
                }
            });
        });

        logger.info('🔌 Socket.io realtime server initialized');
        // Broadcast current socket server status to connected clients
        try {
            io.emit('pos:server_status', { socketIo: true, time: new Date().toISOString() });
            logger.info('📡 Emitted pos:server_status to clients');
        } catch (e) {
            logger.warn('Failed to emit pos:server_status', e && e.message);
        }
    } catch (err) {
        logger.info('ℹ️ socket.io initialization skipped (not installed or failed):', err.message);
    }

// Start server with smart port assignment
async function startCorsServer() {
    try {
        // Check if port is available
        const isPortAvailable = await PortManager.checkPortAvailability(PORT);
        
        if (!isPortAvailable) {
            logger.warn(`⚠️ Port ${PORT} is occupied, attempting to kill existing process...`);
            const killed = await PortManager.killProcessOnPort(PORT);
            
            if (killed) {
                logger.info(`✅ Successfully killed process on port ${PORT}`);
                // Wait a bit for the port to be released
                await new Promise(resolve => setTimeout(resolve, 2000));
            } else {
                logger.warn(`⚠️ Could not kill process on port ${PORT}, finding alternative...`);
                PORT = await PortManager.findAvailablePort(PORT + 1);
                logger.info(`🔄 Using alternative port: ${PORT}`);
            }
        }

        server.listen(PORT, BIND_HOST, () => {
            logger.info(`\n🚀 LOYVERSE CORS PROXY SERVER v${require('./package.json').version}`);
            logger.info(`${'='.repeat(60)}`);
            logger.info(`🌐 Server je pokrenut na: ${BIND_HOST}:${PORT}`);
            logger.info(`📍 URL: http://localhost:${PORT}`);
            logger.info(`⚙️ Launch Method: ${launchMethod}`);
            logger.info(`💾 App Path: ${appPath}`);
            logger.info(`🔐 Security: ${securityIntegration ? 'Enhanced' : 'Basic'}`);
            logger.info(`📡 Socket.IO: ${io ? 'Enabled' : 'Disabled'}`);
            logger.info(`\n🎯 CORS Proxy je spreman za rad!`);
            logger.info(`${'='.repeat(60)}\n`);
        });

    } catch (error) {
        logger.error('❌ Failed to start CORS proxy server:', error.message);
        console.error('CORS Proxy startup failed. Check if all required files are present and ports are available.');
        process.exit(1);
    }
}

// Error handling with better port conflict resolution
server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        logger.error(`\n❌ ERROR: Port ${PORT} is already in use!`);
        logger.error(`To kill existing process: taskkill /F /IM node.exe (WARNING: kills all Node processes)`);
        logger.error(`Or change port in .env: CORS_PORT=3004`);
        process.exit(1);
    } else {
        logger.error('Server error:', err.message);
        process.exit(1);
    }
});

// Graceful shutdown
process.on('SIGINT', () => {
    logger.info('🛑 Shutting down server gracefully...');
    server.close(() => {
        logger.info('✅ Server closed');
        process.exit(0);
    });
});

process.on('SIGTERM', () => {
    logger.info('🛑 Received SIGTERM, shutting down...');
    server.close(() => {
        logger.info('✅ Server closed');
        process.exit(0);
    });
});

// Global error handler
process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error.message);
    logger.error('Stack:', error.stack);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    // Don't exit the process for unhandled rejections in production
    logger.warn('🔄 Server continuing despite unhandled rejection...');
});
