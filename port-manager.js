/**
 * Port Manager - Resolves port conflicts automatically
 */

const net = require('net');

class PortManager {
    static async checkPortAvailability(port) {
        return new Promise((resolve) => {
            const server = net.createServer();
            
            server.listen(port, (err) => {
                if (err) {
                    resolve(false);
                } else {
                    server.once('close', () => resolve(true));
                    server.close();
                }
            });
            
            server.on('error', () => resolve(false));
        });
    }

    static async findAvailablePort(startPort, maxTries = 10) {
        for (let port = startPort; port < startPort + maxTries; port++) {
            if (await this.checkPortAvailability(port)) {
                return port;
            }
        }
        throw new Error(`No available ports found starting from ${startPort}`);
    }

    static async killProcessOnPort(port) {
        return new Promise((resolve) => {
            const { exec } = require('child_process');
            const command = process.platform === 'win32' 
                ? `netstat -ano | findstr :${port} | findstr LISTENING`
                : `lsof -ti:${port}`;

            exec(command, (error, stdout) => {
                if (error || !stdout.trim()) {
                    resolve(false);
                    return;
                }

                if (process.platform === 'win32') {
                    const lines = stdout.trim().split('\n');
                    const pids = lines.map(line => {
                        const parts = line.trim().split(/\s+/);
                        return parts[parts.length - 1];
                    }).filter(pid => pid && !isNaN(pid));

                    if (pids.length > 0) {
                        exec(`taskkill /F /PID ${pids.join(' /PID ')}`, (killError) => {
                            resolve(!killError);
                        });
                    } else {
                        resolve(false);
                    }
                } else {
                    const pids = stdout.trim().split('\n').filter(pid => pid && !isNaN(pid));
                    if (pids.length > 0) {
                        exec(`kill -9 ${pids.join(' ')}`, (killError) => {
                            resolve(!killError);
                        });
                    } else {
                        resolve(false);
                    }
                }
            });
        });
    }
}

module.exports = PortManager;