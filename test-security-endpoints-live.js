/**
 * Test Security Endpoints with Main Server
 * 
 * Tests the integrated security endpoints running on cors-proxy-server.js
 */

const http = require('http');

const SERVER_URL = 'http://localhost:3002';
let testsPassed = 0;
let testsFailed = 0;

function makeRequest(method, path, body = null) {
    return new Promise((resolve, reject) => {
        const url = new URL(path, SERVER_URL);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => { data += chunk; });
            res.on('end', () => {
                resolve({
                    status: res.statusCode,
                    headers: res.headers,
                    body: data ? JSON.parse(data) : null
                });
            });
        });

        req.on('error', reject);
        if (body) {
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function test(name, method, path, body = null, expectedStatus = 200) {
    try {
        console.log(`\n📝 Test: ${name}`);
        const response = await makeRequest(method, path, body);
        
        if (response.status === expectedStatus) {
            console.log(`  ✅ Status ${response.status} (Expected ${expectedStatus})`);
            console.log(`  ✅ Response:`, response.body);
            testsPassed++;
            return true;
        } else {
            console.log(`  ❌ Status ${response.status} (Expected ${expectedStatus})`);
            console.log(`  ❌ Response:`, response.body);
            testsFailed++;
            return false;
        }
    } catch (error) {
        console.log(`  ❌ Error:`, error.message);
        testsFailed++;
        return false;
    }
}

async function runTests() {
    console.log('\n🔐 SECURITY ENDPOINTS TEST SUITE');
    console.log('='.repeat(60));
    console.log(`Server: ${SERVER_URL}\n`);

    // Test 1: Security Status
    await test(
        'Get Security Status',
        'GET',
        '/api/security/status',
        null,
        200
    );

    // Test 2: Health Check (should still work)
    await test(
        'Health Check',
        'GET',
        '/health',
        null,
        200
    );

    // Test 3: Login
    await test(
        'JWT Login',
        'POST',
        '/api/auth/login',
        { username: 'testuser', password: 'test123' },
        200
    );

    // Test 4: Login with missing credentials
    await test(
        'Login Validation (Missing credentials)',
        'POST',
        '/api/auth/login',
        { username: 'testuser' },
        400
    );

    // Test 5: Audit Logs
    await test(
        'Get Audit Logs',
        'GET',
        '/api/audit/logs',
        null,
        200
    );

    // Test 6: Status endpoint
    await test(
        'Status Endpoint',
        'GET',
        '/status',
        null,
        200
    );

    // Test 7: System Info
    await test(
        'System Info',
        'GET',
        '/system-info',
        null,
        200
    );

    // Test 8: Invalid endpoint
    await test(
        'Invalid Endpoint (404)',
        'GET',
        '/invalid-endpoint',
        null,
        404
    );

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('\n📊 TEST SUMMARY\n');
    console.log(`✅ Passed: ${testsPassed}`);
    console.log(`❌ Failed: ${testsFailed}`);
    console.log(`📊 Total: ${testsPassed + testsFailed}`);
    console.log(`📈 Pass Rate: ${Math.round((testsPassed / (testsPassed + testsFailed)) * 100)}%`);
    console.log('\n' + '='.repeat(60) + '\n');

    if (testsFailed === 0) {
        console.log('🎉 ALL TESTS PASSED!\n');
        process.exit(0);
    } else {
        console.log('⚠️  SOME TESTS FAILED\n');
        process.exit(1);
    }
}

// Run tests
runTests().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
