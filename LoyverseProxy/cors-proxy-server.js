/**
 * Optimized CORS Proxy Server za Loyverse - BIS ERP Integraciju
 * 
 * Pokretanje: node cors-proxy-server.js ili loyverse-proxy.exe
 * Browser URL: http://localhost:3001
 */

const http = require('http');
const https = require('https');
const url = require('url');
const { exec, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const PORT = 3001;
const LOYVERSE_API_BASE = 'https://api.loyverse.com/v1.0';
const LOYVERSE_TOKEN = 'd35608e47e1047dfabb0a23e34cf3252';

// Detect if running as standalone executable
const isStandalone = process.pkg !== undefined;
const appPath = isStandalone ? path.dirname(process.execPath) : __dirname;

// Detect launch method and show appropriate information
const launchMethod = process.env.LAUNCHED_BY_SMART_LAUNCHER ? 'Smart Launcher' : 
                    isStandalone ? 'Standalone Executable' : 'Direct Node.js';

console.log(`🚀 Starting Loyverse CORS Proxy Server...`);
console.log(`📁 App Path: ${appPath}`);
console.log(`🎯 Launch Method: ${launchMethod}`);
console.log(`⚙️  Mode: ${isStandalone ? 'Standalone Executable' : 'Node.js Script'}`);
console.log(`💻 Platform: ${os.platform()} ${os.arch()}`);

// Add launcher detection
function detectLauncher() {
    const parentProcess = process.env.LAUNCHED_BY_SMART_LAUNCHER;
    const hasPortableNode = fs.existsSync(path.join(appPath, 'nodejs', 'node.exe'));
    
    return {
        usedSmartLauncher: !!parentProcess,
        hasPortableNode: hasPortableNode,
        launchMethod: launchMethod
    };
}

// CORS headers - pre-computed for performance
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD',
    'Access-Control-Allow-Headers': 'Origin, X-Requested-With, Content-Type, Accept, Authorization',
    'Access-Control-Expose-Headers': '*',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Private-Network': 'true',
    'Access-Control-Max-Age': '86400'
};

// Enhanced status response with system info
const getStatusResponse = () => JSON.stringify({ 
    status: 'active',
    port: PORT,
    message: 'CORS Proxy Server is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0',
    mode: isStandalone ? 'standalone' : 'nodejs',
    platform: `${os.platform()} ${os.arch()}`,
    node_version: process.version,
    memory: process.memoryUsage()
});

// Enhanced auto-start functionality with executable support
function createAutoStartScript() {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    
    if (os.platform() === 'win32') {
        const scriptPath = path.join(appPath, `auto-start-proxy-${timestamp}.bat`);
        const executablePath = isStandalone ? process.execPath : `node "${path.join(appPath, 'cors-proxy-server.js')}"`;
        
        const scriptContent = `@echo off
title CORS Proxy Server - Auto Start
cd /d "${appPath}"
echo 🚀 Auto-starting CORS Proxy Server...
echo Executable: ${executablePath}
echo.
start "CORS Proxy" /min ${executablePath}
echo ✅ Server started in background
timeout /t 2 >nul
echo Opening browser...
start http://localhost:${PORT}
exit`;

        try {
            fs.writeFileSync(scriptPath, scriptContent, { encoding: 'utf8' });
            console.log('✅ Auto-start script created:', scriptPath);
            return scriptPath;
        } catch (error) {
            console.error('❌ Failed to create auto-start script:', error.message);
            return null;
        }
    } else {
        // Linux/macOS support
        const scriptPath = path.join(appPath, `auto-start-proxy-${timestamp}.sh`);
        const executablePath = isStandalone ? process.execPath : `node "${path.join(appPath, 'cors-proxy-server.js')}"`;
        
        const scriptContent = `#!/bin/bash
echo "🚀 Auto-starting CORS Proxy Server..."
cd "${appPath}"
${executablePath} &
sleep 2
echo "✅ Server started in background"
xdg-open http://localhost:${PORT} 2>/dev/null || open http://localhost:${PORT} 2>/dev/null || echo "Please open http://localhost:${PORT} in browser"
`;

        try {
            fs.writeFileSync(scriptPath, scriptContent, { encoding: 'utf8', mode: 0o755 });
            console.log('✅ Auto-start script created:', scriptPath);
            return scriptPath;
        } catch (error) {
            console.error('❌ Failed to create auto-start script:', error.message);
            return null;
        }
    }
}

