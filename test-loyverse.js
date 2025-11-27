// Quick test of Loyverse API
require('dotenv').config();
const axios = require('axios');

const token = process.env.LOYVERSE_TOKEN;
console.log('Token from env:', token ? `SET (length: ${token.length})` : 'NOT SET');

async function test() {
    try {
        const response = await axios({
            method: 'GET',
            url: 'https://api.loyverse.com/v1.0/items?limit=2',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: 30000,
            validateStatus: () => true
        });
        
        console.log('Status:', response.status);
        console.log('Items:', response.data.items ? response.data.items.length : 'NO ITEMS');
        if (response.data.items && response.data.items[0]) {
            console.log('First item:', response.data.items[0].item_name);
        }
        if (response.status >= 400) {
            console.log('Error response:', JSON.stringify(response.data));
        }
    } catch (error) {
        console.error('Error:', error.message);
    }
}

test();
