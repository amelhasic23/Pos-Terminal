// Debug what /inventory endpoint returns and expects
const axios = require('axios');

async function debugInventoryFormat() {
  try {
    console.log('\n🔍 DEBUGGING INVENTORY FORMAT\n');
    
    const token = 'd35608e47e1047dfabb0a23e34cf3252';
    const baseUrl = 'https://api.loyverse.com/v1.0';
    
    // Get current inventory
    console.log('1️⃣  GETTING CURRENT INVENTORY FROM API...\n');
    const getRes = await axios.get(`${baseUrl}/inventory`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
    
    console.log('Response structure:');
    console.log(JSON.stringify(getRes.data, null, 2).substring(0, 1000));
    
    if (getRes.data.inventory_levels && getRes.data.inventory_levels.length > 0) {
      console.log('\n📝 First inventory item structure:');
      const first = getRes.data.inventory_levels[0];
      console.log(JSON.stringify(first, null, 2));
      
      // Try to update with EXACT same format
      console.log('\n2️⃣  ATTEMPTING UPDATE WITH SAME FORMAT...\n');
      
      const updateData = {
        inventory_levels: [
          {
            variant_id: first.variant_id,
            store_id: first.store_id,
            in_stock: (first.in_stock - 3), // Reduce by 3
            updated_at: new Date().toISOString()
          }
        ]
      };
      
      console.log('Update payload:');
      console.log(JSON.stringify(updateData, null, 2));
      
      const updateRes = await axios.post(`${baseUrl}/inventory`, updateData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });
      
      console.log(`\n✅ Update response: ${updateRes.status}`);
      console.log(JSON.stringify(updateRes.data, null, 2).substring(0, 500));
      
      // Verify
      console.log('\n3️⃣  VERIFYING AFTER UPDATE...\n');
      const verifyRes = await axios.get(`${baseUrl}/inventory`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });
      
      const updated = verifyRes.data.inventory_levels.find(inv => inv.variant_id === first.variant_id);
      console.log(`Stock before: ${first.in_stock}`);
      console.log(`Stock after: ${updated.in_stock}`);
      console.log(`Difference: ${first.in_stock - updated.in_stock}`);
      
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response?.data) {
      console.error('API Error:', JSON.stringify(error.response.data, null, 2));
    }
  }
}

debugInventoryFormat();
