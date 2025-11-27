/**
 * Loyverse to BIS ERP Integration Module - v2.0.0 (SECURE)
 * 
 * @version 2.0.0
 * @security All credentials loaded from environment variables
 */

require('dotenv').config();

const { Config, maskCredentials } = require('./config');

// Initialize logger with fallback
let logger;
try {
    const LoggerModule = require('./logger');
    logger = new LoggerModule({ level: Config.LOG_LEVEL });
} catch (error) {
    // Fallback logger if module doesn't exist
    logger = {
        info: (msg, data) => console.log(`ℹ️ ${msg}`, data || ''),
        error: (msg, data) => console.error(`❌ ${msg}`, data || ''),
        warn: (msg, data) => console.warn(`⚠️ ${msg}`, data || ''),
        debug: (msg, data) => console.log(`🐛 ${msg}`, data || '')
    };
    console.warn('⚠️ Using fallback logger - logger.js not found');
}

const { validateUrl, sanitizeString, validateJsonBody } = require('./validator');
const fs = require('fs');
const path = require('path');

// Initialize logger
const isNode = typeof window === 'undefined';

// Load fetch polyfill for Node.js
if (isNode && typeof fetch === 'undefined') {
    try {
        global.fetch = require('node-fetch');
        logger.info('✅ node-fetch loaded');
    } catch (error) {
        logger.error('❌ node-fetch not installed', { error: error.message });
        if (isNode) process.exit(1);
    }
}

/**
 * CORS and Error Handling
 */
const ErrorHandler = {
    isCORSError: (error) => {
        return error.message.includes('CORS') || 
               error.message.includes('Cross-Origin') ||
               error.message.includes('blocked by CORS policy') ||
               error.name === 'TypeError' && error.message.includes('fetch');
    },
    
    handleAPIError: (error, apiName) => {
        if (ErrorHandler.isCORSError(error)) {
            return `❌ CORS error for ${apiName}. Use proxy server.`;
        }
        return `❌ ${apiName} error: ${error.message}`;
    },
    
    logError: (error, context) => {
        logger.error(`Error in ${context}: ${error.message}`, { 
            context,
            isCORS: ErrorHandler.isCORSError(error)
        });
    }
};

/**
 * CORS Proxy wrapper for browser
 */
const CORS_PROXY = 'http://localhost:3001';

async function proxyFetch(targetUrl, options = {}) {
    if (isNode) {
        // Node.js - direktni poziv
        return await fetch(targetUrl, options);
    } else {
        // Browser - koristi proxy
        const proxyRequest = `${CORS_PROXY}?url=${encodeURIComponent(targetUrl)}`;
        return await fetch(proxyRequest, options);
    }
}

/**
 * Fetch wrapper with timeout and error handling
 */
async function safeFetch(url, options = {}, apiName = 'API') {
    let timeoutId;
    try {
        validateUrl(url);
        
        const controller = new AbortController();
        timeoutId = setTimeout(() => controller.abort(), Config.TIMEOUT);
        
        const response = await (isNode ? fetch(url, {
            ...options,
            signal: controller.signal
        }) : proxyFetch(url, {
            ...options,
            signal: controller.signal
        }));
        
        clearTimeout(timeoutId);
        return response;
        
    } catch (error) {
        if (timeoutId) clearTimeout(timeoutId);
        
        if (error.name === 'AbortError') {
            throw new Error(`Timeout (${Config.TIMEOUT}ms) for ${apiName}`);
        }
        
        if (!isNode && ErrorHandler.isCORSError(error)) {
            console.warn(`⚠️ CORS error, trying proxy...`);
            try {
                return await proxyFetch(url, options);
            } catch (proxyError) {
                throw new Error(`CORS and proxy error: ${error.message}`);
            }
        }
        
        throw error;
    }
}

/**
 * Test Loyverse connection
 */
async function testLoyverse() {
    console.log("\n🧪 TESTING LOYVERSE API");
    console.log("=".repeat(40));
    
    try {
        const response = await safeFetch(`${Config.LOYVERSE_API}/items?limit=5`, {
            headers: {
                'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                'Accept': 'application/json'
            }
        }, 'Loyverse API');

        if (response.ok) {
            try {
                const data = await response.json();
                console.log(`✅ Loyverse API working! Fetched ${data.items?.length || 0} products`);
                
                if (isNode && data.items && data.items.length > 0) {
                    console.log("\n📦 Sample products:");
                    data.items.slice(0, 3).forEach((item, i) => {
                        console.log(`${i+1}. ${item.item_name} (${item.sku || 'N/A'}) - ${item.default_price || 0}`);
                    });
                }
                
                return { success: true, data };
            } catch (parseError) {
                throw new Error(`Failed to parse Loyverse response: ${parseError.message}`);
            }
        } else {
            const error = await response.text();
            console.log(`❌ Loyverse error: ${response.status} - ${error}`);
            return { success: false, error: `${response.status}: ${error}` };
        }
    } catch (error) {
        ErrorHandler.logError(error, 'Loyverse API');
        const errorMsg = ErrorHandler.handleAPIError(error, 'Loyverse API');
        console.log(errorMsg);
        return { success: false, error: errorMsg, isCORS: ErrorHandler.isCORSError(error) };
    }
}