const server = http.createServer((req, res) => {
    // Add logging for debugging
    if (req.url !== '/favicon.ico') {
        console.log(`📥 ${req.method} ${req.url} from ${req.headers.origin || req.headers.referer || 'unknown'}`);
    }

    // Quick OPTIONS handling (PNA-friendly)
    if (req.method === 'OPTIONS') {
        console.log('✅ CORS preflight handled');
        res.writeHead(204, { ...corsHeaders });
        res.end();
        return;
    }

    // Health/Status endpoints
    if (req.url === '/status') {
        const statusResponse = getStatusResponse();
        console.log('✅ Status check successful');
        // Support HEAD for lightweight probes
        if (req.method === 'HEAD') {
            res.writeHead(200, { 'Content-Type': 'application/json', ...corsHeaders });
            res.end();
            return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json', ...corsHeaders });
        res.end(statusResponse);
        return;
    }
    if (req.url === '/ping') {
        if (req.method === 'HEAD') {
            res.writeHead(200, { 'Content-Type': 'text/plain', ...corsHeaders });
            res.end();
            return;
        }
        res.writeHead(200, { 'Content-Type': 'text/plain', ...corsHeaders });
        res.end('pong');
        return;
    }

    // Quick favicon handling
    if (req.url === '/favicon.ico') {
        res.writeHead(204, corsHeaders);
        res.end();
        return;
    }

    // Optimized shutdown endpoint
    if (req.url === '/shutdown' && req.method === 'POST') {
        res.writeHead(200, { 'Content-Type': 'application/json', ...corsHeaders });
        res.end('{"message":"Shutdown request received","status":"ok"}');
        console.log('🛑 Shutdown request received');
        return;
    }

    // Add auto-start endpoint
    if (req.url === '/start' && req.method === 'POST') {
        console.log('🚀 Auto-start request received');
        
        try {
            // Create and execute auto-start script
            const scriptPath = createAutoStartScript();
            if (scriptPath) {
                const child = spawn('node', [scriptPath], {
                    detached: true,
                    stdio: 'ignore',
                    cwd: __dirname
                });
                
                child.unref();
                
                res.writeHead(200, { 'Content-Type': 'application/json', ...corsHeaders });
                res.end(JSON.stringify({
                    message: 'Auto-start initiated',
                    pid: child.pid,
                    status: 'starting'
                }));
            } else {
                throw new Error('Failed to create start script');
            }
        } catch (error) {
            console.error('❌ Auto-start failed:', error.message);
            res.writeHead(500, { 'Content-Type': 'application/json', ...corsHeaders });
            res.end(JSON.stringify({
                error: 'Auto-start failed',
                message: error.message || 'Server nije pronađen. Provjerite konfiguraciju i pokušajte ponovo.'
            }));
        }
        return;
    }

    // Add tablet auto-start endpoint
    if (req.url === '/tablet-start' && req.method === 'POST') {
        console.log('📱 Tablet auto-start request received');
        
        try {
            const startScript = path.join(__dirname, 'tablet-start.bat');
            const batchContent = `@echo off
title CORS Proxy Server - Tablet Mode
cd /d "${__dirname}"
echo 📱 Starting CORS Proxy Server for Tablet...
echo.
start "CORS Proxy" /min cmd /c "node cors-proxy-server.js"
echo ✅ Server starting in background...
timeout /t 2 >nul
exit`;

            fs.writeFileSync(startScript, batchContent, { encoding: 'utf8' });
            
            const child = spawn('cmd', ['/c', startScript], {
                detached: true,
                stdio: 'ignore',
                cwd: __dirname
            });
            
            child.unref();
            
            res.writeHead(200, { 'Content-Type': 'application/json', ...corsHeaders });
            res.end(JSON.stringify({
                message: 'Tablet auto-start initiated',
                status: 'starting',
                script: 'tablet-start.bat'
            }));
            
        } catch (error) {
            console.error('❌ Tablet auto-start failed:', error.message);
            res.writeHead(500, { 'Content-Type': 'application/json', ...corsHeaders });
            res.end(JSON.stringify({
                error: 'Tablet auto-start failed',
                message: error.message
            }));
        }
        return;
    }

    // Add process management endpoint
    if (req.url === '/manage' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json', ...corsHeaders });
        res.end(JSON.stringify({
            pid: process.pid,
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            platform: process.platform,
            nodeVersion: process.version
        }));
        return;
    }

    // Enhanced main page with tablet support
    if (req.url === '/' || req.url === '/test' || req.url === '/loyverse-interface.html') {
        const userAgent = req.headers['user-agent'] || '';
        const isMobile = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
        
        // Try multiple possible locations for the HTML file
        const possiblePaths = [
            path.join(appPath, 'loyverse-interface.html'),
            path.join(__dirname, 'loyverse-interface.html'),
            './loyverse-interface.html'
        ];
        
        let htmlContent = null;
        let htmlPath = null;
        
        for (const testPath of possiblePaths) {
            try {
                if (fs.existsSync(testPath)) {
                    htmlContent = fs.readFileSync(testPath, 'utf8');
                    htmlPath = testPath;
                    break;
                }
            } catch (error) {
                continue;
            }
        }
        
        if (htmlContent) {
            console.log(`✅ Serving HTML from: ${htmlPath}`);
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...corsHeaders });
            res.end(htmlContent);
        } else {
            console.error('❌ loyverse-interface.html not found in any location');
            res.writeHead(200, { 'Content-Type': 'text/html', ...corsHeaders });
            res.end(`
<!DOCTYPE html>
<html><head><title>Loyverse CORS Proxy</title></head>
<body>
<h1>🚀 CORS Proxy Server Active</h1>
<p>Server is running on port ${PORT}</p>
<p><strong>Mode:</strong> ${isStandalone ? 'Standalone Executable' : 'Node.js Script'}</p>
<p><strong>Error:</strong> loyverse-interface.html not found</p>
<p>Searched locations:</p>
<ul>
${possiblePaths.map(p => `<li>${p}</li>`).join('')}
</ul>
<a href="/status">Check Status</a>
</body></html>
            `);
        }
        return;
    }

    // Add system information endpoint
    if (req.url === '/system-info' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json', ...corsHeaders });
        res.end(JSON.stringify({
            mode: isStandalone ? 'standalone' : 'nodejs',
            platform: os.platform(),
            arch: os.arch(),
            nodeVersion: process.version,
            appPath: appPath,
            execPath: process.execPath,
            pid: process.pid,
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            cpus: os.cpus().length,
            totalMemory: os.totalmem(),
            freeMemory: os.freemem()
        }));
        return;
    }

    // Direct Loyverse API routing for cleaner integration
    if (req.url.startsWith('/loyverse/')) {
        const apiPath = req.url.replace('/loyverse', '');
        const targetUrl = `${LOYVERSE_API_BASE}${apiPath}`;
        
        console.log(`🔗 Direct Loyverse API: ${targetUrl}`);
        
        const isHttps = true;
        const options = {
            hostname: 'api.loyverse.com',
            port: 443,
            path: `/v1.0${apiPath}`,
            method: req.method,
            headers: {
                'Authorization': `Bearer ${LOYVERSE_TOKEN}`,
                'Accept': 'application/json',
                'User-Agent': 'Loyverse-CORS-Proxy/1.0'
            },
            timeout: 15000
        };

        // Forward additional headers from client
        const allowedHeaders = ['content-type', 'accept-language'];
        for (const [key, value] of Object.entries(req.headers)) {
            if (allowedHeaders.includes(key.toLowerCase())) {
                options.headers[key] = value;
            }
        }

        const proxyReq = https.request(options, (proxyRes) => {
            console.log(`✅ Loyverse API response: ${proxyRes.statusCode}`);
            
            // Add CORS headers to Loyverse API responses
            const responseHeaders = { ...proxyRes.headers, ...corsHeaders };
            res.writeHead(proxyRes.statusCode, responseHeaders);
            proxyRes.pipe(res);
        });

        proxyReq.on('error', (error) => {
            console.error(`❌ Loyverse API error:`, error.message);
            if (!res.headersSent) {
                res.writeHead(500, { 'Content-Type': 'application/json', ...corsHeaders });
                res.end(JSON.stringify({
                    error: 'Loyverse API error',
                    message: error.message
                }));
            }
        });

        proxyReq.on('timeout', () => {
            proxyReq.destroy();
            if (!res.headersSent) {
                res.writeHead(408, { 'Content-Type': 'application/json', ...corsHeaders });
                res.end('{"error":"Loyverse API timeout"}');
            }
        });

        // Handle request body for POST/PUT/PATCH
        if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
            req.pipe(proxyReq);
        } else {
            proxyReq.end();
        }
        return;
    }

    // Fast URL parsing and validation
    const parsedUrl = url.parse(req.url, true);
    const targetUrl = parsedUrl.query.url;

    // Log proxy requests
    if (targetUrl) {
        console.log(`🔗 Proxying to: ${targetUrl}`);
    }

    // Quick validation without verbose logging
    if (!targetUrl) {
        res.writeHead(400, { 'Content-Type': 'application/json', ...corsHeaders });
        res.end('{"error":"Missing URL parameter"}');
        return;
    }

    if (targetUrl === 'TARGET_URL') {
        res.writeHead(400, { 'Content-Type': 'application/json', ...corsHeaders });
        res.end('{"error":"Invalid placeholder URL"}');
        return;
    }

    // Optimized URL parsing
    let target;
    try {
        const decodedUrl = decodeURIComponent(targetUrl);
        target = url.parse(decodedUrl);
        if (!target.hostname || !target.protocol?.startsWith('http')) {
            throw new Error('Invalid URL format');
        }
    } catch (error) {
        res.writeHead(400, { 'Content-Type': 'application/json', ...corsHeaders });
        res.end(`{"error":"Invalid URL: ${error.message}"}`);
        return;
    }

    // Optimized proxy request
    const isHttps = target.protocol === 'https:';
    const httpModule = isHttps ? https : http;

    const options = {
        hostname: target.hostname,
        port: target.port || (isHttps ? 443 : 80),
        path: target.path,
        method: req.method,
        headers: {},
        timeout: 15000 // Reduced timeout for faster responses
    };

    // Efficient header forwarding
    for (const [key, value] of Object.entries(req.headers)) {
        if (key !== 'host') {
            options.headers[key] = value;
        }
    }
    // Keep connections alive when possible
    options.headers['Connection'] = options.headers['Connection'] || 'keep-alive';

    // Streamlined proxy request
    const proxyReq = httpModule.request(options, (proxyRes) => {
        console.log(`✅ Proxy response: ${proxyRes.statusCode} from ${targetUrl}`);
        res.writeHead(proxyRes.statusCode, { ...proxyRes.headers, ...corsHeaders });
        proxyRes.pipe(res);
    });

    // Enhanced proxy error handling
    proxyReq.on('error', (error) => {
        console.error(`❌ Proxy error for ${targetUrl}:`, error.message);
        if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json', ...corsHeaders });
            res.end(JSON.stringify({
                error: 'Proxy error',
                message: error.message || 'Server nije pronađen. Provjerite URL i pokušajte ponovo.'
            }));
        }
    });

    proxyReq.on('timeout', () => {
        proxyReq.destroy();
        if (!res.headersSent) {
            res.writeHead(408, { 'Content-Type': 'application/json', ...corsHeaders });
            res.end('{"error":"Request timeout"}');
        }
    });

    // If client disconnects early, abort upstream request
    req.on('aborted', () => {
        if (!proxyReq.destroyed) proxyReq.destroy();
    });
    res.on('close', () => {
        if (!proxyReq.destroyed) proxyReq.destroy();
    });

    // Efficient request body handling (include PATCH/DELETE as they may have bodies)
    const hasBody = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
    if (hasBody) {
        req.pipe(proxyReq);
    } else {
        proxyReq.end();
    }
});

