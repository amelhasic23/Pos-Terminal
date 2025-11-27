/**
 * Fixed CSP Test for CORS Proxy Server
 */

const http = require('http');

function testEndpoint(url) {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        
        const options = {
            hostname: urlObj.hostname,
            port: urlObj.port,
            path: urlObj.pathname,
            method: 'GET',
            headers: {
                'User-Agent': 'CSP-Test-Client/1.0',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
            },
            timeout: 10000
        };
        
        const req = http.request(options, (res) => {
            console.log(`\n📍 Testing: ${url}`);
            console.log(`   Status: ${res.statusCode}`);
            
            // Check required headers
            const requiredHeaders = [
                'content-security-policy',
                'x-content-type-options',
                'x-frame-options',
                'x-xss-protection',
                'referrer-policy'
            ];
            
            const missingHeaders = [];
            const presentHeaders = [];
            
            requiredHeaders.forEach(header => {
                if (res.headers[header]) {
                    presentHeaders.push(header);
                } else {
                    missingHeaders.push(header);
                }
            });
            
            if (missingHeaders.length === 0) {
                console.log('   ✅ All required CSP headers present:');
                presentHeaders.forEach(header => {
                    const value = res.headers[header];
                    const displayValue = value.length > 80 ? value.substring(0, 80) + '...' : value;
                    console.log(`      ${header}: ${displayValue}`);
                });
                resolve(true);
            } else {
                console.log('   ❌ Missing headers:', missingHeaders.join(', '));
                console.log('   📋 Present headers:', presentHeaders.join(', '));
                reject(new Error(`Missing headers: ${missingHeaders.join(', ')}`));
            }
        });
        
        req.on('error', (err) => {
            console.log(`   ❌ Connection error: ${err.message}`);
            reject(err);
        });
        
        req.on('timeout', () => {
            console.log('   ⏰ Request timeout');
            req.destroy();
            reject(new Error('Timeout'));
        });
        
        req.end();
    });
}

async function main() {
    console.log('🔐 CSP Headers Test for CORS Proxy Server');
    console.log('=' .repeat(60));
    
    // Check if server is running
    console.log('\n🔍 Checking if CORS proxy server is accessible...');
    
    try {
        await testEndpoint('http://localhost:3001/status');
        console.log('✅ Status endpoint test passed');
    } catch (error) {
        console.log(`❌ Status endpoint failed: ${error.message}`);
    }
    
    try {
        await testEndpoint('http://localhost:3001/');
        console.log('✅ Root endpoint test passed');
    } catch (error) {
        console.log(`❌ Root endpoint failed: ${error.message}`);
    }
    
    console.log('\n🎉 CSP test completed!');
}

// Handle process gracefully
process.on('SIGINT', () => {
    console.log('\n🛑 Test interrupted by user');
    process.exit(0);
});

main().catch(console.error);