/**
 * Test BIS ERP connection
 */
async function testBIS() {
    console.log("\n🧪 TESTING BIS ERP API");
    console.log("=".repeat(40));
    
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
            sifra: "TEST001",
            kolicina: 1,
            cena: 0.01
        }]
    };
    
    try {
        if (isNode) {
            console.log(`🔗 URL: ${Config.BIS_API}`);
            console.log(`👤 User: ${Config.BIS_USER}`);
        }
        
        const response = await safeFetch(Config.BIS_API, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(testData)
        }, 'BIS ERP API');

        const responseText = await response.text();
        
        if (isNode) {
            console.log(`📊 Status: ${response.status} ${response.statusText}`);
            console.log(`📄 Response: ${responseText.substring(0, 200)}...`);
        }

        if (response.ok) {
            console.log("✅ BIS ERP API working!");
            return { success: true, data: responseText };
        } else {
            console.log("❌ BIS ERP API error");
            return { success: false, error: `${response.status}: ${responseText}` };
        }
    } catch (error) {
        ErrorHandler.logError(error, 'BIS ERP API');
        const errorMsg = ErrorHandler.handleAPIError(error, 'BIS ERP API');
        console.log(errorMsg);
        return { success: false, error: errorMsg, isCORS: ErrorHandler.isCORSError(error) };
    }
}

/**
 * Dodano: helper koji dohvaća SVE stavke iz Loyverse API-ja koristeći paginaciju (cursor ili page fallback)
 */
async function fetchAllLoyverseItems(resourcePath = '/items', perPage = 100) {
	const items = [];
	let cursor = null;
	let page = 1;
	const headers = {
		'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
		'Accept': 'application/json'
	};

	while (true) {
		// Sastavi URL: pokušaj koristiti cursor ako imamo, inače page fallback
		let url = `${Config.LOYVERSE_API}${resourcePath}${resourcePath.includes('?') ? '&' : '?'}limit=${perPage}`;
		if (cursor) {
			url += `&cursor=${encodeURIComponent(cursor)}`;
		} else if (page > 1) {
			url += `&page=${page}`;
		}

		const resp = await safeFetch(url, { headers }, 'Loyverse API (all items)');
		if (!resp.ok) {
			const txt = await resp.text().catch(() => '');
			throw new Error(`Failed to fetch items: ${resp.status} ${txt}`);
		}

		let data;
		try {
			data = await resp.json();
		} catch (err) {
			throw new Error(`Failed to parse Loyverse response: ${err.message}`);
		}

		const pageItems = data.items || [];
		items.push(...pageItems);

		// Pokušaj sa standardnim imenima polja za cursor / pagination iz raznih API-ja
		cursor = data.next_cursor || data.cursor || (data.meta && (data.meta.next_cursor || data.meta.cursor)) || null;

		// Prekidni uvjeti:
		// - API vraća cursor -> nastavi
		// - inače, ako broj stavki manje od perPage -> zadnja stranica
		// - inače, koristimo page fallback (povećavamo page)
		if (!cursor) {
			if (pageItems.length < perPage) break;
			page += 1;
			// Safety: ako nema više stavki (0), izađi
			if (pageItems.length === 0) break;
		}
	}

	return items;
}

/**
 * Get all Loyverse products
 */
async function getAllLoyverseProducts() {
    if (isNode) {
        console.log("\n📦 FETCHING LOYVERSE PRODUCTS");
        console.log("=".repeat(40));
    }
    
    try {
        const items = await fetchAllLoyverseItems('/items', 100);

        console.log(`✅ Fetched ${items.length} products`);

        if (isNode) {
            items.forEach((item, index) => {
                console.log(`\n${index + 1}. ${item.item_name || 'No name'}`);
                console.log(`   ID: ${item.id}`);
                console.log(`   SKU: ${item.sku || 'N/A'}`);
                console.log(`   Primary SKU: ${item.primary_variant?.sku || 'N/A'}`);
                console.log(`   Price: ${item.default_price || item.primary_variant?.default_price || 0} ${item.primary_unit_name || 'pcs'}`);
                console.log(`   Sell Price: ${item.primary_variant?.pricing?.[0]?.price || item.default_price || 0}`);
                console.log(`   Cost: ${item.cost || 0}`);
                console.log(`   Stock: ${item.track_quantity ? (item.quantity || item.primary_variant?.quantity || 0) : 'Not tracked'}`);
                console.log(`   Category: ${item.category_name || 'No category'}`);
                console.log(`   Active: ${item.is_active ? 'Yes' : 'No'}`);
                console.log(`   Barcode: ${item.primary_variant?.barcode || 'N/A'}`);

                if (item.variants && item.variants.length > 1) {
                    console.log(`   🎯 Variants (${item.variants.length}):`);
                    item.variants.forEach(variant => {
                        console.log(`      - ${variant.variant_name}: ${variant.default_price || 0} (Stock: ${variant.quantity || 0})`);
                    });
                }
            });
        }
        
        return { success: true, items, count: items.length };
    } catch (error) {
        ErrorHandler.logError(error, 'Loyverse Products');
        const errorMsg = ErrorHandler.handleAPIError(error, 'Loyverse Products');
        console.log(`❌ ${errorMsg}`);
        return { success: false, error: errorMsg, isCORS: ErrorHandler.isCORSError(error) };
    }
}

