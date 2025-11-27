/**
 * Minimal CSP Test for debugging
 */

const http = require('http');

function testEndpointCSP(url) {
    return new Promise((resolve, reject) => {
        console.log(`Testing: ${url}`);
        
        const urlObj = new URL(url);
        const req = http.request({
            hostname: urlObj.hostname,
            port: urlObj.port,
            path: urlObj.pathname,
            method: 'GET',
            timeout: 5000,
            headers: {
                'User-Agent': 'CSP-Test-Client/1.0'
            }
        }, (res) => {
            console.log(`  Status: ${res.statusCode}`);
            console.log('  Headers received:');
            
            const requiredHeaders = [
                'content-security-policy',
                'x-content-type-options', 
                'x-frame-options',
                'x-xss-protection',
                'referrer-policy'
            ];
            
            let allHeadersPresent = true;
            
            requiredHeaders.forEach(header => {
                const value = res.headers[header];
                if (value) {
                    console.log(`    ✅ ${header}: ${value}`);
                } else {
                    console.log(`    ❌ ${header}: MISSING`);
                    allHeadersPresent = false;
                }
            });
            
            if (allHeadersPresent) {
                console.log('  ✅ All required headers present');
                resolve(true);
            } else {
                console.log('  ❌ Some headers missing');
                reject(new Error('Missing required headers'));
            }
        });
        
        req.on('error', (err) => {
            console.log(`  ❌ Request error: ${err.message}`);
            reject(err);
        });
        
        req.on('timeout', () => {
            console.log('  ❌ Request timeout');
            req.destroy();
            reject(new Error('Request timeout'));
        });
        
        req.end();
    });
}

async function testCSP() {
    console.log('🔐 Minimal CSP Test\n');
    
    const endpoints = [
        'http://localhost:3001/',
        'http://localhost:3001/status'
    ];
    
    for (const endpoint of endpoints) {
        try {
            await testEndpointCSP(endpoint);
            console.log('');
        } catch (error) {
            console.log(`❌ Failed: ${error.message}\n`);
        }
    }
}

testCSP();