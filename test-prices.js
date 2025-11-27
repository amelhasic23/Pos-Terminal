// Test script to check how prices are returned from Loyverse API
const axios = require('axios');
require('dotenv').config();

const LOYVERSE_TOKEN = process.env.LOYVERSE_TOKEN;
const LOYVERSE_API_BASE = process.env.LOYVERSE_API_BASE || 'https://api.loyverse.com/v1.0';

async function testPrices() {
  try {
    const response = await axios.get(`${LOYVERSE_API_BASE}/items?limit=5`, {
      headers: {
        'Authorization': `Bearer ${LOYVERSE_TOKEN}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    console.log('\n📊 LOYVERSE API RESPONSE - Prices & Stock:\n');
    
    response.data.items.slice(0, 5).forEach((item, idx) => {
      console.log(`\n[${idx + 1}] ${item.item_name}`);
      console.log(`    SKU: ${item.sku || 'N/A'}`);
      console.log(`    ID: ${item.id}`);
      
      // Get price
      let price = 0;
      if (item.variants && item.variants[0]) {
        price = item.variants[0].default_price;
      }
      console.log(`    💰 Price: ${price}`);
      
      // Get stock/inventory_levels
      if (item.inventory_levels && item.inventory_levels.length > 0) {
        console.log(`    📦 Inventory Levels (${item.inventory_levels.length}):`);
        item.inventory_levels.forEach((inv, i) => {
          console.log(`       [${i}] Store: ${inv.store_id}, Stock: ${inv.quantity}, Cost: ${inv.cost}`);
        });
      } else {
        console.log(`    📦 Inventory Levels: NOT FOUND`);
      }
      
      // Check for quantity field at root
      if (item.quantity !== undefined) {
        console.log(`    � Quantity (root): ${item.quantity}`);
      }
      
      console.log(`    Status: ${item.is_active ? '✅ Active' : '❌ Inactive'}`);
    });
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

testPrices();