/**
 * Get product prices
 */
async function getLoyversePrices() {
	console.log("\n💰 FETCHING PRICES FROM LOYVERSE");
	console.log("=".repeat(40));

	try {
		const items = await fetchAllLoyverseItems('/items', 100);

		const priceList = items.map(item => ({
			id: item.id,
			sku: item.sku || item.primary_variant?.sku,
			name: sanitizeString(item.item_name),
			defaultPrice: item.default_price || item.primary_variant?.default_price || 0,
			cost: item.cost || 0,
			quantity: item.quantity || item.primary_variant?.quantity || 0,
			trackQuantity: item.track_quantity,
			isActive: item.is_active,
			unit: item.primary_unit_name || 'pcs',
			category: sanitizeString(item.category_name),
			barcode: item.primary_variant?.barcode,
			variants: item.variants?.map(variant => ({
				id: variant.id,
				name: variant.variant_name,
				sku: variant.sku,
				price: variant.default_price,
				quantity: variant.quantity,
				barcode: variant.barcode
			})) || []
		}));

		console.log(`✅ Fetched prices for ${priceList.length} products`);

		if (isNode) {
			priceList.forEach((item, index) => {
				console.log(`\n${index + 1}. ${item.name}`);
				console.log(`   SKU: ${item.sku || 'N/A'}`);
				console.log(`   Sell Price: ${item.defaultPrice} ${item.unit}`);
				console.log(`   Cost: ${item.cost} ${item.unit}`);
				console.log(`   Stock: ${item.trackQuantity ? item.quantity : 'Not tracked'}`);
				console.log(`   Status: ${item.isActive ? 'Active' : 'Inactive'}`);

				if (item.variants.length > 0) {
					console.log(`   Variants:`);
					item.variants.forEach(variant => {
						console.log(`     - ${variant.name}: ${variant.price} (${variant.quantity} pcs)`);
					});
				}
			});
		}

		return {
			success: true,
			priceList: priceList,
			count: priceList.length
		};

	} catch (error) {
		ErrorHandler.logError(error, 'Loyverse Prices');
		const errorMsg = ErrorHandler.handleAPIError(error, 'Loyverse Prices');
		console.log(`❌ ${errorMsg}`);
		return { success: false, error: errorMsg, isCORS: ErrorHandler.isCORSError(error) };
	}
}

/**
 * Update Loyverse inventory
 */
