// Test end-to-end checkout workflow with inventory reduction
const axios = require('axios');

async function testCheckoutWorkflow() {
  try {
    console.log('\n🛒 TESTING E2E CHECKOUT WORKFLOW\n');
    
    // Step 1: Get initial inventory
    console.log('1️⃣  FETCHING INITIAL INVENTORY...');
    let res = await axios.get('http://localhost:3001/loyverse-all-items-with-inventory', {
      timeout: 30000
    });
    
    const siR = res.data.items.find(item => item.item_name === '4 Vrste Sira');
    const initialStock = siR?.variants?.[0]?.total_stock || 0;
    console.log(`   ✅ "4 Vrste Sira" initial stock: ${initialStock} komada\n`);
    
    // Step 2: Create a test order
    console.log('2️⃣  SIMULATING CHECKOUT (completing order)...');
    const testOrder = {
      items: [
        {
          variant_id: siR.variants[0].variant_id,
          item_name: '4 Vrste Sira',
          quantity: 2,
          price: 12
        }
      ],
      total: 24,
      payment_method: 'CASH'
    };
    
    console.log(`   📦 Order: 2x ${testOrder.items[0].item_name} @ 12€ = 24€`);
    
    try {
      const completeRes = await axios.post('http://localhost:3001/complete-order', testOrder, {
        timeout: 10000,
        headers: { 'Content-Type': 'application/json' }
      });
      
      console.log(`   ✅ Order completion response:`, completeRes.status);
      if (completeRes.data) {
        console.log(`   Response data:`, JSON.stringify(completeRes.data, null, 2).substring(0, 300));
      }
    } catch (err) {
      console.log(`   ⚠️  Order endpoint error (may be OK): ${err.response?.status} ${err.message.substring(0, 100)}`);
    }
    
    // Step 3: Check inventory after order
    console.log('\n3️⃣  FETCHING INVENTORY AFTER CHECKOUT...');
    res = await axios.get('http://localhost:3001/loyverse-all-items-with-inventory', {
      timeout: 30000
    });
    
    const siRAfter = res.data.items.find(item => item.item_name === '4 Vrste Sira');
    const afterStock = siRAfter?.variants?.[0]?.total_stock || 0;
    console.log(`   ✅ "4 Vrste Sira" after stock: ${afterStock} komada\n`);
    
    // Step 4: Report
    console.log('📊 INVENTORY REDUCTION RESULT:');
    console.log(`   Before: ${initialStock} komada`);
    console.log(`   After:  ${afterStock} komada`);
    console.log(`   Changed: ${initialStock - afterStock} komada`);
    
    if (initialStock - afterStock === 2) {
      console.log(`   ✅ SUCCESS - Inventory correctly reduced by 2!`);
    } else if (afterStock < initialStock) {
      console.log(`   ⚠️  PARTIAL - Inventory was reduced but not by expected amount`);
    } else {
      console.log(`   ❌ NO CHANGE - Inventory was NOT reduced`);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

testCheckoutWorkflow();
