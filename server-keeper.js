#!/usr/bin/env node
/**
 * Server starter - pokrenuta server i čuva ga u memoriji
 */

const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 Pokrećem Loyverse CORS Proxy Server...\n');

const serverProcess = spawn('node', ['cors-proxy-server.js'], {
    cwd: __dirname,
    stdio: 'inherit',  // Naslediti stdout/stderr
    detached: false    // Ostati u procesu
});

serverProcess.on('exit', (code, signal) => {
    console.log(`\n⚠️  Server proces završen sa kodom ${code}, signal: ${signal}`);
    process.exit(code);
});

serverProcess.on('error', (err) => {
    console.error('❌ Greška pri pokretanju servera:', err);
    process.exit(1);
});

// Propusti sve signale server procesu
process.on('SIGINT', () => {
    console.log('\n⏹️  Zatvaranje servera...');
    serverProcess.kill('SIGINT');
});

process.on('SIGTERM', () => {
    console.log('\n⏹️  Primljen SIGTERM - zatvaranje...');
    serverProcess.kill('SIGTERM');
});
