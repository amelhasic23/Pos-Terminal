// Check /inventory endpoint structure
const axios = require('axios');
require('dotenv').config();

const LOYVERSE_TOKEN = process.env.LOYVERSE_TOKEN;
const LOYVERSE_API_BASE = process.env.LOYVERSE_API_BASE || 'https://api.loyverse.com/v1.0';

async function checkInventoryEndpoint() {
  try {
    console.log('\n📊 CHECKING /inventory ENDPOINT STRUCTURE...\n');
    
    const res = await axios.get(`${LOYVERSE_API_BASE}/inventory`, {
      headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
      timeout: 10000
    });
    
    console.log('✅ /inventory endpoint response:');
    console.log(JSON.stringify(res.data, null, 2).substring(0, 3000));
    
    // Check what parameters it accepts
    console.log('\n\n📋 Testing with limit parameter...');
    const res2 = await axios.get(`${LOYVERSE_API_BASE}/inventory?limit=5`, {
      headers: { 'Authorization': `Bearer ${LOYVERSE_TOKEN}` },
      timeout: 10000
    });
    
    console.log('Response with limit=5:');
    console.log(JSON.stringify(res2.data, null, 2).substring(0, 2000));
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response?.data) {
      console.error('Response:', error.response.data);
    }
  }
}

checkInventoryEndpoint();
