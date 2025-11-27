/**
 * Comprehensive Test Suite for Loyverse-BIS Integration
 */

const {
    testLoyverse,
    testBIS,
    getAllLoyverseProducts,
    getLoyversePrices,
    updateLoyverseInventory,
    completeOrder,
    testCompleteOrder,
    sendTestSale,
    Config
} = require('./index');

// Color codes for console output
const colors = {
    reset: '\x1b[0m',
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m'
};

function logTest(name, status, message = '') {
    const icon = status ? '✅' : '❌';
    const color = status ? colors.green : colors.red;
    console.log(`${color}${icon} ${name}${colors.reset}${message ? ' - ' + message : ''}`);
}

function logSection(title) {
    console.log(`\n${colors.cyan}${'='.repeat(60)}${colors.reset}`);
    console.log(`${colors.blue}${title}${colors.reset}`);
    console.log(`${colors.cyan}${'='.repeat(60)}${colors.reset}\n`);
}

async function runTests() {
    logSection('🚀 STARTING INTEGRATION TESTS');
    
    let passedTests = 0;
    let failedTests = 0;
    const testResults = [];

    try {
        // Test 1: Configuration check
        logSection('1️⃣ Configuration Validation');
        
        const requiredConfigs = [
            'LOYVERSE_API',
            'LOYVERSE_TOKEN',
            'BIS_API',
            'BIS_USER',
            'BIS_PASS',
            'BIS_FIRMA'
        ];
        
        let configValid = true;
        requiredConfigs.forEach(key => {
            if (Config[key]) {
                logTest(`Config: ${key}`, true, '✓ Set');
                passedTests++;
            } else {
                logTest(`Config: ${key}`, false, '✗ Missing');
                failedTests++;
                configValid = false;
            }
        });
        testResults.push({ test: 'Configuration Check', status: configValid });

        // Test 2: Loyverse API Connection
        logSection('2️⃣ Loyverse API Connection Test');
        console.log('Testing Loyverse connection...');
        const loyverseTest = await testLoyverse();
        
        if (loyverseTest.success) {
            logTest('Loyverse API Connection', true);
            logTest('Products Fetched', true, `${loyverseTest.data?.items?.length || 0} items`);
            passedTests += 2;
        } else {
            logTest('Loyverse API Connection', false, loyverseTest.error);
            failedTests += 2;
        }
        testResults.push({ test: 'Loyverse API', status: loyverseTest.success });

        // Test 3: BIS ERP API Connection
        logSection('3️⃣ BIS ERP API Connection Test');
        console.log('Testing BIS ERP connection...');
        const bisTest = await testBIS();
        
        if (bisTest.success) {
            logTest('BIS ERP API Connection', true);
            passedTests++;
        } else {
            logTest('BIS ERP API Connection', false, bisTest.error);
            failedTests++;
        }
        testResults.push({ test: 'BIS ERP API', status: bisTest.success });

        // Test 4: Get All Products
        if (loyverseTest.success) {
            logSection('4️⃣ Get All Loyverse Products Test');
            const productsTest = await getAllLoyverseProducts();
            
            if (productsTest.success && productsTest.count > 0) {
                logTest('Get Products', true, `${productsTest.count} products retrieved`);
                passedTests++;
            } else {
                logTest('Get Products', false, 'No products or error');
                failedTests++;
            }
            testResults.push({ test: 'Get All Products', status: productsTest.success });
        }

        // Test 5: Get Prices
        if (loyverseTest.success) {
            logSection('5️⃣ Get Product Prices Test');
            const pricesTest = await getLoyversePrices();
            
            if (pricesTest.success && pricesTest.count > 0) {
                logTest('Get Prices', true, `${pricesTest.count} price records`);
                passedTests++;
            } else {
                logTest('Get Prices', false, 'No prices or error');
                failedTests++;
            }
            testResults.push({ test: 'Get Prices', status: pricesTest.success });
        }

        // Test 6: Complete Order Test
        if (loyverseTest.success && bisTest.success) {
            logSection('6️⃣ Complete Order Test');
            const orderTest = await testCompleteOrder();
            
            if (orderTest.success) {
                logTest('Complete Order', true);
                logTest('Order to BIS', true);
                logTest('Inventory Update', orderTest.inventoryUpdate?.success);
                passedTests += 3;
            } else {
                logTest('Complete Order', false, orderTest.error);
                failedTests += 3;
            }
            testResults.push({ test: 'Complete Order', status: orderTest.success });
        }

        // Test 7: Send Sale Test
        if (bisTest.success) {
            logSection('7️⃣ Send Test Sale Test');
            const saleTest = await sendTestSale();
            
            if (saleTest.success) {
                logTest('Send Sale', true);
                passedTests++;
            } else {
                logTest('Send Sale', false, saleTest.error);
                failedTests++;
            }
            testResults.push({ test: 'Send Sale', status: saleTest.success });
        }

    } catch (error) {
        console.error(`${colors.red}❌ Test Suite Error: ${error.message}${colors.reset}`);
        failedTests++;
    }

    // Test Summary
    logSection('📊 TEST SUMMARY');
    
    console.log(`${colors.green}✅ Passed: ${passedTests}${colors.reset}`);
    console.log(`${colors.red}❌ Failed: ${failedTests}${colors.reset}`);
    console.log(`Total: ${passedTests + failedTests}\n`);

    console.log(`${colors.blue}Test Results:${colors.reset}`);
    testResults.forEach((result, index) => {
        const status = result.status ? `${colors.green}PASS${colors.reset}` : `${colors.red}FAIL${colors.reset}`;
        console.log(`  ${index + 1}. ${result.test}: ${status}`);
    });

    const successRate = ((passedTests / (passedTests + failedTests)) * 100).toFixed(2);
    console.log(`\n${colors.cyan}Success Rate: ${successRate}%${colors.reset}\n`);

    // Recommendations
    logSection('💡 RECOMMENDATIONS');

    if (failedTests === 0) {
        console.log(`${colors.green}🎉 All tests passed! System is ready for production.${colors.reset}\n`);
    } else {
        console.log(`${colors.yellow}⚠️ Some tests failed. Check the following:${colors.reset}\n`);
        
        if (!Config.LOYVERSE_TOKEN) {
            console.log(`  1. Set LOYVERSE_TOKEN in .env file`);
        }
        if (!Config.BIS_API) {
            console.log(`  2. Configure BIS_API endpoint in .env file`);
        }
        if (!Config.BIS_USER) {
            console.log(`  3. Set BIS_USER credentials in .env file`);
        }
        
        console.log(`  4. Ensure both APIs are accessible and not blocked by CORS`);
        console.log(`  5. Check network connectivity to external services`);
        console.log(`  6. Run CORS proxy if needed: node cors-proxy-server.js\n`);
    }

    process.exit(failedTests > 0 ? 1 : 0);
}

// Run tests
if (require.main === module) {
    runTests().catch(err => {
        console.error(`${colors.red}Fatal error: ${err.message}${colors.reset}`);
        process.exit(1);
    });
}

module.exports = { runTests };
