const express = require('express');
const cors = require('cors');
const path = require('path');
const os = require('os');
const http = require('http');
const https = require('https');
const socketIo = require('socket.io');
const { spawn, exec } = require('child_process');
const axios = require('axios');
const fs = require('fs');
const url = require('url');
const PortManager = require('./port-manager');

// Load environment variables
require('dotenv').config();

// Load security and config modules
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
    
    securityIntegration = require('./security-integration');
    
    logger.info('✅ All security modules loaded successfully');
} catch (error) {
    console.error('⚠️ Some security modules not found, starting with basic functionality:', error.message);
    // Create fallback logger and config
    logger = {
        info: (...args) => console.log('[INFO]', ...args),
        warn: (...args) => console.warn('[WARN]', ...args), 
        error: (...args) => console.error('[ERROR]', ...args),
        debug: (...args) => console.log('[DEBUG]', ...args)
    };
    
    // Fallback CSP functions
    generateCSPNonce = () => {
        const crypto = require('crypto');
        return crypto.randomBytes(16).toString('base64');
    };
    
    createCSPHeader = (nonce) => {
        const policies = [
            "default-src 'self'",
            // Transitional: keep unsafe-inline until inline handlers refactored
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
            'Referrer-Policy': 'strict-origin-when-cross-origin'
        };
    };
    
    Config = {
        PORT: process.env.PORT || 3000,
        LOYVERSE_TOKEN: process.env.LOYVERSE_TOKEN,
        LOYVERSE_API_BASE: 'https://api.loyverse.com/v1.0',
        CORS_ALLOWED_ORIGINS: ['*'],
        API_TIMEOUT: 30000,
        MAX_BODY_SIZE: 1024 * 1024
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
    
    logger.warn('⚠️ Using fallback security configuration');
}

const app = express();

// Smart port assignment
const DEFAULT_PORT = parseInt(process.env.PORT || '3000', 10);
let serverPort = DEFAULT_PORT;

// CORS proxy configuration
const LOYVERSE_API_BASE = Config?.LOYVERSE_API_BASE || 'https://api.loyverse.com/v1.0';

const defaultCorsHeaders = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, HEAD, PATCH',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept, X-CSP-Nonce',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'Content-Type, Authorization, X-CSP-Nonce',
    'Access-Control-Max-Age': '3600',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(), microphone=(), camera=()'
};

// Rate limiting (in-memory)
const requestCounts = {};
const RATE_LIMIT = 100;
const RATE_WINDOW = 10 * 60 * 1000;

function rateLimit(ip) {
    const now = Date.now();
    if (!requestCounts[ip]) requestCounts[ip] = [];
    requestCounts[ip] = requestCounts[ip].filter(ts => now - ts < RATE_WINDOW);
    requestCounts[ip].push(now);
    return requestCounts[ip].length <= RATE_LIMIT;
}

// Helper functions for responses with enhanced security headers
function sendResponse(res, statusCode, data, options = {}) {
    const nonce = generateCSPNonce();
    const headers = {
        'Content-Type': typeof data === 'string' ? 'text/plain' : 'application/json',
        'Content-Security-Policy': createCSPHeader(nonce),
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-XSS-Protection': '1; mode=block',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
        'X-CSP-Nonce': nonce,
        ...defaultCorsHeaders,
        ...options.extraHeaders
    };
    res.writeHead(statusCode, headers);
    if (typeof data === 'string') {
        res.end(data);
    } else {
        res.end(JSON.stringify(data));
    }
}

function sendError(res, statusCode, message, details = null) {
    const errorResponse = {
        error: true,
        status: statusCode,
        message: sanitizeString ? sanitizeString(message) : message,
        ...(details ? { details: sanitizeString ? sanitizeString(JSON.stringify(details)) : details } : {}),
        timestamp: new Date().toISOString(),
        requestId: generateCSPNonce() // Use as request ID
    };
    sendResponse(res, statusCode, errorResponse, {
        extraHeaders: {
            'X-Error-Type': statusCode >= 500 ? 'server' : 'client'
        }
    });
}

// Enable CORS for all origins (enhanced with proxy support)
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'HEAD', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    credentials: true
}));