// Optimize server settings
server.keepAliveTimeout = 5000;
server.headersTimeout = 6000;
server.timeout = 20000;

// Add graceful shutdown handling
process.on('SIGINT', () => {
    console.log('\n🛑 Gracefully shutting down CORS Proxy Server...');
    server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
    });
});

process.on('SIGTERM', () => {
    console.log('\n🛑 SIGTERM received, shutting down...');
    server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
    });
});

// Handle server errors
server.on('error', (error) => {
    console.error('❌ Server error:', error);
    if (error.code === 'EADDRINUSE') {
        console.error(`\n⚠️  Port ${PORT} is already in use!`);
        console.error(`Kill existing process with: netstat -ano | findstr :${PORT}`);
        console.error(`Then: taskkill /PID <PID> /F\n`);
        process.exit(1);
    } else if (error.code === 'EACCES') {
        console.error(`\n⚠️  Permission denied for port ${PORT}`);
        console.error(`Try using a port number above 1024 or run with administrator privileges\n`);
        process.exit(1);
    }
});

// Test server binding
const testServer = http.createServer();
testServer.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`\n❌ ERROR: Port ${PORT} is already in use!`);
        console.error(`Try: taskkill /F /IM node.exe (WARNING: kills all Node processes)`);
    }
});

testServer.listen(PORT, '0.0.0.0', () => {
    testServer.close(() => {
        server.listen(PORT, '0.0.0.0', () => {
            const launcherInfo = detectLauncher();
            
            console.log(`\n${`=`.repeat(70)}`);
            console.log(`🚀 LOYVERSE CORS PROXY SERVER ONLINE`);
            console.log(`${`=`.repeat(70)}`);
            console.log(`📍 Server URL: http://localhost:${PORT}`);
            console.log(`📍 Network URL: http://127.0.0.1:${PORT}`);
            console.log(`\n🌐 Web Interface:`);
            console.log(`   • Main Interface: http://localhost:${PORT}/`);
            console.log(`   • Direct Access: http://localhost:${PORT}/loyverse-interface.html`);
            console.log(`\n🔗 API Endpoints:`);
            console.log(`   • Status: http://localhost:${PORT}/status`);
            console.log(`   • System Info: http://localhost:${PORT}/system-info`);
            console.log(`   • Loyverse API: http://localhost:${PORT}/loyverse/items`);
            console.log(`\n⚙️  Configuration:`);
            console.log(`   • Launch Method: ${launcherInfo.launchMethod}`);
            console.log(`   • Mode: ${isStandalone ? 'Standalone Executable' : 'Node.js Script'}`);
            if (launcherInfo.hasPortableNode) {
                console.log(`   • Portable Node.js: Available`);
            }
            console.log(`   • Port: ${PORT}`);
            console.log(`   • Process ID: ${process.pid}`);
            console.log(`   • App Path: ${appPath}`);
            console.log(`   • Platform: ${os.platform()} ${os.arch()}`);
            console.log(`   • Node Version: ${process.version}`);
            
            console.log(`\n✅ Server ready for connections on all interfaces (0.0.0.0:${PORT})`);
            
            if (isStandalone) {
                console.log(`💡 STANDALONE MODE: No Node.js installation required!`);
            } else if (launcherInfo.hasPortableNode) {
                console.log(`💡 PORTABLE MODE: Using downloaded Node.js from Smart Launcher!`);
            }
            
            console.log(`💡 IMPORTANT: Open http://localhost:${PORT} in your browser now!\n`);
            
            // Show launcher tip if not using smart launcher
            if (!launcherInfo.usedSmartLauncher && !isStandalone) {
                console.log(`💡 TIP: Use LAUNCH-LOYVERSE-PROXY.bat for easier startup!`);
            }
            
            console.log(`${`=`.repeat(70)}\n`);
            
            // Auto-open browser in standalone mode
            if (isStandalone && os.platform() === 'win32') {
                setTimeout(() => {
                    exec(`start http://localhost:${PORT}`, (error) => {
                        if (error) {
                            console.log('Could not auto-open browser, please visit http://localhost:3001 manually');
                        }
                    });
                }, 2000);
            }
        });
    });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught exception:', error.message);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled rejection at:', promise, 'reason:', reason);
    process.exit(1);
});
