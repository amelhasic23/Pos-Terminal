/**
 * Browser Client za Loyverse - BIS ERP Integraciju
 * Koristi CORS proxy server za API pozive
 */

class LoyverseBISClient {
    constructor(proxyUrl = 'http://localhost:3001') {
        this.proxyUrl = proxyUrl;
        this.config = {
            LOYVERSE_TOKEN: "d35608e47e1047dfabb0a23e34cf3252",
            LOYVERSE_API_BASE: "https://api.loyverse.com/v1.0",
            BIS_API: "https://www.bis-erp.com/WSBIS_WEB/awws/internetProdaja",
            BIS_USER: "loyverse.hotel.test1@gmail.com",
            BIS_PASS: "HotelTest",
            BIS_FIRMA: "test-firma"
        };
    }

    // Proxy fetch method
    async proxyFetch(targetUrl, options = {}) {
        const proxyRequest = `${this.proxyUrl}?url=${encodeURIComponent(targetUrl)}`;
        
        try {
            const response = await fetch(proxyRequest, {
                method: options.method || 'GET',
                headers: options.headers || {},
                body: options.body || null
            });
            
            return response;
        } catch (error) {
            throw new Error(`Proxy greška: ${error.message}`);
        }
    }

    // Test Loyverse API
    async testLoyverse() {
        try {
            const response = await this.proxyFetch(`${this.config.LOYVERSE_API_BASE}/items?limit=5`, {
                headers: {
                    'Authorization': `Bearer ${this.config.LOYVERSE_TOKEN}`,
                    'Accept': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                return {
                    success: true,
                    message: `✅ Loyverse API radi! Dohvaćeno ${data.items?.length || 0} proizvoda`,
                    data: data
                };
            } else {
                const error = await response.text();
                return {
                    success: false,
                    message: `❌ Loyverse greška: ${response.status}`,
                    error: error
                };
            }
        } catch (error) {
            return {
                success: false,
                message: `❌ Loyverse konekcija neuspješna: ${error.message}`,
                error: error.message
            };
        }
    }

    // Test BIS ERP API
    async testBIS() {
        const testData = {
            verzija: "1.0",
            korisnik: this.config.BIS_USER,
            lozinka: this.config.BIS_PASS,
            firma: this.config.BIS_FIRMA,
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
            const response = await this.proxyFetch(this.config.BIS_API, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(testData)
            });

            const result = await response.text();

            if (response.ok) {
                return {
                    success: true,
                    message: "✅ BIS ERP API radi!",
                    data: result
                };
            } else {
                return {
                    success: false,
                    message: "❌ BIS ERP API greška",
                    error: result
                };
            }
        } catch (error) {
            return {
                success: false,
                message: `❌ BIS ERP konekcija neuspješna: ${error.message}`,
                error: error.message
            };
        }
    }

    // Get all Loyverse products with pagination
    async getAllProducts() {
        try {
            let allItems = [];
            let cursor = null;
            let page = 1;
            const limit = 250;

            do {
                const url = cursor 
                    ? `${this.config.LOYVERSE_API_BASE}/items?limit=${limit}&cursor=${cursor}`
                    : `${this.config.LOYVERSE_API_BASE}/items?limit=${limit}`;

                const response = await this.proxyFetch(url, {
                    headers: {
                        'Authorization': `Bearer ${this.config.LOYVERSE_TOKEN}`,
                        'Accept': 'application/json'
                    }
                });

                if (!response.ok) {
                    throw new Error(`${response.status}: ${await response.text()}`);
                }

                const data = await response.json();
                const items = data.items || [];
                allItems = allItems.concat(items);

                cursor = data.cursor || null;
                console.log(`📦 Page ${page}: Loaded ${items.length} products (Total: ${allItems.length})`);
                page++;

                // Safety limit to prevent infinite loops
                if (page > 50) {
                    console.warn('⚠️ Reached page limit (50)');
                    break;
                }
            } while (cursor);

            return {
                success: true,
                message: `✅ Dohvaćeno ${allItems.length} proizvoda`,
                items: allItems,
                count: allItems.length
            };
        } catch (error) {
            return {
                success: false,
                message: `❌ Greška: ${error.message}`,
                error: error.message
            };
        }
    }

    // Get Loyverse customers
    async getCustomers() {
        try {
            const response = await this.proxyFetch(`${this.config.LOYVERSE_API_BASE}/customers?limit=50`, {
                headers: {
                    'Authorization': `Bearer ${this.config.LOYVERSE_TOKEN}`,
                    'Accept': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`${response.status}: ${await response.text()}`);
            }

            const data = await response.json();
            return {
                success: true,
                message: `✅ Dohvaćeno ${data.customers?.length || 0} kupaca`,
                data: data
            };
        } catch (error) {
            return {
                success: false,
                message: `❌ Greška: ${error.message}`,
                error: error.message
            };
        }
    }

    // Get Loyverse receipts
    async getReceipts() {
        try {
            const response = await this.proxyFetch(`${this.config.LOYVERSE_API_BASE}/receipts?limit=10`, {
                headers: {
                    'Authorization': `Bearer ${this.config.LOYVERSE_TOKEN}`,
                    'Accept': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`${response.status}: ${await response.text()}`);
            }

            const data = await response.json();
            return {
                success: true,
                message: `✅ Dohvaćeno ${data.receipts?.length || 0} računa`,
                data: data
            };
        } catch (error) {
            return {
                success: false,
                message: `❌ Greška: ${error.message}`,
                error: error.message
            };
        }
    }

    // Get Loyverse categories
    async getCategories() {
        try {
            const response = await this.proxyFetch(`${this.config.LOYVERSE_API_BASE}/categories`, {
                headers: {
                    'Authorization': `Bearer ${this.config.LOYVERSE_TOKEN}`,
                    'Accept': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`${response.status}: ${await response.text()}`);
            }

            const data = await response.json();
            return {
                success: true,
                message: `✅ Dohvaćeno ${data.categories?.length || 0} kategorija`,
                data: data
            };
        } catch (error) {
            return {
                success: false,
                message: `❌ Greška: ${error.message}`,
                error: error.message
            };
        }
    }
}

// Environment detection - works in both browser and Node.js
const globalThis = (function() {
    if (typeof window !== 'undefined') return window;
    if (typeof global !== 'undefined') return global;
    if (typeof self !== 'undefined') return self;
    throw new Error('Unable to locate global object');
})();

// Global instance
globalThis.loyverseBIS = new LoyverseBISClient();

// Helper functions for HTML interface
globalThis.testLoyverseAPI = async function() {
    if (typeof showResult !== 'undefined') {
        showResult('🧪 Testiranje Loyverse API-ja...', 'loading');
    }
    const result = await globalThis.loyverseBIS.testLoyverse();
    if (typeof showResult !== 'undefined') {
        showResult(result.message, result.success ? 'success' : 'error');
        if (result.data) {
            showResult(`📦 Podaci: ${JSON.stringify(result.data, null, 2)}`, 'success');
        }
    } else {
        console.log(result.message);
        if (result.data) console.log(result.data);
    }
};

globalThis.testBISAPI = async function() {
    if (typeof showResult !== 'undefined') {
        showResult('🧪 Testiranje BIS ERP API-ja...', 'loading');
    }
    const result = await globalThis.loyverseBIS.testBIS();
    if (typeof showResult !== 'undefined') {
        showResult(result.message, result.success ? 'success' : 'error');
    } else {
        console.log(result.message);
    }
};

globalThis.showProducts = async function() {
    if (typeof showResult !== 'undefined') {
        showResult('📦 Dohvaćanje proizvoda...', 'loading');
    }
    const result = await globalThis.loyverseBIS.getAllProducts();
    if (typeof showResult !== 'undefined') {
        showResult(result.message, result.success ? 'success' : 'error');
        
        if (result.success && result.items) {
            result.items.slice(0, 5).forEach(item => {
                showResult(`📦 ${item.item_name}: ${item.default_price || 0} (${item.sku || 'N/A'})`, 'success');
            });
        }
    } else {
        console.log(result.message);
        if (result.success && result.items) {
            result.items.slice(0, 5).forEach(item => {
                console.log(`📦 ${item.item_name}: ${item.default_price || 0} (${item.sku || 'N/A'})`);
            });
        }
    }
};

// Add new helper functions for additional endpoints
globalThis.showCustomers = async function() {
    if (typeof showResult !== 'undefined') {
        showResult('👥 Dohvaćanje kupaca...', 'loading');
    }
    const result = await globalThis.loyverseBIS.getCustomers();
    if (typeof showResult !== 'undefined') {
        showResult(result.message, result.success ? 'success' : 'error');
        
        if (result.success && result.data?.customers) {
            result.data.customers.slice(0, 5).forEach(customer => {
                showResult(`👤 ${customer.name || customer.email}: ${customer.phone_number || 'N/A'}`, 'success');
            });
        }
    } else {
        console.log(result.message);
    }
};

globalThis.showReceipts = async function() {
    if (typeof showResult !== 'undefined') {
        showResult('🧾 Dohvaćanje računa...', 'loading');
    }
    const result = await globalThis.loyverseBIS.getReceipts();
    if (typeof showResult !== 'undefined') {
        showResult(result.message, result.success ? 'success' : 'error');
        
        if (result.success && result.data?.receipts) {
            result.data.receipts.slice(0, 5).forEach(receipt => {
                const date = new Date(receipt.created_at).toLocaleDateString();
                showResult(`🧾 ${receipt.receipt_number}: ${receipt.total_money} (${date})`, 'success');
            });
        }
    } else {
        console.log(result.message);
    }
};

globalThis.showCategories = async function() {
    if (typeof showResult !== 'undefined') {
        showResult('📂 Dohvaćanje kategorija...', 'loading');
    }
    const result = await globalThis.loyverseBIS.getCategories();
    if (typeof showResult !== 'undefined') {
        showResult(result.message, result.success ? 'success' : 'error');
        
        if (result.success && result.data?.categories) {
            result.data.categories.forEach(category => {
                showResult(`📂 ${category.name} (${category.color || 'bez boje'})`, 'success');
            });
        }
    } else {
        console.log(result.message);
    }
};

// Export for Node.js if in that environment
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LoyverseBISClient, loyverseBIS: globalThis.loyverseBIS };
}
