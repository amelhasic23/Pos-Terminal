// Check all available fields and Loyverse endpoints
const axios = require('axios');
require('dotenv').config();

const LOYVERSE_TOKEN = process.env.LOYVERSE_TOKEN;
const LOYVERSE_API_BASE = process.env.LOYVERSE_API_BASE || 'https://api.loyverse.com/v1.0';

async function checkEndpoints() {
  try {
    console.log('\n📊 CHECKING AVAILABLE LOYVERSE ENDPOINTS...\n');
    
    // Test 1: Get first item with all fields
    console.log('1️⃣  Testing /items endpoint...');
    const itemsRes = await axios.get(`${LOYVERSE_API_BASE}/items?limit=1`, {
      headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
      timeout: 10000
    });
    
    const item = itemsRes.data.items?.[0];
    if (item) {
      console.log(`   Item: ${item.item_name}`);
      console.log(`   All fields:`, Object.keys(item).sort());
      console.log(`   Has inventory_levels:`, !!item.inventory_levels);
      console.log(`   Has quantity:`, !!item.quantity);
    }
    
    // Test 2: Try inventory endpoint
    console.log('\n2️⃣  Testing /inventory-levels endpoint...');
    try {
      const invRes = await axios.get(`${LOYVERSE_API_BASE}/inventory-levels?limit=5`, {
        headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
        timeout: 10000
      });
      console.log('   ✅ /inventory-levels endpoint EXISTS');
      console.log('   Data:', JSON.stringify(invRes.data, null, 2).substring(0, 500));
    } catch (e) {
      console.log('   ❌ /inventory-levels endpoint NOT available');
    }
    
    // Test 3: Try stores endpoint
    console.log('\n3️⃣  Testing /stores endpoint...');
    try {
      const storesRes = await axios.get(`${LOYVERSE_API_BASE}/stores`, {
        headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
        timeout: 10000
      });
      console.log('   ✅ /stores endpoint EXISTS');
      console.log('   Stores found:', storesRes.data.stores?.length || 0);
      if (storesRes.data.stores?.length > 0) {
        console.log('   First store:', storesRes.data.stores[0]);
      }
    } catch (e) {
      console.log('   ❌ /stores endpoint error:', e.message.substring(0, 100));
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

checkEndpoints();
