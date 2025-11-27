# Restoran Una - POS Terminal System

[![Node.js](https://img.shields.io/badge/Node.js-18.x-green.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.18-blue.svg)](https://expressjs.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Napredni POS (Point of Sale) terminal sistem za Restoran Una sa integracijom za Loyverse POS API. Sistem omogućava upravljanje inventarom, procesiranje narudžbi i real-time sinhronizaciju između više uređaja.

## ✨ Ključne funkcionalnosti

- 🖥️ **Web-baziran POS interfejs** - Responzivno korisničko sučelje
- 🔄 **Real-time sinhronizacija** - Socket.IO za komunikaciju između uređaja
- 📦 **Automatsko upravljanje inventarom** - Smanjenje stock-a nakon svake narudžbe
- 🌐 **CORS Proxy** - Bezbedan pristup Loyverse API-ju
- 🛡️ **Sigurnosne funkcije** - CSP, input validacija, rate limiting
- 📱 **Multi-device podrška** - Desktop, tablet i mobile uređaji
- 🔌 **RESTful API** - Kompletna backend integracija

## 🚀 Brza instalacija

### Prethodne potrebe
- Node.js (v18 ili noviji)
- npm paket manager
- Loyverse merchant account i API token

### 1. Kloniraj repozitorij
```bash
git clone https://github.com/amelhasic23/Restoran-Una.git
cd Restoran-Una
```

### 2. Instaliraj dependecies
```bash
npm install
```

### 3. Konfiguracija
Kreiraj `.env` fajl ili koristi postojeći:
```env
LOYVERSE_TOKEN=your_loyverse_token_here
PORT=3000
NODE_ENV=production
LOG_LEVEL=info
```

### 4. Pokreni server
```bash
# Jednostavno pokretanje
npm start

# Ili koristi batch file (Windows)
START-SERVER-FIXED.bat
```

## 💻 Korišćenje

Nakon pokretanja servera, pristupaj POS terminalu na:
- **Lokalno**: http://localhost:3000
- **LAN pristup**: http://[your-ip]:3000
- **POS Interface**: http://localhost:3000/loyverse-interface.html

### Glavni endpoint-ovi:

| Endpoint | Metoda | Opis |
|----------|--------|------|
| `/` | GET | Glavna stranica |
| `/health` | GET | Status servera |
| `/loyverse-interface.html` | GET | POS terminal interface |
| `/loyverse/*` | Proxy | Loyverse API proxy |
| `/complete-order` | POST | Procesiranje narudžbe |
| `/loyverse-all-items` | GET | Lista svih proizvoda |

## 🏗️ Arhitektura

```
├── server.js                 # Glavni Express server
├── cors-proxy-server.js      # Standalone CORS proxy
├── config.js                 # Konfiguracija i sigurnost
├── logger.js                 # Logging sistem
├── validator.js              # Input validacija
├── port-manager.js           # Port management
├── assets/                   # Frontend assets
│   ├── pos-client-ui.js      # POS UI komponente
│   ├── pos-enhancements.js   # UI poboljšanja
│   └── responsive-loader.js  # Responsive design
├── tests/                    # Unit i integration testovi
└── LoyverseProxy/           # Proxy server komponente
```

## 🧪 Testiranje

```bash
# Pokreni sve testove
npm test

# Vitest sa UI
npm run test:ui

# Test coverage
npm run test:coverage

# Sigurnosni testovi
npm run security:check
```

## 🔧 Napredna konfiguracija

### Environment varijable:
```env
# Obavezno
LOYVERSE_TOKEN=your_token_here

# Opciono
PORT=3000
HOST=0.0.0.0
NODE_ENV=production
LOG_LEVEL=debug
NO_BROWSER=false
CORS_ORIGIN=*
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX=100
```

### Batch file-ovi (Windows):
- `QUICK-START.bat` - Brzo pokretanje
- `START-SERVER-FIXED.bat` - Stabilno pokretanje
- `DIAGNOSE-POS.bat` - Dijagnostika problema
- `SETUP-FIREWALL.bat` - Firewall konfiguracija

## 🛠️ Development

```bash
# Development mod sa auto-reload
npm run dev

# Build executable
npm run build

# Diagnosis
npm run diagnose
```

### API testiranje:
```bash
# Test osnovnih endpoint-ova
node check-endpoints.js

# Test inventory sistema
node test-inventory.js

# Test kompletnog workflow-a
node test-checkout-workflow.js
```

## 🔒 Sigurnost

- **CSP (Content Security Policy)** - Zaštita od XSS napada
- **Input validacija** - Sanitization svih korisničkih unosa
- **Rate limiting** - Zaštita od DDoS napada
- **CORS konfiguracija** - Kontrola cross-origin pristupa
- **JWT token validacija** - Bezbedna Loyverse API komunikacija

## 🤝 Contribuiranje

1. Fork repozitorij
2. Kreiraj feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit promene (`git commit -m 'Add some AmazingFeature'`)
4. Push u branch (`git push origin feature/AmazingFeature`)
5. Otvori Pull Request

## 📋 Roadmap

- [ ] Multi-jezik podrška
- [ ] Offline mod funkcionalnost
- [ ] Advanced reporting
- [ ] Loyalty program integracija
- [ ] Printer integracija
- [ ] Backup i restore funkcionalnost

## 🐛 Troubleshooting

### Uobičajeni problemi:

**Server se neće pokrenuti:**
```bash
# Proveri da li je port slobodan
netstat -ano | findstr :3000

# Zatvori postojeće Node procese  
taskkill /F /IM node.exe
```

**Loyverse konekcija ne radi:**
```bash
# Testiraj token
curl http://localhost:3000/debug-token
```

**Browser se ne otvara automatski:**
- Postavi `NO_BROWSER=false` u .env fajlu
- Ili ručno idi na http://localhost:3000

## 📄 Licenca

MIT License - vidi [LICENSE](LICENSE) fajl za detalje.

## 👥 Tim

- **Developer**: [amelhasic23](https://github.com/amelhasic23)
- **Restoran Una** - POS terminal sistem

## 📞 Podrška

Za pitanja i podršku:
- Otvori [GitHub Issue](https://github.com/amelhasic23/Restoran-Una/issues)
- Email: [Vaš email]
- Discord/Slack: [Vaš kanal]

---

**Made with ❤️ for Restoran Una**