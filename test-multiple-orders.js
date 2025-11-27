const http = require('http');

const baseURL = 'http://localhost:3000';
const VARIANT_ID = '75abb01a-939a-45a2-bb4d-89a203700052';
const STORE_ID = 'a9b8ae2f-7a66-4e82-b040-30bb40d1e5c6';

function request(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseURL);
    const options = {
      method,
      headers: { 'Content-Type': 'application/json' }
    };

    const req = http.request(url, options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function run() {
  console.log('🧪 MULTIPLE ORDERS TEST\n');

  try {
    // 1. Reset to 50
    console.log('1️⃣  Resetiranje na 50 komada...');
    await request('PUT', '/inventory-update', {
      variant_id: VARIANT_ID,
      store_id: STORE_ID,
      in_stock: 50
    });
    const check1 = await request('GET', `/inventory-check?variant_id=${VARIANT_ID}&store_id=${STORE_ID}`);
    console.log(`   ✅ Početno stanje: ${check1.data.in_stock} komada\n`);

    // 2. First order - 5 items
    console.log('2️⃣  NARUDŽBA #1: 5x 4 Vrste Sira...');
    const order1 = await request('POST', '/complete-order', {
      items: [{ id: VARIANT_ID, quantity: 5, price: 12 }],
      total: 60
    });
    const check2 = await request('GET', `/inventory-check?variant_id=${VARIANT_ID}&store_id=${STORE_ID}`);
    console.log(`   ✅ Posle NARUDŽBE #1: ${check2.data.in_stock} komada (trebalo: 45)\n`);

    // 3. Second order - 3 items
    console.log('3️⃣  NARUDŽBA #2: 3x 4 Vrste Sira...');
    const order2 = await request('POST', '/complete-order', {
      items: [{ id: VARIANT_ID, quantity: 3, price: 12 }],
      total: 36
    });
    const check3 = await request('GET', `/inventory-check?variant_id=${VARIANT_ID}&store_id=${STORE_ID}`);
    console.log(`   ✅ Posle NARUDŽBE #2: ${check3.data.in_stock} komada (trebalo: 42)\n`);

    // 4. Third order - 10 items
    console.log('4️⃣  NARUDŽBA #3: 10x 4 Vrste Sira...');
    const order3 = await request('POST', '/complete-order', {
      items: [{ id: VARIANT_ID, quantity: 10, price: 12 }],
      total: 120
    });
    const check4 = await request('GET', `/inventory-check?variant_id=${VARIANT_ID}&store_id=${STORE_ID}`);
    console.log(`   ✅ Posle NARUDŽBE #3: ${check4.data.in_stock} komada (trebalo: 32)\n`);

    // 5. Final display
    console.log('📊 FINALNI REZULTATI:');
    console.log(`   Početno:          50 komada`);
    console.log(`   Posle NARUDŽBE #1: 45 komada (-5)`);
    console.log(`   Posle NARUDŽBE #2: 42 komada (-3)`);
    console.log(`   Posle NARUDŽBE #3: 32 komada (-10)`);
    console.log(`   ─────────────────────────`);
    console.log(`   Ukupno smanjeno:  18 komada`);
    console.log(`   Trenutno stanje:  ${check4.data.in_stock} komada`);

    if (check4.data.in_stock === 32) {
      console.log(`\n✅ SUCCESS - Sve narudžbe su ispravno smanjile zalihe!`);
    } else {
      console.log(`\n❌ GREŠKA - Konačno stanje nije tačno!`);
    }
  } catch (err) {
    console.error('❌ Error:', err.message);
  }
}

run();
