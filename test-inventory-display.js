// Test inventory display system
const axios = require('axios');

async function testInventoryDisplay() {
  try {
    console.log('\n🧪 TESTING INVENTORY DISPLAY SYSTEM\n');
    
    // Get products with inventory
    const response = await axios.get('http://localhost:3001/loyverse-all-items-with-inventory', {
      timeout: 30000
    });
    
    const data = response.data;
    console.log(`✅ Endpoint returned: ${data.total_count} items with ${data.inventory_count} inventory records\n`);
    
    // Find items with stock
    const itemsWithStock = data.items.filter(item => {
      if (item.variants && item.variants[0]) {
        return item.variants[0].total_stock > 0;
      }
      return false;
    });
    
    console.log(`📦 ITEMS WITH STOCK (${itemsWithStock.length}):\n`);
    
    itemsWithStock.forEach((item, idx) => {
      const stock = item.variants[0].total_stock;
      const price = item.variants[0].default_price;
      console.log(`${idx + 1}. ${item.item_name}`);
      console.log(`   SKU: ${item.variants[0].sku}`);
      console.log(`   Cijena: ${price}€`);
      console.log(`   Zalihe: ${stock} komada`);
      
      if (item.variants[0].inventory_levels && item.variants[0].inventory_levels.length > 0) {
        item.variants[0].inventory_levels.forEach(inv => {
          console.log(`   └─ Magacin: ${stock} x ${inv.in_stock} (${inv.store_id.substring(0, 8)}...)`);
        });
      }
      console.log();
    });
    
    // Show items without stock
    const itemsOutOfStock = data.items.filter(item => {
      if (item.variants && item.variants[0]) {
        return item.variants[0].total_stock === 0;
      }
      return false;
    });
    
    console.log(`\n❌ ITEMS OUT OF STOCK: ${itemsOutOfStock.length}`);
    console.log(`   (Primjer - prvi 5):`);
    itemsOutOfStock.slice(0, 5).forEach(item => {
      console.log(`   - ${item.item_name} (SKU: ${item.variants[0].sku})`);
    });
    
    // Summary
    console.log(`\n📊 INVENTORY SUMMARY:`);
    console.log(`   Total products: ${data.total_count}`);
    console.log(`   With stock: ${itemsWithStock.length}`);
    console.log(`   Out of stock: ${itemsOutOfStock.length}`);
    console.log(`   Total stock items in inventory DB: ${data.inventory_count}`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

testInventoryDisplay();
