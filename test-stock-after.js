// Test with stock_after field
const axios = require('axios');

async function testWithStockAfter() {
  try {
    console.log('\n✅ TESTING WITH stock_after FIELD\n');
    
    const token = 'd35608e47e1047dfabb0a23e34cf3252';
    const baseUrl = 'https://api.loyverse.com/v1.0';
    
    // Get current inventory
    const getRes = await axios.get(`${baseUrl}/inventory`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
    
    const first = getRes.data.inventory_levels.find(inv => inv.variant_id === '75abb01a-939a-45a2-bb4d-89a203700052');
    
    if (!first) {
      console.log('❌ Test variant not found');
      return;
    }
    
    const beforeStock = first.in_stock;
    console.log(`📊 Before: ${beforeStock} komada`);
    
    // Update WITH stock_after
    const updateData = {
      inventory_levels: [
        {
          variant_id: first.variant_id,
          store_id: first.store_id,
          in_stock: beforeStock - 3,  // Reduce by 3
          stock_after: beforeStock - 3,  // REQUIRED FIELD
          updated_at: new Date().toISOString()
        }
      ]
    };
    
    const updateRes = await axios.post(`${baseUrl}/inventory`, updateData, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
    
    console.log(`✅ Update response: ${updateRes.status}`);
    
    // Verify
    const verifyRes = await axios.get(`${baseUrl}/inventory`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
    
    const updated = verifyRes.data.inventory_levels.find(inv => inv.variant_id === first.variant_id);
    const afterStock = updated.in_stock;
    
    console.log(`📊 After: ${afterStock} komada`);
    console.log(`📊 Reduced by: ${beforeStock - afterStock}`);
    
    if (beforeStock - afterStock === 3) {
      console.log(`\n✅ SUCCESS! Inventory correctly reduced by 3`);
    } else {
      console.log(`\n❌ PROBLEM: Expected reduction of 3, got ${beforeStock - afterStock}`);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response?.data) {
      console.error('API Error:', JSON.stringify(error.response.data, null, 2));
    }
  }
}

testWithStockAfter();
