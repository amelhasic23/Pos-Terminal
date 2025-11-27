// Deep inspection of item and variant structure
const axios = require('axios');
require('dotenv').config();

const LOYVERSE_TOKEN = process.env.LOYVERSE_TOKEN;
const LOYVERSE_API_BASE = process.env.LOYVERSE_API_BASE || 'https://api.loyverse.com/v1.0';

async function inspectVariants() {
  try {
    console.log('\n🔍 DEEP INSPECTION OF VARIANTS STRUCTURE...\n');
    
    const itemsRes = await axios.get(`${LOYVERSE_API_BASE}/items?limit=3`, {
      headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
      timeout: 10000
    });
    
    itemsRes.data.items?.forEach((item, idx) => {
      console.log(`\n📦 Item #${idx + 1}: ${item.item_name}`);
      console.log(`   ID: ${item.id}`);
      console.log(`   track_stock: ${item.track_stock}`);
      
      if (item.variants && Array.isArray(item.variants)) {
        console.log(`   Variants: ${item.variants.length}`);
        
        item.variants.forEach((variant, vIdx) => {
          console.log(`\n     Variant ${vIdx}:`);
          console.log(`       Fields:`, Object.keys(variant).sort());
          console.log(`       Data:`, JSON.stringify(variant, null, 6).substring(0, 800));
        });
      }
    });
    
    // Now try to get a specific product via /items/{id} endpoint
    if (itemsRes.data.items?.[0]) {
      const itemId = itemsRes.data.items[0].id;
      console.log(`\n\n📌 TESTING /items/{id} ENDPOINT for detailed info...\n`);
      
      try {
        const detailRes = await axios.get(`${LOYVERSE_API_BASE}/items/${itemId}`, {
          headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
          timeout: 10000
        });
        
        console.log('Single item details:');
        console.log(JSON.stringify(detailRes.data, null, 2).substring(0, 2000));
      } catch (e) {
        console.log('❌ /items/{id} not available:', e.message.substring(0, 100));
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

inspectVariants();
