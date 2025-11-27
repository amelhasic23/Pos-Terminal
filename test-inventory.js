// Test script to check inventory_levels structure from Loyverse API
const axios = require('axios');
require('dotenv').config();

const LOYVERSE_TOKEN = process.env.LOYVERSE_TOKEN;
const LOYVERSE_API_BASE = process.env.LOYVERSE_API_BASE || 'https://api.loyverse.com/v1.0';

async function testInventoryLevels() {
  try {
    console.log('\n📦 CHECKING LOYVERSE INVENTORY LEVELS...\n');
    
    const response = await axios.get(`${LOYVERSE_API_BASE}/items?limit=5`, {
      headers: {
        'Authorization': `Bearer ${LOYVERSE_TOKEN}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    const items = response.data.items || [];
    
    items.slice(0, 3).forEach((item, idx) => {
      console.log(`\n[${idx + 1}] ${item.item_name}`);
      console.log(`    ID: ${item.id}`);
      console.log(`    SKU: ${item.sku || 'N/A'}`);
      
      // Check inventory_levels
      if (item.inventory_levels && Array.isArray(item.inventory_levels)) {
        console.log(`    📦 Inventory Levels (${item.inventory_levels.length} stores):`);
        item.inventory_levels.forEach((inv, i) => {
          console.log(`       Store [${i}]:`);
          console.log(`         - store_id: ${inv.store_id}`);
          console.log(`         - quantity: ${inv.quantity}`);
          console.log(`         - cost: ${inv.cost}`);
          console.log(`         - stock_after: ${inv.stock_after}`);
          console.log(`         - variant_id: ${inv.variant_id}`);
        });
      } else {
        console.log(`    ❌ inventory_levels: NOT FOUND or EMPTY`);
      }
      
      // Check quantity field
      if (item.quantity !== undefined) {
        console.log(`    📊 quantity (root): ${item.quantity}`);
      }
    });
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response?.data) {
      console.error('Response:', error.response.data);
    }
  }
}

testInventoryLevels();
