// Reset inventory for testing
const axios = require('axios');

async function resetTestInventory() {
  try {
    console.log('\n🔄 RESETTING TEST INVENTORY\n');
    
    // Get "4 Vrste Sira" product
    const res = await axios.get('http://localhost:3001/loyverse-all-items-with-inventory', {
      timeout: 30000
    });
    
    const siR = res.data.items.find(item => item.item_name === '4 Vrste Sira');
    
    if (!siR) {
      console.log('❌ Product not found');
      return;
    }
    
    const variant = siR.variants[0];
    const storeId = 'a9b8ae2f-7a66-4e82-b040-30bb40d1e5c6';
    
    console.log(`📦 Setting inventory for: ${siR.item_name}`);
    console.log(`   Variant ID: ${variant.variant_id}`);
    console.log(`   Store ID: ${storeId}`);
    console.log(`   Setting quantity to: 50 komada\n`);
    
    // Reset to 50
    const updateData = {
      inventory_levels: [
        {
          variant_id: variant.variant_id,
          store_id: storeId,
          in_stock: 50,  // Use in_stock field
          quantity: 50,  // Also set quantity for compatibility
          cost: variant.cost || 0,
          stock_after: 50
        }
      ]
    };
    
    const updateRes = await axios.post(
      'https://api.loyverse.com/v1.0/inventory',
      updateData,
      {
        headers: {
          'Authorization': `Bearer ${process.env.LOYVERSE_TOKEN || 'd35608e47e1047dfabb0a23e34cf3252'}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );
    
    console.log(`✅ API Response: ${updateRes.status}`);
    
    // Verify
    console.log('\n📊 VERIFYING...\n');
    const verifyRes = await axios.get('http://localhost:3001/loyverse-all-items-with-inventory', {
      timeout: 30000
    });
    
    const siRVerify = verifyRes.data.items.find(item => item.item_name === '4 Vrste Sira');
    const newStock = siRVerify?.variants?.[0]?.total_stock || 0;
    
    console.log(`✅ New inventory: ${newStock} komada`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response?.data) {
      console.error('Response:', error.response.data);
    }
  }
}

resetTestInventory();