// Middleware za JSON (increased limit for proxy)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Add no-cache headers for all assets
app.use('/assets', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
});

// Add CSP middleware for all routes
app.use((req, res, next) => {
    const nonce = generateCSPNonce();
    const securityHeaders = getSecurityHeaders ? getSecurityHeaders(nonce) : {
        'Content-Security-Policy': createCSPHeader(nonce),
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-XSS-Protection': '1; mode=block',
        'Referrer-Policy': 'strict-origin-when-cross-origin'
    };
    
    // Set security headers
    Object.entries(securityHeaders).forEach(([header, value]) => {
        res.setHeader(header, value);
    });
    
    // Add nonce to request for template rendering
    req.cspNonce = nonce;
    next();
});

// Helper to inject nonce attributes into inline scripts
function injectNonceIntoHTML(html, nonce) {
    if (!nonce) return html;
    // Match <script> or <script ...> but not if nonce already present
    return html.replace(/<script(?![^>]*\snonce=)([^>]*)>/gi, `<script nonce="${nonce}"$1>`);
}

// Serve static files from the project root so the UI is available at /
app.use(express.static(path.join(__dirname)));

// Serve Socket.IO client library
app.get('/socket.io/socket.io.js', (req, res) => {
    try {
        const socketIOPath = path.join(__dirname, 'node_modules', 'socket.io', 'client-dist', 'socket.io.js');
        if (fs.existsSync(socketIOPath)) {
            res.setHeader('Content-Type', 'application/javascript');
            res.sendFile(socketIOPath);
        } else {
            // Fallback: redirect to CDN
            res.redirect('https://cdn.socket.io/4.8.0/socket.io.min.js');
        }
    } catch (error) {
        logger.error('Error serving Socket.IO client:', error.message);
        res.redirect('https://cdn.socket.io/4.8.0/socket.io.min.js');
    }
});

