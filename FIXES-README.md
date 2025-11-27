# Restoran Una - POS Server Fixes

## Šta je popravljeno

### Problem
- `START-SERVER-WITH-BROWSER-SOCKET.bat` je pokušavao da pokrene dva servera istovremeno:
  - `server.js` na portu 3000
  - `cors-proxy-server.js` na portu 3001
- Ovo je izazivalo konflikte i zbunjenost
- Glavna funkcionalnost je već bila integrisana u `server.js`

### Rešenje
1. **Ispravljen `START-SERVER-WITH-BROWSER-SOCKET.bat`**
   - Sada pokreće samo glavni server
   - Uklonjen nepotreban CORS proxy server
   - Bolji error handling

2. **Kreiran novi `START-SERVER-FIXED.bat`**
   - Pojednostavljena verzija bez konflikata
   - Jasnije poruke
   - Bolje error handling

3. **Popravljeh `cors-proxy-server.js`**
   - Dodato automatsko prebacivanje na drugi port ako dođe do konflikta
   - Bolji error handling za port konflikte

4. **Kreiran `.env` fajl**
   - Konfiguracija za sve potrebne variable
   - Jasne instrukcije za podešavanje

## Kako koristiti

### Opcija 1: Koristi popravljeni batch file
```cmd
START-SERVER-FIXED.bat
```

### Opcija 2: Koristi originalni (sada popravljen)
```cmd
START-SERVER-WITH-BROWSER-SOCKET.bat
```

### Opcija 3: Direktno pokretanje
```cmd
node server.js
```

## Šta radi integrisani server (port 3000)

- ✅ **POS Terminal Interface** - `http://localhost:3000/loyverse-interface.html`
- ✅ **CORS Proxy** - `/loyverse/*` endpoint-ovi
- ✅ **Socket.IO** - Real-time sinhronizacija između uređaja
- ✅ **Inventory Management** - Automatsko smanjenje inventara
- ✅ **Health Check** - `http://localhost:3000/health`
- ✅ **Static Files** - Serviranje svih potrebnih fajlova

## Konfiguracija

Edituj `.env` fajl za podešavanje:
```env
# Obligatno: Postavi Loyverse token
LOYVERSE_TOKEN=your_token_here

# Opciono: Promeni port ako je potrebno
PORT=3000

# Opciono: Disable auto-browser opening
NO_BROWSER=true
```

## Podrška za različite uređaje

Server automatski omogućava pristup sa:
- **Localhost**: `http://localhost:3000`
- **LAN**: `http://192.168.x.x:3000` (bilo koji uređaj na mreži)
- **Mobile/Tablet**: Koristi LAN adresu
- **Multiple POS terminals**: Socket.IO sinhronizacija

## Problemi i rešenja

### Server neće da se pokrene
1. Proveri da li je port 3000 slobodan:
   ```cmd
   netstat -ano | findstr :3000
   ```

2. Zatvori postojeće Node procese:
   ```cmd
   taskkill /F /IM node.exe
   ```

### Ne može da se konektuje na Loyverse
1. Proveri token u `.env` fajlu
2. Testiraj konekciju: `http://localhost:3000/debug-token`

### Browser se ne otvara automatski
1. Postavi u `.env`: `NO_BROWSER=false`
2. Ili ručno idi na: `http://localhost:3000`

## Napredni endpoint-ovi

- `GET /health` - Server status
- `GET /system-info` - Sistemske informacije  
- `GET /loyverse-all-items` - Svi proizvodi sa paginacijom
- `POST /complete-order` - Kompletiranje narudžbe sa inventory update
- `GET /debug-token` - Token debug info
- `POST /shutdown` - Graceful shutdown

## Support

Ako imaš problema:
1. Proveri da li su svi npm package-i instalirani: `npm install`
2. Pokreni testove: `npm test`
3. Proveri logs u terminalu gde je pokrenuta server

Sada bi trebalo da radi bez konflikata! 🚀