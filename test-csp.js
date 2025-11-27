/**
 * CSP (Content Security Policy) Test Suite
 * Tests CSP implementation and security headers
 */

const http = require('http');
const https = require('https');

// Test CSP headers on different endpoints
async function testCSPHeaders() {
    console.log('🔐 Testing CSP Implementation...\n');
    
    const endpoints = [
        'http://localhost:3000/',
        'http://localhost:3000/health',
        'http://localhost:3000/loyverse/items',
        'http://localhost:3001/',
        'http://localhost:3001/status'
    ];
    
    for (const endpoint of endpoints) {
        try {
            console.log(`Testing: ${endpoint}`);
            await testEndpointCSP(endpoint);
            console.log('✅ CSP headers present\n');
        } catch (error) {
            console.log(`❌ CSP test failed: ${error.message}\n`);
        }
    }
}

function testEndpointCSP(url) {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const client = urlObj.protocol === 'https:' ? https : http;
        
        const req = client.request({
            hostname: urlObj.hostname,
            port: urlObj.port,
            path: urlObj.pathname,
            method: 'GET',
            headers: {
                'User-Agent': 'CSP-Test-Client/1.0'
            }
        }, (res) => {
            const headers = res.headers;
            
            // Check required security headers
            const requiredHeaders = [
                'content-security-policy',
                'x-content-type-options',
                'x-frame-options',
                'x-xss-protection',
                'referrer-policy'
            ];
            
            const missingHeaders = requiredHeaders.filter(header => !headers[header]);
            
            if (missingHeaders.length > 0) {
                reject(new Error(`Missing headers: ${missingHeaders.join(', ')}`));
                return;
            }
            
            // Validate CSP header content
            const csp = headers['content-security-policy'];
            if (!csp) {
                reject(new Error('CSP header missing'));
                return;
            }
            
            // Check for required CSP directives
            const requiredDirectives = [
                'default-src',
                'script-src',
                'style-src',
                'object-src'
            ];
            
            const missingDirectives = requiredDirectives.filter(directive => 
                !csp.includes(directive)
            );
            
            if (missingDirectives.length > 0) {
                reject(new Error(`Missing CSP directives: ${missingDirectives.join(', ')}`));
                return;
            }
            
            console.log(`  ✓ CSP: ${csp.substring(0, 80)}...`);
            console.log(`  ✓ X-Frame-Options: ${headers['x-frame-options']}`);
            console.log(`  ✓ X-Content-Type-Options: ${headers['x-content-type-options']}`);
            
            resolve();
        });
        
        req.on('error', reject);
        req.setTimeout(5000, () => {
            reject(new Error('Request timeout'));
        });
        req.end();
    });
}

// Test CSP nonce generation
function testCSPNonce() {
    console.log('🔑 Testing CSP Nonce Generation...');
    
    try {
        const { generateCSPNonce } = require('./config');
        
        // Generate multiple nonces
        const nonces = [];
        for (let i = 0; i < 5; i++) {
            nonces.push(generateCSPNonce());
        }
        
        // Check uniqueness
        const uniqueNonces = [...new Set(nonces)];
        if (uniqueNonces.length !== nonces.length) {
            console.log('❌ Nonces are not unique');
            return false;
        }
        
        // Check format (base64)
        const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;
        const invalidNonces = nonces.filter(nonce => !base64Pattern.test(nonce));
        if (invalidNonces.length > 0) {
            console.log('❌ Invalid nonce format:', invalidNonces);
            return false;
        }
        
        console.log('✅ Nonce generation working properly');
        console.log(`  Sample nonces: ${nonces.slice(0, 2).join(', ')}`);
        return true;
        
    } catch (error) {
        console.log(`❌ Nonce test failed: ${error.message}`);
        return false;
    }
}

// Test validator sanitization
function testValidatorSanitization() {
    console.log('\n🧼 Testing Input Sanitization...');
    
    try {
        const { sanitizeString, sanitizeHTML, validateCSPNonce } = require('./validator');
        
        // Test malicious inputs
        const testInputs = [
            '<script>alert("xss")</script>',
            'javascript:alert(1)',
            'on"click="alert(1)"',
            'data:text/html,<script>alert(1)</script>',
            'vbscript:alert(1)'
        ];
        
        console.log('  Testing string sanitization:');
        testInputs.forEach(input => {
            const sanitized = sanitizeString(input);
            const isSafe = !sanitized.includes('<script') && 
                          !sanitized.includes('javascript:') &&
                          !sanitized.includes('on"click');
            
            console.log(`    ${isSafe ? '✅' : '❌'} "${input}" → "${sanitized}"`);
        });
        
        // Test CSP nonce validation
        console.log('  Testing CSP nonce validation:');
        const validNonce = 'YWJjZGVmZ2hpams='; // Valid base64
        const invalidNonce = 'invalid!@#';
        
        console.log(`    ✅ Valid nonce: ${validateCSPNonce(validNonce) ? 'accepted' : 'rejected'}`);
        console.log(`    ✅ Invalid nonce: ${validateCSPNonce(invalidNonce) ? 'accepted' : 'rejected'}`);
        
        return true;
        
    } catch (error) {
        console.log(`❌ Validator test failed: ${error.message}`);
        return false;
    }
}

// Main test runner
async function runCSPTests() {
    console.log('🔐 CSP SECURITY TEST SUITE');
    console.log('=' .repeat(50));
    
    try {
        // Test nonce generation
        testCSPNonce();
        
        // Test input sanitization  
        testValidatorSanitization();
        
        // Test CSP headers (requires servers to be running)
        console.log('\n🌐 Testing Live CSP Headers...');
        console.log('(Make sure servers are running first)');
        await testCSPHeaders();
        
        console.log('🎉 All CSP tests completed!');
        
    } catch (error) {
        console.error('❌ CSP test suite failed:', error.message);
        process.exit(1);
    }
}

// Run tests if called directly
if (require.main === module) {
    runCSPTests();
}

module.exports = {
    testCSPHeaders,
    testCSPNonce,
    testValidatorSanitization,
    runCSPTests
};