async function updateLoyverseInventory(orderItems) {
    console.log("\n📦 UPDATING LOYVERSE INVENTORY");
    console.log("=".repeat(40));
    
    const updateResults = [];
    
    for (const orderItem of orderItems) {
        try {
            console.log(`🔄 Updating ${orderItem.sku}: -${orderItem.quantity}`);
            
            const productResponse = await safeFetch(`${Config.LOYVERSE_API}/items?sku=${orderItem.sku}`, {
                headers: {
                    'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                    'Accept': 'application/json'
                }
            }, 'Loyverse Inventory API');
            
            if (!productResponse.ok) {
                throw new Error(`Product with SKU ${orderItem.sku} not found`);
            }
            
            const productData = await productResponse.json();
            const product = productData.items[0];
            
            if (!product) {
                throw new Error(`Product with SKU ${orderItem.sku} not found`);
            }
            
            const currentQuantity = product.quantity || product.primary_variant?.quantity || 0;
            const newQuantity = Math.max(0, currentQuantity - orderItem.quantity);
            
            console.log(`   Current: ${currentQuantity}`);
            console.log(`   New: ${newQuantity}`);
            
            const updateData = { quantity: newQuantity };
            
            const updateResponse = await safeFetch(`${Config.LOYVERSE_API}/items/${product.id}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${Config.LOYVERSE_TOKEN}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(updateData)
            }, 'Loyverse Inventory Update API');
            
            if (updateResponse.ok) {
                console.log(`   ✅ Updated`);
                updateResults.push({
                    sku: orderItem.sku,
                    success: true,
                    oldQuantity: currentQuantity,
                    newQuantity: newQuantity
                });
            } else {
                const errorText = await updateResponse.text();
                throw new Error(`Update failed: ${errorText}`);
            }
            
        } catch (error) {
            ErrorHandler.logError(error, `Loyverse Inventory Update ${orderItem.sku}`);
            console.log(`   ❌ Error: ${error.message}`);
            updateResults.push({
                sku: orderItem.sku,
                success: false,
                error: error.message,
                isCORS: ErrorHandler.isCORSError(error)
            });
        }
    }
    
    const successful = updateResults.filter(r => r.success).length;
    const failed = updateResults.filter(r => !r.success).length;
    
    console.log(`\n📊 Update Summary:`);
    console.log(`   ✅ Successful: ${successful}`);
    console.log(`   ❌ Failed: ${failed}`);
    
    return {
        success: failed === 0,
        results: updateResults,
        summary: { successful, failed }
    };
}

/**
 * Send test sale
 */
async function sendTestSale() {
    console.log("\n💰 SENDING TEST SALE");
    console.log("=".repeat(40));
    
    const saleData = {
        verzija: "1.0",
        korisnik: Config.BIS_USER,
        lozinka: Config.BIS_PASS,
        firma: Config.BIS_FIRMA,
        naciniPlacanja: {
            gotovina: 50.00,
            kartica: 30.00,
            cek: 0
        },
        stavke: [
            {
                sifra: "PROD001",
                kolicina: 2,
                cena: 25.00
            },
            {
                sifra: "PROD002", 
                kolicina: 1,
                cena: 30.00
            }
        ]
    };
    
    try {
        console.log("📤 Sending test sale...");
        
        const response = await safeFetch(Config.BIS_API, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(saleData)
        }, 'BIS ERP Sale API');

        const result = await response.text();
        console.log(`📊 Status: ${response.status}`);
        console.log(`📄 Response: ${result}`);

        if (response.ok) {
            console.log("✅ Test sale sent!");
            return { success: true, data: result };
        } else {
            console.log("❌ Sale error");
            return { success: false, error: result };
        }
    } catch (error) {
        ErrorHandler.logError(error, 'BIS ERP Sale');
        const errorMsg = ErrorHandler.handleAPIError(error, 'BIS ERP Sale');
        console.log(`❌ ${errorMsg}`);
        return { success: false, error: errorMsg, isCORS: ErrorHandler.isCORSError(error) };
    }
}

/**
 * Complete order
 */
async function completeOrder(orderData) {
    console.log("\n🛒 COMPLETING ORDER");
    console.log("=".repeat(40));
    
    try {
        validateJsonBody(orderData);
        
        if (!orderData.items || orderData.items.length === 0) {
            throw new Error("Order must contain items");
        }
        
        console.log(`📦 Items: ${orderData.items.length}`);
        console.log(`💰 Total: ${orderData.total || 'N/A'}`);
        
        console.log("\n📤 Sending order to BIS ERP...");
        
        const bisOrderData = {
            verzija: "1.0",
            korisnik: Config.BIS_USER,
            lozinka: Config.BIS_PASS,
            firma: Config.BIS_FIRMA,
            narudžba_id: sanitizeString(orderData.id || `ORDER_${Date.now()}`),
            datum: new Date().toISOString(),
            naciniPlacanja: {
                gotovina: orderData.payment?.cash || 0,
                kartica: orderData.payment?.card || 0,
                cek: orderData.payment?.check || 0
            },
            stavke: orderData.items.map(item => ({
                sifra: sanitizeString(item.sku),
                naziv: sanitizeString(item.name),
                kolicina: item.quantity,
                cena: item.price,
                ukupno: item.quantity * item.price
            }))
        };
        
        const bisResponse = await safeFetch(Config.BIS_API, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(bisOrderData)
        }, 'BIS ERP Order API');
        
        const bisResult = await bisResponse.text();
        
        if (!bisResponse.ok) {
            throw new Error(`BIS ERP error: ${bisResult}`);
        }
        
        console.log("✅ Order sent to BIS ERP");
        
        console.log("\n📦 Updating inventory in Loyverse...");
        
        const inventoryUpdate = await updateLoyverseInventory(orderData.items);
        
        if (inventoryUpdate.success) {
            console.log("✅ Inventory updated in Loyverse");
        } else {
            console.log("⚠️ Partial inventory update - check details");
        }
        
        return {
            success: true,
            bisResult: bisResult,
            inventoryUpdate: inventoryUpdate,
            message: "Order completed successfully"
        };
        
    } catch (error) {
        ErrorHandler.logError(error, 'Complete Order');
        console.error(`❌ Order completion error: ${error.message}`);
        return {
            success: false,
            error: error.message,
            isCORS: ErrorHandler.isCORSError(error)
        };
    }
}

/**
 * Test complete order
 */
async function testCompleteOrder() {
    console.log("\n🧪 TEST COMPLETE ORDER");
    console.log("=".repeat(40));
    
    const testOrder = {
        id: `TEST_ORDER_${Date.now()}`,
        total: 85.50,
        payment: {
            cash: 50.00,
            card: 35.50,
            check: 0
        },
        items: [
            {
                sku: "PROD001",
                name: "Test product 1",
                quantity: 2,
                price: 25.00
            },
            {
                sku: "PROD002", 
                name: "Test product 2",
                quantity: 1,
                price: 35.50
            }
        ]
    };
    
    console.log("📋 Test order:");
    console.log(JSON.stringify(testOrder, null, 2));
    
    const result = await completeOrder(testOrder);
    
    if (result.success) {
        console.log("🎉 Test order completed successfully!");
    } else {
        console.log(`💥 Test order failed: ${result.error}`);
    }
    
    return result;
}

/**
 * Create HTML interface
 */
function createSimpleHTML() {
    const html = `<!DOCTYPE html>
<html>
<head>
    <title>Loyverse - BIS ERP</title>
    <meta charset="UTF-8">
    <style>
        body { font-family: Arial; margin: 20px; background: #f0f0f0; }
        .container { max-width: 800px; margin: 0 auto; background: white; padding: 20px; border-radius: 10px; }
        .btn { background: #007bff; color: white; border: none; padding: 10px 20px; margin: 5px; border-radius: 5px; cursor: pointer; }
        .btn:hover { background: #0056b3; }
        .btn:disabled { background: #6c757d; cursor: not-allowed; }
        .result { margin: 20px 0; padding: 15px; border-radius: 5px; }
        .success { background: #d4edda; border: 1px solid #c3e6cb; color: #155724; }
        .error { background: #f8d7da; border: 1px solid #f5c6cb; color: #721c24; }
        .warning { background: #fff3cd; border: 1px solid #ffeaa7; color: #856404; }
        .loading { background: #cce5ff; border: 1px solid #99ccff; color: #004085; }
        .cors-info { background: #e2e3e5; border: 1px solid #d6d8db; padding: 15px; margin: 10px 0; border-radius: 5px; }
        pre { background: #f8f9fa; padding: 10px; border-radius: 3px; overflow-x: auto; font-size: 12px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🏪 Loyverse - BIS ERP Integration v2.0</h1>
        
        <div class="cors-info">
            <h3>✅ CORS Proxy Solution</h3>
            <p>Using CORS proxy server for API calls:</p>
            <ul>
                <li>🖥️ Proxy server: <code id="proxyUrl">http://localhost:3001</code></li>
                <li>🔄 Run: <code>node cors-proxy-server.js</code></li>
                <li>🌐 All API calls work through proxy</li>
            </ul>
            <button class="btn" onclick="checkProxy()">🔍 Check Proxy</button>
        </div>
        
        <button class="btn" onclick="testLoyverseAPI()">Test Loyverse API</button>
        <button class="btn" onclick="testBISAPI()">Test BIS ERP API</button>
        <button class="btn" onclick="showProducts()">Show Products</button>
        <button class="btn" onclick="sendTestSaleAPI()">Test Sale</button>
        <button class="btn" onclick="clearResults()">Clear Results</button>
        
        <div id="results"></div>
    </div>

    <script>
        const PROXY_URL = 'http://localhost:3001';
        const LOYVERSE_API = 'https://api.loyverse.com/v1.0';

        function showResult(message, type = 'success') {
            const results = document.getElementById('results');
            const timestamp = new Date().toLocaleTimeString();
            results.innerHTML += \`<div class="result \${type}">\${timestamp}: \${message}</div>\`;
            results.scrollTop = results.scrollHeight;
        }

        function clearResults() {
            document.getElementById('results').innerHTML = '';
        }

        function disableButtons() {
            const buttons = document.querySelectorAll('.btn');
            buttons.forEach(btn => btn.disabled = true);
        }

        function enableButtons() {
            const buttons = document.querySelectorAll('.btn');
            buttons.forEach(btn => btn.disabled = false);
        }

        async function proxyFetch(targetUrl, options = {}) {
            const proxyRequest = \`\${PROXY_URL}?url=\${encodeURIComponent(targetUrl)}\`;
            return await fetch(proxyRequest, options);
        }

        async function checkProxy() {
            showResult('🔍 Checking CORS proxy server...', 'loading');
            try {
                const response = await fetch(PROXY_URL);
                if (response.ok) {
                    showResult('✅ CORS proxy server is active!', 'success');
                } else {
                    showResult('❌ CORS proxy server not available', 'error');
                }
            } catch (error) {
                showResult('❌ CORS proxy server not running. Run: node cors-proxy-server.js', 'error');
            }
        }

        async function testLoyverseAPI() {
            showResult('🧪 Testing Loyverse API...', 'loading');
            disableButtons();
            
            try {
                const token = localStorage.getItem('loyverse_token');
                if (!token) {
                    showResult('❌ Loyverse token not configured. Set it in localStorage.', 'error');
                    enableButtons();
                    return;
                }

                const response = await proxyFetch(\`\${LOYVERSE_API}/items?limit=5\`, {
                    headers: {
                        'Authorization': \`Bearer \${token}\`,
                        'Accept': 'application/json'
                    }
                });

                if (response.ok) {
                    try {
                        const data = await response.json();
                        showResult(\`✅ Loyverse API working! Fetched \${data.items?.length || 0} products\`, 'success');
                        
                        if (data.items && data.items.length > 0) {
                            data.items.slice(0, 3).forEach((item, i) => {
                                showResult(\`📦 \${i+1}. \${item.item_name} (\${item.sku || 'N/A'}) - \${item.default_price || 0}\`, 'success');
                            });
                        }
                    } catch (parseError) {
                        showResult(\`❌ Error parsing response: \${parseError.message}\`, 'error');
                    }
                } else {
                    try {
                        const error = await response.text();
                        showResult(\`❌ Loyverse error: \${response.status} - \${error}\`, 'error');
                    } catch (e) {
                        showResult(\`❌ Loyverse error: \${response.status}\`, 'error');
                    }
                }
                
            } catch (error) {
                showResult(\`❌ Error: \${error.message}\`, 'error');
            } finally {
                enableButtons();
            }
        }

        async function testBISAPI() {
            showResult('🧪 Testing BIS ERP API...', 'loading');
            disableButtons();
            
            const testData = {
                verzija: "1.0",
                korisnik: "test.user@example.com",
                lozinka: "password",
                firma: "test-firma",
                test: true,
                naciniPlacanja: {
                    gotovina: 0.01,
                    kartica: 0,
                    cek: 0
                },
                stavke: [{
                    sifra: "TEST001",
                    kolicina: 1,
                    cena: 0.01
                }]
            };
            
            try {
                const response = await proxyFetch('https://www.bis-erp.com/WSBIS_WEB/awws/internetProdaja', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(testData)
                });

                try {
                    const result = await response.text();
                    
                    if (response.ok) {
                        showResult('✅ BIS ERP API working!', 'success');
                        showResult(\`📄 Response: \${result.substring(0, 200)}...\`, 'success');
                    } else {
                        showResult('❌ BIS ERP API error', 'error');
                        showResult(\`📄 Error: \${result}\`, 'error');
                    }
                } catch (parseError) {
                    showResult(\`❌ Error reading response: \${parseError.message}\`, 'error');
                }
                
            } catch (error) {
                showResult(\`❌ Error: \${error.message}\`, 'error');
            } finally {
                enableButtons();
            }
        }

        async function showProducts() {
            showResult('📦 Fetching products...', 'loading');
            disableButtons();
            
            try {
                const token = localStorage.getItem('loyverse_token');
                if (!token) {
                    showResult('❌ Loyverse token not configured.', 'error');
                    enableButtons();
                    return;
                }

                const response = await proxyFetch(\`\${LOYVERSE_API}/items?limit=20\`, {
                    headers: {
                        'Authorization': \`Bearer \${token}\`,
                        'Accept': 'application/json'
                    }
                });

                if (response.ok) {
                    try {
                        const data = await response.json();
                        const items = data.items || [];
                        
                        showResult(\`✅ Fetched \${items.length} products\`, 'success');
                        
                        items.forEach((item, index) => {
                            const price = item.default_price || item.primary_variant?.default_price || 0;
                            const quantity = item.track_quantity ? (item.quantity || item.primary_variant?.quantity || 0) : 'Not tracked';
                            showResult(\`\${index + 1}. \${item.item_name} - \${price} (\${item.sku || 'N/A'}) - Stock: \${quantity}\`, 'success');
                        });
                    } catch (parseError) {
                        showResult(\`❌ Error parsing response: \${parseError.message}\`, 'error');
                    }
                } else {
                    try {
                        const error = await response.text();
                        showResult(\`❌ Error: \${response.status} - \${error}\`, 'error');
                    } catch (e) {
                        showResult(\`❌ Error: \${response.status}\`, 'error');
                    }
                }
                
            } catch (error) {
                showResult(\`❌ Error: \${error.message}\`, 'error');
            } finally {
                enableButtons();
            }
        }

        async function sendTestSaleAPI() {
            showResult('💰 Sending test sale...', 'loading');
            disableButtons();
            
            const saleData = {
                verzija: "1.0",
                korisnik: "test.user@example.com",
                lozinka: "password",
                firma: "test-firma",
                naciniPlacanja: {
                    gotovina: 50.00,
                    kartica: 30.00,
                    cek: 0
                },
                stavke: [
                    {
                        sifra: "PROD001",
                        kolicina: 2,
                        cena: 25.00
                    },
                    {
                        sifra: "PROD002", 
                        kolicina: 1,
                        cena: 30.00
                    }
                ]
            };
            
            try {
                const response = await proxyFetch('https://www.bis-erp.com/WSBIS_WEB/awws/internetProdaja', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(saleData)
                });

                try {
                    const result = await response.text();
                    
                    if (response.ok) {
                        showResult('✅ Test sale sent!', 'success');
                        showResult(\`📄 Result: \${result}\`, 'success');
                    } else {
                        showResult('❌ Sale error', 'error');
                        showResult(\`📄 Error: \${result}\`, 'error');
                    }
                } catch (parseError) {
                    showResult(\`❌ Error reading response: \${parseError.message}\`, 'error');
                }
                
            } catch (error) {
                showResult(\`❌ Error: \${error.message}\`, 'error');
            } finally {
                enableButtons();
            }
        }

        window.addEventListener('load', () => {
            showResult('🌐 Browser version with CORS proxy support loaded', 'success');
            showResult('💡 Tip: Set Loyverse token with: localStorage.setItem("loyverse_token", "YOUR_TOKEN")', 'warning');
            checkProxy();
        });
    </script>
</body>
</html>`;

    const filePath = path.join(__dirname, 'loyverse-interface.html');
    
    fs.writeFileSync(filePath, html);
    console.log(`✅ HTML interface created: ${filePath}`);
    
    return filePath;
}

/**
 * Main function
 */
async function main() {
    console.log("🚀 LOYVERSE - BIS ERP INTEGRATION v2.0");
    console.log("=====================================");
    
    if (!isNode) {
        console.warn("⚠️ Browser environment - functionality may be limited due to CORS");
    }
    
    const loyverseTest = await testLoyverse();
    const bisTest = await testBIS();
    
    console.log("\n📊 TEST SUMMARY");
    console.log("=".repeat(40));
    console.log(`Loyverse API: ${loyverseTest.success ? '✅ Working' : '❌ Failed'}`);
    console.log(`BIS ERP API: ${bisTest.success ? '✅ Working' : '❌ Failed'}`);
    
    if (loyverseTest.isCORS || bisTest.isCORS) {
        console.log("\n⚠️ CORS ISSUES DETECTED");
        console.log("Solutions:");
        console.log("1. Use Node.js: node index.js");
        console.log("2. Install CORS browser extension");
        console.log("3. Use proxy server");
    }
    
    if (loyverseTest.success) {
        await getAllLoyverseProducts();
        await getLoyversePrices();
        await testCompleteOrder();
    }
    
    if (bisTest.success) {
        await sendTestSale();
    }
    
    const htmlPath = createSimpleHTML();
    console.log(`\n🌐 Open in browser: file:///${htmlPath}`);
    
    console.log("\n✅ Testing completed!");
    
    if (!isNode) {
        console.log("💡 For full functionality run in Node.js environment");
    }
}

// Run main if called directly
if (isNode && require.main === module) {
    // Lightweight CLI additions: support printing/writing client config and starting server
    const argv = process.argv.slice(2);

    // Helper to build client config from environment (kept in sync with server.js /client-config)
    function getClientConfig() {
        const mobileMax = parseInt(process.env.MOBILE_MAX, 10) || 768;
        const tabletMax = parseInt(process.env.TABLET_MAX, 10) || 1024;
        const lenovoMin = parseInt(process.env.LENOVO_MIN, 10) || 760;
        const lenovoMax = parseInt(process.env.LENOVO_MAX, 10) || 920;
        return {
            breakpoints: {
                mobileMax,
                tabletMax,
                lenovo: { min: lenovoMin, max: lenovoMax }
            },
            release: process.env.RELEASE_TAG || Config.RELEASE || null
        };
    }

    // Write client-config.json into project root so static servers can serve it if desired
    function writeClientConfig(filePath) {
        const outPath = filePath || path.join(__dirname, 'client-config.json');
        try {
            fs.writeFileSync(outPath, JSON.stringify(getClientConfig(), null, 2), 'utf8');
            logger.info('Wrote client config', { outPath });
            return outPath;
        } catch (err) {
            logger.error('Failed to write client config', { error: err.message });
            throw err;
        }
    }

    // Start the express server (server.js) with current environment variables
    function startServerWithEnv(extraEnv = {}) {
        const cp = require('child_process');
        const node = process.execPath || 'node';
        const serverScript = path.join(__dirname, 'server.js');
        const env = Object.assign({}, process.env, extraEnv);
        logger.info('Spawning server', { script: serverScript });
        const child = cp.spawn(node, [serverScript], { env, stdio: 'inherit' });
        return child;
    }

    // Responsive loader content (client-side JS) - embedded so index.js can write/install it
    function getResponsiveLoaderContent() {
        return `(function(){\n  'use strict';\n\n  const DEFAULTS = {\n    mobileMax: 768,\n    tabletMax: 1024,\n    lenovo: { min: 760, max: 920 }\n  };\n\n  function setMobileVH(){\n    const vh = window.innerHeight * 0.01;\n    document.documentElement.style.setProperty('--vh', \`${'${vh}'}\`);\n  }\n\n  function debounce(fn, wait){\n    let t;\n    return function(...a){\n      clearTimeout(t);\n      t = setTimeout(()=>fn.apply(this,a), wait);\n    };\n  }\n\n  function ensureFloatingCart(){\n    let el = document.getElementById('floating-cart');\n    if (el) return el;\n    el = document.createElement('div');\n    el.id = 'floating-cart';\n    el.className = 'floating-cart';\n    el.setAttribute('role','button');\n    el.setAttribute('aria-label','Košarica');\n    el.innerHTML = '<span class="count">0</span>';\n    el.addEventListener('click', ()=>{\n      document.dispatchEvent(new CustomEvent('floating-cart:open'));\n    });\n    document.body.appendChild(el);\n    return el;\n  }\n\n  async function fetchServerConfig(){\n    try{\n      const res = await fetch('/client-config', {cache:'no-store'});\n      if (!res.ok) return DEFAULTS;\n      const json = await res.json();\n      return Object.assign({}, DEFAULTS, json.breakpoints ? json : { breakpoints: DEFAULTS });\n    }catch(e){\n      return DEFAULTS;\n    }\n  }\n\n  function applyBreakpointClasses(cfg){\n    const w = window.innerWidth;\n    const h = window.innerHeight;\n    const bp = cfg.breakpoints || cfg;\n    let name = 'desktop';\n    if (w <= bp.mobileMax) name = 'mobile';\n    else if (w > bp.mobileMax && w <= bp.tabletMax) name = 'tablet';\n    document.body.classList.remove('mobile-device','tablet-device','desktop-device');\n    document.body.classList.add(name+'-device');\n    document.body.dataset.breakpoint = name;\n    document.body.dataset.viewportWidth = String(w);\n    document.body.dataset.viewportHeight = String(h);\n    document.body.classList.toggle('landscape-mode', w>h);\n    document.body.classList.toggle('portrait-mode', w<=h);\n  }\n\n  function enhanceTouch(cfg){\n    if ('ontouchstart' in window || navigator.maxTouchPoints>0){\n      document.body.classList.add('touch-device');\n    } else {\n      document.body.classList.remove('touch-device');\n    }\n  }\n\n  async function init(){\n    setMobileVH();\n    ensureFloatingCart();\n    const cfg = await fetchServerConfig();\n    const canonical = cfg.breakpoints ? cfg : { breakpoints: cfg };\n    applyBreakpointClasses(canonical);\n    enhanceTouch(canonical);\n    window.serverBreakpointConfig = canonical;\n    const handler = debounce(()=>{\n      setMobileVH();\n      applyBreakpointClasses(canonical);\n    }, 150);\n    window.addEventListener('resize', handler);\n    window.addEventListener('orientationchange', ()=> setTimeout(handler, 120));\n    document.dispatchEvent(new CustomEvent('responsive:ready', {detail: canonical}));\n  }\n\n  if (document.readyState === 'complete' || document.readyState === 'interactive'){\n    setTimeout(init, 0);\n  } else {\n    document.addEventListener('DOMContentLoaded', init);\n  }\n\n})();\n`;
    }

    function writeResponsiveLoader(filePath) {
        const outPath = filePath || path.join(__dirname, 'assets', 'responsive-loader.js');
        try {
            const dir = path.dirname(outPath);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(outPath, getResponsiveLoaderContent(), 'utf8');
            logger.info('Wrote responsive loader', { outPath });
            return outPath;
        } catch (err) {
            logger.error('Failed to write responsive loader', { error: err.message });
            throw err;
        }
    }

    function injectResponsiveScriptToHtml(htmlPath) {
        try {
            const file = htmlPath || path.join(__dirname, 'loyverse-interface.html');
            let html = fs.readFileSync(file, 'utf8');
            const tag = '<script src="assets/responsive-loader.js"></script>';
            if (html.includes(tag)) return { ok: true, message: 'Already injected', file };
            if (html.includes('</body>')) {
                html = html.replace('</body>', `    ${tag}\n</body>`);
            } else {
                html += `\n${tag}\n`;
            }
            fs.writeFileSync(file, html, 'utf8');
            logger.info('Injected responsive script into HTML', { file });
            return { ok: true, message: 'Injected', file };
        } catch (err) {
            logger.error('Failed to inject responsive script', { error: err.message });
            throw err;
        }
    }

    if (argv.includes('--print-client-config')) {
        console.log(JSON.stringify(getClientConfig(), null, 2));
        process.exit(0);
    }

    if (argv.includes('--write-client-config')) {
        const out = writeClientConfig();
        console.log('Wrote client config to', out);
        process.exit(0);
    }

    if (argv.includes('--write-responsive-loader')) {
        const out = writeResponsiveLoader();
        console.log('Wrote responsive loader to', out);
        process.exit(0);
    }

    if (argv.includes('--inject-responsive-loader')) {
        const res = injectResponsiveScriptToHtml();
        console.log(res.message, res.file);
        process.exit(0);
    }

    if (argv.includes('--install-responsive')) {
        const out = writeResponsiveLoader();
        console.log('Wrote responsive loader to', out);
        const res = injectResponsiveScriptToHtml();
        console.log(res.message, res.file);
        process.exit(0);
    }

    if (argv.includes('--start-server')) {
        // Start server and forward logs to this process
        const child = startServerWithEnv();
        child.on('exit', code => process.exit(code));
        return;
    }

    // Default behaviour: run main test harness
    main().catch(err => {
        logger.error('Fatal error', { error: err.message });
        process.exit(1);
    });
}

// Export functions
module.exports = {
    testLoyverse,
    testBIS,
    getAllLoyverseProducts,
    getLoyversePrices,
    updateLoyverseInventory,
    completeOrder,
    testCompleteOrder,
    sendTestSale,
    createSimpleHTML,
    main,
    Config
};

