// Try to access inventory with different approaches
const axios = require('axios');
require('dotenv').config();

const LOYVERSE_TOKEN = process.env.LOYVERSE_TOKEN;
const LOYVERSE_API_BASE = process.env.LOYVERSE_API_BASE || 'https://api.loyverse.com/v1.0';
const STORE_ID = 'a9b8ae2f-7a66-4e82-b040-30bb40d1e5c6';

async function findInventory() {
  try {
    console.log('\n🎯 SEARCHING FOR INVENTORY DATA...\n');
    
    // Get first item
    const itemsRes = await axios.get(`${LOYVERSE_API_BASE}/items?limit=1`, {
      headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
      timeout: 10000
    });
    
    const item = itemsRes.data.items?.[0];
    const variantId = item.variants?.[0]?.variant_id;
    
    console.log(`Item: ${item.item_name}, Variant ID: ${variantId}`);
    
    // Approach 1: Try /inventory-levels with filters
    console.log('\n1️⃣  Trying /inventory-levels with store filter...');
    try {
      const url = `${LOYVERSE_API_BASE}/inventory-levels?store_id=${STORE_ID}`;
      console.log(`   URL: ${url}`);
      const res = await axios.get(url, {
        headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
        timeout: 10000
      });
      console.log('   ✅ SUCCESS! Found data:');
      console.log(JSON.stringify(res.data, null, 2).substring(0, 1500));
    } catch (e) {
      console.log(`   ❌ Failed: ${e.response?.status} ${e.response?.statusText}`);
      if (e.response?.data) console.log(`   Error: ${JSON.stringify(e.response.data).substring(0, 200)}`);
    }
    
    // Approach 2: Try /inventory-levels with variant filter
    console.log('\n2️⃣  Trying /inventory-levels with variant filter...');
    try {
      const url = `${LOYVERSE_API_BASE}/inventory-levels?variant_id=${variantId}`;
      console.log(`   URL: ${url}`);
      const res = await axios.get(url, {
        headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
        timeout: 10000
      });
      console.log('   ✅ SUCCESS! Found data:');
      console.log(JSON.stringify(res.data, null, 2).substring(0, 1500));
    } catch (e) {
      console.log(`   ❌ Failed: ${e.response?.status} ${e.response?.statusText}`);
    }
    
    // Approach 3: Try /inventory-levels without filters
    console.log('\n3️⃣  Trying /inventory-levels without filters...');
    try {
      const res = await axios.get(`${LOYVERSE_API_BASE}/inventory-levels`, {
        headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
        timeout: 10000
      });
      console.log('   ✅ SUCCESS! Found data:');
      console.log(JSON.stringify(res.data, null, 2).substring(0, 1500));
    } catch (e) {
      console.log(`   ❌ Failed: ${e.response?.status} ${e.response?.statusText}`);
    }
    
    // Approach 4: Try specific paths
    console.log('\n4️⃣  Trying alternative endpoints...');
    const endpoints = [
      `/variants/${variantId}/inventory`,
      `/stores/${STORE_ID}/inventory`,
      `/stock`,
      `/inventory`
    ];
    
    for (const ep of endpoints) {
      try {
        const res = await axios.get(`${LOYVERSE_API_BASE}${ep}`, {
          headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
          timeout: 5000
        });
        console.log(`   ✅ ${ep} exists!`);
      } catch (e) {
        console.log(`   ❌ ${ep} not found`);
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

findInventory();
