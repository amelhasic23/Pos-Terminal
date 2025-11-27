/**
 * Loyverse API Integration Module for CORS Proxy
 * Connects index.js functionality with the web interface
 * 
 * @version 2.0.0
 */

require('dotenv').config();
const axios = require('axios');
const { Config } = require('./config');

let logger;
try {
    const Logger = require('./logger');
    logger = new Logger();
} catch (error) {
    logger = {
        info: (msg) => console.log('ℹ️', msg),
        error: (msg, err) => console.error('❌', msg, err),
        warn: (msg) => console.warn('⚠️', msg),
        debug: (msg) => console.log('🐛', msg)
    };
}

const LOYVERSE_API_BASE = Config.LOYVERSE_API_BASE;

/**
 * Fetch all products from Loyverse
 */
async function getAllProducts(limit = 100) {
    try {
        logger.info(`📦 Fetching products (limit: ${limit})`);
        
        const response = await axios({
            method: 'GET',
            url: `${LOYVERSE_API_BASE}/items?limit=${limit}`,
            headers: {
                'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: Config.API_TIMEOUT,
            validateStatus: () => true
        });

        if (response.status !== 200) {
            throw new Error(`API Error: ${response.status} - ${JSON.stringify(response.data)}`);
        }

        const items = response.data.items || [];
        logger.info(`✅ Fetched ${items.length} products`);

        return {
            success: true,
            items: items.map(item => ({
                id: item.id,
                name: item.item_name,
                sku: item.sku,
                price: item.default_price || 0,
                cost: item.cost || 0,
                stock: item.quantity || 0,
                category: item.category_name,
                unit: item.primary_unit_name || 'pcs',
                barcode: item.primary_variant?.barcode,
                variants: item.variants?.length || 0,
                is_active: item.is_active,
                track_quantity: item.track_quantity
            })),
            total: items.length
        };
    } catch (error) {
        logger.error('Failed to fetch products:', error.message);
        return {
            success: false,
            error: error.message,
            items: []
        };
    }
}

/**
 * Get product prices with filtering
 */
async function getPrices(searchQuery = '', limit = 100) {
    try {
        const productsResult = await getAllProducts(limit);
        
        if (!productsResult.success) {
            throw new Error('Failed to fetch products');
        }

        let prices = productsResult.items;

        // Filter by search query
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            prices = prices.filter(p =>
                p.name?.toLowerCase().includes(query) ||
                p.sku?.toLowerCase().includes(query) ||
                p.category?.toLowerCase().includes(query)
            );
        }

        // Sort by price
        prices = prices.sort((a, b) => a.price - b.price);

        logger.info(`💰 Got prices for ${prices.length} products`);

        return {
            success: true,
            prices: prices,
            total: prices.length,
            average_price: prices.length > 0 ? 
                (prices.reduce((sum, p) => sum + p.price, 0) / prices.length).toFixed(2) : 0
        };
    } catch (error) {
        logger.error('Failed to get prices:', error.message);
        return {
            success: false,
            error: error.message,
            prices: []
        };
    }
}

/**
 * Search products
 */
async function searchProducts(query, limit = 100) {
    try {
        if (!query || query.length < 2) {
            throw new Error('Search query must be at least 2 characters');
        }

        const productsResult = await getAllProducts(limit);
        
        if (!productsResult.success) {
            throw new Error('Failed to fetch products');
        }

        const searchLower = query.toLowerCase();
        const results = productsResult.items.filter(p =>
            p.name?.toLowerCase().includes(searchLower) ||
            p.sku?.toLowerCase().includes(searchLower) ||
            p.category?.toLowerCase().includes(searchLower) ||
            p.barcode?.toLowerCase().includes(searchLower)
        );

        logger.info(`🔍 Search for "${query}" returned ${results.length} results`);

        return {
            success: true,
            query: query,
            results: results,
            total: results.length
        };
    } catch (error) {
        logger.error('Search failed:', error.message);
        return {
            success: false,
            error: error.message,
            results: []
        };
    }
}

/**
 * Send order/sale to BIS ERP
 */