// Inventory management functions
async function reduceInventory(itemId, quantity, sku = 'unknown') {
    try {
        if (!Config.LOYVERSE_TOKEN) {
            throw new Error('LOYVERSE_TOKEN not configured');
        }
        
        logger.info(`🔄 Reducing inventory for ${sku} (${itemId}): -${quantity}`);
        
        // Get current inventory levels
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
        
        if (inventoryResponse.status !== 200) {
            throw new Error(`Failed to get inventory: ${inventoryResponse.status}`);
        }
        
        const inventoryData = inventoryResponse.data;
        if (!inventoryData.inventory_levels || inventoryData.inventory_levels.length === 0) {
            logger.warn(`No inventory records found for ${sku}, skipping reduction`);
            return { item_id: itemId, sku: sku, message: 'No inventory records found' };
        }
        
        // Update inventory for each store/location
        const updateResults = [];
        
        for (const inv of inventoryData.inventory_levels) {
            const currentQuantity = parseFloat(inv.in_stock !== undefined ? inv.in_stock : (inv.quantity || 0));
            const newQuantity = Math.max(0, currentQuantity - quantity);
            
            logger.info(`📦 Store ${inv.store_id}: ${currentQuantity} → ${newQuantity}`);
            
            const updateData = {
                inventory_levels: [{
                    variant_id: itemId,
                    store_id: inv.store_id,
                    in_stock: newQuantity,
                    stock_after: newQuantity,
                    cost: parseFloat(inv.cost) || 0.00,
                    updated_at: new Date().toISOString()
                }]
            };
            
            const updateResponse = await axios({
                method: 'POST',
                url: `${LOYVERSE_API_BASE}/inventory`,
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
                success: updateResponse.status >= 200 && updateResponse.status < 300
            });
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

// Fallback route for root to ensure the main interface loads
app.get('/', (req, res) => {
    const filePath = path.join(__dirname, 'loyverse-interface.html');
    try {
        let html = fs.readFileSync(filePath, 'utf8');
        html = injectNonceIntoHTML(html, req.cspNonce);
        
        // Add cache-busting version to all asset files AND inline styles
        const version = Date.now();
        html = html.replace(/src="assets\/([\w-]+\.js)"/g, `src="assets/$1?v=${version}"`);
        
        // Add version comment in HTML to force reload
        html = html.replace('<head>', `<head><!-- v${version} -->`);
        
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.setHeader('Last-Modified', new Date().toUTCString());
        res.setHeader('ETag', `"${version}"`);
        res.send(html);
    } catch (e) {
        res.status(500).send('<h1>500 - Failed to load interface</h1>');
    }
});

// Explicit route for loyverse-interface.html
app.get('/loyverse-interface.html', (req, res) => {
    const htmlPath = path.join(__dirname, 'loyverse-interface.html');
    if (!fs.existsSync(htmlPath)) {
        res.status(404).send('<h1>404 - loyverse-interface.html not found</h1><p>Expected path: ' + htmlPath + '</p>');
        return;
    }
    try {
        let html = fs.readFileSync(htmlPath, 'utf8');
        html = injectNonceIntoHTML(html, req.cspNonce);
        
        // Add cache-busting version to all asset files AND inline styles
        const version = Date.now();
        html = html.replace(/src="assets\/([\w-]+\.js)"/g, `src="assets/$1?v=${version}"`);
        
        // Add version comment in HTML to force reload
        html = html.replace('<head>', `<head><!-- v${version} -->`);
        
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.setHeader('Last-Modified', new Date().toUTCString());
        res.setHeader('ETag', `"${version}"`);
        res.send(html);
    } catch (e) {
        res.status(500).send('<h1>500 - Error rendering interface</h1>');
    }
});

// Serve other HTML files
app.get('/*.html', (req, res) => {
    const fileName = req.params[0] + '.html';
    const filePath = path.join(__dirname, fileName);
    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).send('<h1>404 - File not found</h1><p>File: ' + fileName + '</p>');
    }
});

// Expose client configuration for breakpoint thresholds so clients can adapt when server starts
app.get('/client-config', (req, res) => {
    const lenovoMin = parseInt(process.env.LENOVO_MIN, 10) || 760;
    const lenovoMax = parseInt(process.env.LENOVO_MAX, 10) || 920;
    const config = {
        breakpoints: {
            mobileMax: parseInt(process.env.MOBILE_MAX, 10) || 768,
            tabletMax: parseInt(process.env.TABLET_MAX, 10) || 1024,
            lenovo: { min: lenovoMin, max: lenovoMax }
        },
        release: process.env.RELEASE_TAG || null
    };
    res.json(config);
});

// API endpoint za Socket.IO server status
app.get('/api/status', (req, res) => {
    const interfaces = os.networkInterfaces();
    const addresses = [];
    Object.keys(interfaces).forEach(name => {
        interfaces[name].forEach(net => {
            const family = typeof net.family === 'string' ? net.family : (net.family === 4 ? 'IPv4' : 'IPv6');
            if (family === 'IPv4' && !net.internal) {
                addresses.push(net.address);
            }
        });
    });
    
    res.json({
        status: 'online',
        timestamp: new Date().toISOString(),
        networkAddresses: addresses,
        connectedClients: io.engine.clientsCount || 0,
        socketSupport: true,
        corsProxy: true,
        loyverseToken: !!Config.LOYVERSE_TOKEN,
        version: '2.1.0'
    });
});

// Status endpoint (alias for /api/status)
app.get('/status', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Health check endpoint for compatibility
app.get('/health', (req, res) => {
    sendResponse(res, 200, { 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        version: '2.1.0',
        features: ['socket.io', 'cors-proxy', 'loyverse-api'],
        uptime: process.uptime()
    });
});

// Debug endpoint to list available files
app.get('/debug/files', (req, res) => {
    try {
        const files = fs.readdirSync(__dirname).filter(file => file.endsWith('.html'));
        const fileInfo = files.map(file => ({
            name: file,
            exists: fs.existsSync(path.join(__dirname, file)),
            path: path.join(__dirname, file),
            url: `http://localhost:${PORT}/${file}`
        }));
        
        res.json({
            directory: __dirname,
            htmlFiles: fileInfo,
            totalFiles: files.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Loyverse API proxy endpoints
app.all('/loyverse/*', async (req, res) => {
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    
    // Rate limiting
    if (!rateLimit(ip)) {
        logger.warn(`Rate limit exceeded for ${ip}`);
        return res.status(429).json({ error: true, message: 'Rate limit exceeded. Try again later.' });
    }
    
    const apiPath = req.path.replace('/loyverse/', '');
    const loyverseUrl = `${LOYVERSE_API_BASE}/${apiPath}${req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : ''}`;
    
    console.log(`📡 Loyverse proxy request: ${req.method} ${loyverseUrl}`);
    console.log(`🔑 Token status: ${Config.LOYVERSE_TOKEN ? 'SET (length: ' + Config.LOYVERSE_TOKEN.length + ')' : 'NOT SET'}`);
    
    try {
        if (!Config.LOYVERSE_TOKEN) {
            console.error('❌ Token not configured!');
            return res.status(401).json({ error: true, message: 'LOYVERSE_TOKEN not configured' });
        }
        
        // Validate the API path
        // Temporarily disabled for debugging
        // if (validateUrl && !validateUrl(loyverseUrl)) {
        //     sendError(res, 400, 'Invalid API path');
        //     return;
        // }
        
        logger.info(`🔄 Proxying ${req.method} ${loyverseUrl}`);
        console.log('Creating axios options...');
        
        const axiosOptions = {
            method: req.method,
            url: loyverseUrl,
            headers: {
                'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: Config.API_TIMEOUT || 30000,
            validateStatus: () => true
        };
        
        // Add request body for POST/PUT requests
        if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
            axiosOptions.data = req.body;
        }
        
        console.log('Making axios request...');
        const response = await axios(axiosOptions);
        console.log(`Got response: ${response.status}`);
        console.log(`Response data type: ${typeof response.data}`);
        if (response.status >= 400) {
            console.error('❌ Loyverse API error response:', JSON.stringify(response.data));
        }
        
        // Forward response - use Express API only, no mixing with res.writeHead
        Object.keys(defaultCorsHeaders).forEach(key => {
            res.setHeader(key, defaultCorsHeaders[key]);
        });
        res.status(response.status).json(response.data);
        
        logger.info(`✅ Loyverse API ${req.method} ${loyverseUrl} - ${response.status}`);
        
    } catch (error) {
        logger.error('Loyverse API request failed:', error.message);
        console.error('❌ Full error:', error);
        res.status(500).json({ 
            error: true,
            message: 'Failed to process Loyverse API request',
            details: error.message
        });
    }
});

// Order completion endpoint - reduces inventory when order is completed
app.post('/complete-order', async (req, res) => {
    try {
        const orderData = req.body;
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

// Manual inventory reduction endpoint
app.post('/reduce-inventory', async (req, res) => {
    try {
        const { item_id, quantity, sku } = req.body;
        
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

// Get all items with pagination
app.get('/loyverse-all-items', async (req, res) => {
    try {
        if (!Config.LOYVERSE_TOKEN) {
            sendError(res, 401, 'LOYVERSE_TOKEN not configured');
            return;
        }
        
        logger.info('Fetching all items from Loyverse API with pagination...');
        
        let allItems = [];
        let cursor = null;
        let pageCount = 0;
        const limit = 250;
        
        do {
            const params = new URLSearchParams({ limit: limit.toString() });
            if (cursor) params.append('cursor', cursor);
            
            const url = `${LOYVERSE_API_BASE}/items?${params.toString()}`;
            
            const response = await axios({
                method: 'GET',
                url: url,
                headers: {
                    'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                timeout: Config.API_TIMEOUT || 30000,
                validateStatus: () => true
            });
            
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
        } while (cursor && pageCount < 100);
        
        logger.info(`✅ Successfully fetched ${allItems.length} total items from ${pageCount} pages`);
        
        sendResponse(res, 200, {
            items: allItems,
            total_count: allItems.length,
            pages_fetched: pageCount,
            message: `Successfully fetched all ${allItems.length} items`
        });
        
    } catch (error) {
        logger.error('Error fetching all Loyverse items:', error.message);
        sendError(res, 500, 'Failed to fetch all items', { message: error.message });
    }
});

const PORT = process.env.PORT || 3000;
// Allow overriding the host to bind to via environment variable.
// Default to 0.0.0.0 so the server is reachable from other devices on the network.
const HOST = process.env.HOST || '0.0.0.0';

// Kreiraj HTTP server za Socket.IO
const server = http.createServer(app);

// Inicijalizuj Socket.IO
const io = socketIo(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

// Objekt za čuvanje aktivnih sesija
const activeSessions = {};

// Lightweight registry for POS realtime clients (for UI sync)
const posClients = {}; // { [socketId]: { id, name, rooms: string[], lastShared?:number, lastApplied?:number } }

function getSocketRooms(socket) {
    try {
        // socket.rooms is a Set in socket.io v4; first entry is socket.id
        const rooms = Array.from(socket.rooms || []).filter(r => r !== socket.id);
        return rooms;
    } catch { return []; }
}

function emitClients(toSocket /* optional */) {
    const payload = {};
    Object.keys(posClients).forEach(id => {
        const { name, rooms, lastShared, lastApplied } = posClients[id];
        payload[id] = { name, rooms, lastShared, lastApplied };
    });
    if (toSocket) toSocket.emit('pos:clients', payload);
    else io.emit('pos:clients', payload);
}

// Socket.IO event handleri
io.on('connection', (socket) => {
    console.log(`🔌 Novi klijent povezan: ${socket.id}`);
    // Init POS client meta
    posClients[socket.id] = {
        id: socket.id,
        name: `Client-${socket.id.slice(-4)}`,
        rooms: getSocketRooms(socket),
        lastShared: null,
        lastApplied: null
    };
    // Let client know realtime is alive
    socket.emit('pos:server_status', { time: Date.now() });
    // Provide current clients snapshot on connect
    emitClients(socket);
    
    // Spremi sesiju
    socket.emit('session-id', { id: socket.id });
    
    // Kada se klijent registrira kao POS terminal
    socket.on('register-terminal', (data) => {
        activeSessions[socket.id] = {
            id: socket.id,
            type: 'terminal',
            name: data.name || 'POS Terminal',
            timestamp: new Date(),
            address: socket.handshake.address
        };
        
        console.log(`📱 POS Terminal registriran: ${data.name}`);
        
        // Notify all clients o novoj konekciji
        io.emit('terminal-registered', activeSessions[socket.id]);
        socket.emit('registration-success', {
            message: 'POS Terminal uspješno registriran',
            terminalId: socket.id
        });
    });
    
    // Kada se klijent registrira kao prikazivač (display/viewer)
    socket.on('register-display', (data) => {
        activeSessions[socket.id] = {
            id: socket.id,
            type: 'display',
            name: data.name || 'Prikazivač',
            timestamp: new Date(),
            address: socket.handshake.address
        };
        
        console.log(`📺 Prikazivač registriran: ${data.name}`);
        
        // Notify all clients o novoj konekciji
        io.emit('display-registered', activeSessions[socket.id]);
        socket.emit('registration-success', {
            message: 'Prikazivač uspješno registriran',
            displayId: socket.id
        });
    });
    
    // Sinkronizacija podataka između uređaja
    socket.on('sync-data', (data) => {
        console.log(`🔄 Sinkronizacija podataka od: ${socket.id}`);
        
        // Proslijedi sve klijente osim pošiljaoca
        socket.broadcast.emit('data-update', {
            from: socket.id,
            data: data,
            timestamp: new Date()
        });
    });
    
    // Slanje poruka
    socket.on('send-message', (data) => {
        console.log(`💬 Poruka od ${socket.id}: ${data.message}`);
        
        io.emit('message-received', {
            from: socket.id,
            message: data.message,
            timestamp: new Date()
        });
    });
    
    // Sinkronizacija redoslijeda (orders)
    socket.on('order-update', (data) => {
        console.log(`🛒 Ažuriranje redoslijeda: ${data.orderId}`);
        
        // Proslijedi svim klijentima
        io.emit('order-changed', {
            orderId: data.orderId,
            order: data.order,
            from: socket.id,
            timestamp: new Date()
        });
    });
    
    // Sinkronizacija inventara
    socket.on('inventory-update', (data) => {
        console.log(`📦 Ažuriranje inventara: ${data.productId}`);
        const payload = {
            productId: data.productId,
            quantity: data.quantity,
            from: socket.id,
            timestamp: new Date()
        };
        io.emit('inventory-changed', payload);
        // Mirror to new event name expected by POS UI
        io.emit('inventory:update', payload);
    });
    
    // Zahtjev za sve aktivne sesije
    socket.on('get-sessions', () => {
        socket.emit('sessions-list', {
            sessions: activeSessions,
            count: Object.keys(activeSessions).length
        });
    });
    
    // Zahtjev za jedan terminal
    socket.on('get-terminal-data', () => {
        io.emit('request-terminal-data', { from: socket.id });
    });
    
    // Slanje screen slike (za display)
    socket.on('screen-capture', (data) => {
        socket.broadcast.emit('screen-update', {
            from: socket.id,
            image: data.image,
            timestamp: new Date()
        });
    });
    
    // Prijenos notifikacija
    socket.on('notification', (data) => {
        io.emit('show-notification', {
            from: socket.id,
            type: data.type,
            title: data.title,
            message: data.message,
            timestamp: new Date()
        });
    });
    
    // Konekcija keša/cache
    socket.on('update-cache', (data) => {
        socket.broadcast.emit('cache-updated', {
            from: socket.id,
            key: data.key,
            value: data.value,
            timestamp: new Date()
        });
    });
    
    // Odjava klijenta
    socket.on('disconnect', () => {
        const session = activeSessions[socket.id];
        console.log(`❌ Klijent odspojen: ${socket.id}`);
        
        if (session) {
            delete activeSessions[socket.id];
            io.emit('client-disconnected', {
                id: socket.id,
                type: session.type,
                name: session.name
            });
        }
        // Remove from POS realtime registry
        if (posClients[socket.id]) {
            delete posClients[socket.id];
            emitClients();
        }
    });
    
    // Error handling
    socket.on('error', (error) => {
        console.error(`🔴 Socket greška od ${socket.id}:`, error);
    });

    // =============================
    // POS Realtime events ("pos:*")
    // =============================
    socket.on('pos:hello', (data = {}) => {
        try {
            const name = data.name || data.client || posClients[socket.id]?.name || `Client-${socket.id.slice(-4)}`;
            const deviceInfo = {
                id: socket.id,
                name,
                rooms: getSocketRooms(socket),
                connectedAt: new Date().toISOString(),
                address: socket.handshake.address,
                userAgent: data.userAgent || 'Unknown',
                isMobile: data.isMobile || false,
                hostname: data.hostname || 'Unknown'
            };
            
            posClients[socket.id] = {
                ...(posClients[socket.id] || {}),
                ...deviceInfo
            };
            
            console.log(`📱 POS Client connected: ${name} from ${deviceInfo.hostname} (${deviceInfo.isMobile ? 'Mobile' : 'Desktop'})`);
            
            socket.emit('connected', { 
                ok: true, 
                id: socket.id, 
                name,
                clients: Object.values(posClients)
            });
            emitClients();
        } catch (e) {
            console.error('Error in pos:hello:', e);
        }
    });

    socket.on('pos:join', ({ room } = {}) => {
        if (!room || typeof room !== 'string') return;
        socket.join(room);
        posClients[socket.id] = {
            ...(posClients[socket.id] || {}),
            rooms: getSocketRooms(socket)
        };
        emitClients();
    });

    // Share current UI/application state to peers
    socket.on('pos:sync_state', ({ state } = {}, ack) => {
        try {
            if (posClients[socket.id]) {
                posClients[socket.id].lastShared = Date.now();
            }
            
            const rooms = getSocketRooms(socket);
            const clientInfo = posClients[socket.id] || {};
            
            console.log(`📤 State sync from ${clientInfo.name} (${clientInfo.hostname || 'Unknown'})`);
            console.log(`📊 Syncing to ${rooms.length ? rooms.length + ' rooms' : 'all clients'}`);
            
            // Enhanced state with metadata
            const enhancedState = {
                ...state,
                syncMetadata: {
                    sharedBy: socket.id,
                    sharedAt: new Date().toISOString(),
                    sharedFrom: clientInfo.hostname || 'Unknown',
                    isMobile: clientInfo.isMobile || false
                }
            };
            
            if (rooms.length) {
                rooms.forEach(r => {
                    socket.to(r).emit('pos:apply_state', enhancedState);
                    console.log(`📡 Synced to room: ${r}`);
                });
            } else {
                socket.broadcast.emit('pos:apply_state', enhancedState);
                console.log(`📡 Synced to all clients (${Object.keys(posClients).length - 1} devices)`);
            }
            
            if (typeof ack === 'function') ack({ 
                success: true, 
                syncedTo: rooms.length || Object.keys(posClients).length - 1
            });
            emitClients();
        } catch (e) {
            console.error('Error in pos:sync_state:', e);
            if (typeof ack === 'function') ack({ success: false, error: e?.message });
        }
    });

    // Request peers to send their state back to this requester
    socket.on('pos:request_sync', ({ requesterId } = {}, ack) => {
        try {
            const targetId = requesterId || socket.id;
            const rooms = getSocketRooms(socket);
            const payload = { requesterId: targetId };
            if (rooms.length) rooms.forEach(r => socket.to(r).emit('pos:request_state', payload));
            else socket.broadcast.emit('pos:request_state', payload);
            if (typeof ack === 'function') ack({ success: true });
        } catch (e) {
            if (typeof ack === 'function') ack({ success: false, error: e?.message });
        }
    });

    // Client responded with a state to apply; server routes to intended requester or broadcasts
    socket.on('pos:apply_state', ({ requesterId, state } = {}) => {
        try {
            if (posClients[socket.id]) posClients[socket.id].lastShared = Date.now();
            if (requesterId) {
                io.to(requesterId).emit('pos:apply_state', state);
                // Mark that requester received an apply (approximate)
                if (posClients[requesterId]) posClients[requesterId].lastApplied = Date.now();
            } else {
                socket.broadcast.emit('pos:apply_state', state);
            }
            emitClients();
        } catch { /* ignore */ }
    });

    // Provide current clients list to requester
    socket.on('pos:query_clients', () => emitClients(socket));

    // Optional: proxy barcode events to all listeners
    socket.on('pos:barcode', (data) => {
        socket.broadcast.emit('pos:barcode', data);
    });
});

// Server start endpoint to trigger START-SERVER-WITH-BROWSER.bat
app.post('/start-server', (req, res) => {
    try {
        const batPath = path.join(__dirname, 'START-SERVER-WITH-BROWSER.bat');
        console.log('🚀 Triggering server startup via:', batPath);
        
        // Execute the batch file
        exec(`"${batPath}"`, { cwd: __dirname }, (error, stdout, stderr) => {
            if (error) {
                console.error('Batch file execution error:', error);
                return;
            }
            if (stdout) console.log('Batch stdout:', stdout);
            if (stderr) console.log('Batch stderr:', stderr);
        });
        
        res.json({ 
            success: true, 
            message: 'Server startup triggered',
            batFile: 'START-SERVER-WITH-BROWSER.bat'
        });
    } catch (error) {
        console.error('Start server endpoint error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Shutdown endpoint - gracefully stop the server
app.post('/shutdown', (req, res) => {
    try {
        sendResponse(res, 200, { 
            success: true, 
            message: 'Server shutdown initiated',
            timestamp: new Date().toISOString()
        });
        
        // Give client time to receive response before shutting down
        setTimeout(() => {
            console.log('\n🛑 SHUTDOWN: Closing server gracefully...');
            logger.info('🛑 Server shutdown requested');
            process.exit(0);
        }, 500);
    } catch (error) {
        sendError(res, 500, 'Failed to shutdown server', error.message);
    }
});

// Legacy shutdown endpoint for compatibility
app.post('/api/server/shutdown', (req, res) => {
    try {
        sendResponse(res, 200, { 
            success: true, 
            message: 'Server shutdown initiated',
            timestamp: new Date().toISOString()
        });
        
        // Give client time to receive response before shutting down
        setTimeout(() => {
            console.log('\n🛑 SHUTDOWN: Closing server gracefully...');
            logger.info('🛑 Server shutdown requested');
            process.exit(0);
        }, 500);
    } catch (error) {
        sendError(res, 500, 'Failed to shutdown server', error.message);
    }
});

// Start server with smart port assignment
async function startServer() {
    try {
        // Check if port is available
        const isPortAvailable = await PortManager.checkPortAvailability(serverPort);
        
        if (!isPortAvailable) {
            logger.warn(`⚠️ Port ${serverPort} is occupied, attempting to kill existing process...`);
            const killed = await PortManager.killProcessOnPort(serverPort);
            
            if (killed) {
                logger.info(`✅ Successfully killed process on port ${serverPort}`);
                // Wait a bit for the port to be released
                await new Promise(resolve => setTimeout(resolve, 2000));
            } else {
                logger.warn(`⚠️ Could not kill process on port ${serverPort}, finding alternative...`);
                serverPort = await PortManager.findAvailablePort(serverPort + 1);
                logger.info(`🔄 Using alternative port: ${serverPort}`);
            }
        }

        server.listen(serverPort, HOST, () => {
            console.log(`\n🚀 RESTORAN UNA - INTEGRATED POS & CORS PROXY SERVER`);
            console.log(`${'='.repeat(60)}`);
            console.log(`🌐 Server je pokrenut na svim sučeljima (0.0.0.0) na portu ${serverPort}`);
            console.log(`⚙️  Socket.IO: Uključen - Multi-device sinhronizacija`);
            console.log(`🔄 CORS Proxy: Aktivan - Loyverse API pristup`);
            console.log(`📦 Inventory Management: Aktivno`);
    
    // Display local IP addresses so the user knows which address to use from other devices
    const interfaces = os.networkInterfaces();
    console.log(`\n📡 Dostupne mrežne adrese:`);
    Object.keys(interfaces).forEach(name => {
        interfaces[name].forEach(net => {
            // net.family can be a string or number depending on Node version
            const family = typeof net.family === 'string' ? net.family : (net.family === 4 ? 'IPv4' : 'IPv6');
            if (family === 'IPv4' && !net.internal) {
                console.log(`   ✓ http://${net.address}:${serverPort}`);
            }
        });
    });

    console.log(`\n💡 Za pristup s drugih uređaja na mreži, koristi jednu od gore navedenih adresa.`);
    console.log(`\n🔗 Glavne funkcije:`);
    console.log(`   • Na istom računalu:   http://localhost:${serverPort}`);
    console.log(`   • S drugog uređaja:     http://<IP-ADRESA>:${serverPort}`);
    console.log(`\n📱 Integrisane funkcionalnosti:`);
    console.log(`   • Multi-device POS sync`);
    console.log(`   • Loyverse API proxy (/loyverse/*)`);
    console.log(`   • Automatsko smanjenje inventara (/complete-order)`);
    console.log(`   • CORS podrška za sve domene`);
    console.log(`   • Real-time notifikacije`);
    console.log(`\n🔐 Konfiguracija:`);
    console.log(`   • Loyverse Token: ${Config?.LOYVERSE_TOKEN ? '✅ Konfigurisan' : '❌ Nije postavljen'}`);
    console.log(`   • API Timeout: ${Config?.API_TIMEOUT || 30000}ms`);
    console.log(`   • Rate Limiting: ✅ Aktivan (${RATE_LIMIT} req/${RATE_WINDOW/60000}min)`);
    console.log(`\n💻 Pokrenut sa: ${process.argv0.split(path.sep).pop()} ${process.argv.slice(1).join(' ')}`);
    console.log(`${'='.repeat(60)}\n`);
        });
        
        // Handle server errors
        server.on('error', (error) => {
            logger.error('❌ Server error:', error.message);
            if (error.code === 'EADDRINUSE') {
                console.error(`❌ Port ${serverPort} is already in use!`);
            }
            process.exit(1);
        });

    } catch (error) {
        logger.error('❌ Failed to start server:', error.message);
        console.error('Server startup failed. Check if all required files are present and ports are available.');
        process.exit(1);
    }
}

// Initialize and start the server
startServer().catch(error => {
    console.error('❌ Critical error during server startup:', error);
    process.exit(1);
});