async function sendOrderToBIS(orderData) {
    try {
        if (!orderData || !orderData.stavke || orderData.stavke.length === 0) {
            throw new Error('Invalid order data');
        }

        logger.info('📤 Sending order to BIS ERP...');

        const saleData = {
            verzija: orderData.verzija || "1.0",
            korisnik: orderData.korisnik || Config.BIS_USER,
            lozinka: orderData.lozinka || Config.BIS_PASS,
            firma: orderData.firma || Config.BIS_FIRMA,
            naciniPlacanja: orderData.naciniPlacanja || {
                gotovina: 0,
                kartica: 0,
                cek: 0
            },
            stavke: orderData.stavke
        };

        const response = await axios({
            method: 'POST',
            url: Config.BIS_API,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            data: saleData,
            timeout: Config.API_TIMEOUT,
            validateStatus: () => true
        });

        if (response.status >= 200 && response.status < 300) {
            logger.info('✅ Order sent to BIS ERP successfully');
            return {
                success: true,
                message: 'Order sent successfully',
                status: response.status,
                response: response.data
            };
        } else {
            throw new Error(`BIS API returned ${response.status}`);
        }
    } catch (error) {
        logger.error('Failed to send order to BIS:', error.message);
        return {
            success: false,
            error: error.message,
            status: 500
        };
    }
}

/**
 * Test Loyverse connection
 */
async function testLoyverseConnection() {
    try {
        logger.info('🧪 Testing Loyverse connection...');

        const response = await axios({
            method: 'GET',
            url: `${LOYVERSE_API_BASE}/items?limit=1`,
            headers: {
                'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: Config.API_TIMEOUT,
            validateStatus: () => true
        });

        if (response.status === 200) {
            logger.info('✅ Loyverse connection successful');
            return {
                success: true,
                message: 'Connected to Loyverse API',
                api_url: LOYVERSE_API_BASE,
                items_available: response.data.items?.length || 0
            };
        } else if (response.status === 401) {
            throw new Error('Invalid or expired Loyverse token');
        } else {
            throw new Error(`Loyverse API returned ${response.status}`);
        }
    } catch (error) {
        logger.error('Loyverse connection failed:', error.message);
        return {
            success: false,
            error: error.message,
            message: 'Failed to connect to Loyverse API'
        };
    }
}

/**
 * Test BIS ERP connection
 */
async function testBISConnection() {
    try {
        logger.info('🧪 Testing BIS ERP connection...');

        const testData = {
            verzija: "1.0",
            korisnik: Config.BIS_USER,
            lozinka: Config.BIS_PASS,
            firma: Config.BIS_FIRMA,
            test: true,
            naciniPlacanja: {
                gotovina: 0.01,
                kartica: 0,
                cek: 0
            },
            stavke: [{
                sifra: "TEST",
                kolicina: 1,
                cena: 0.01
            }]
        };

        const response = await axios({
            method: 'POST',
            url: Config.BIS_API,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            data: testData,
            timeout: Config.API_TIMEOUT,
            validateStatus: () => true
        });

        if (response.status >= 200 && response.status < 300) {
            logger.info('✅ BIS ERP connection successful');
            return {
                success: true,
                message: 'Connected to BIS ERP API',
                api_url: Config.BIS_API
            };
        } else {
            logger.warn(`BIS API returned ${response.status}`);
            return {
                success: false,
                error: `BIS API returned ${response.status}`,
                message: 'Failed to connect to BIS ERP API'
            };
        }
    } catch (error) {
        logger.error('BIS connection failed:', error.message);
        return {
            success: false,
            error: error.message,
            message: 'Failed to connect to BIS ERP API'
        };
    }
}

/**
 * Get system status
 */
async function getSystemStatus() {
    try {
        const loyverseStatus = await testLoyverseConnection();
        const bisStatus = await testBISConnection();

        return {
            system_status: 'ok',
            timestamp: new Date().toISOString(),
            apis: {
                loyverse: loyverseStatus,
                bis_erp: bisStatus
            },
            overall: loyverseStatus.success && bisStatus.success ? 'fully_operational' : 'partially_operational'
        };
    } catch (error) {
        logger.error('Failed to get system status:', error.message);
        return {
            system_status: 'error',
            error: error.message,
            overall: 'not_operational'
        };
    }
}

module.exports = {
    getAllProducts,
    getPrices,
    searchProducts,
    sendOrderToBIS,
    testLoyverseConnection,
    testBISConnection,
    getSystemStatus
};
