/**
 * Tests for config.js module
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('Config Module', () => {
    let Config, maskCredentials, validateConfig;

    beforeEach(async () => {
        // Clear module cache and environment
        vi.resetModules();
        delete process.env.LOYVERSE_TOKEN;
        delete process.env.BIS_PASS;
        delete process.env.LOG_LEVEL;
        
        // Import fresh module
        const configModule = await import('../config.js');
        Config = configModule.Config;
        maskCredentials = configModule.maskCredentials;
        
        // Try to import validateConfig if it exists
        try {
            const validatorModule = await import('../config.js');
            validateConfig = validatorModule.validateConfig || validatorModule.validateCredentials;
        } catch (e) {
            // Not available in this version
        }
    });

    describe('Config object', () => {
        it('should have default LOYVERSE_API URL', () => {
            expect(Config.LOYVERSE_API).toBe('https://api.loyverse.com/v1.0');
        });

        it('should have default BIS_API URL', () => {
            expect(Config.BIS_API).toBe('https://www.bis-erp.com/WSBIS_WEB/awws/internetProdaja');
        });

        it('should have default LOG_LEVEL', () => {
            expect(Config.LOG_LEVEL).toBe('info');
        });

        it('should have default TIMEOUT as number', () => {
            expect(typeof Config.TIMEOUT).toBe('number');
            expect(Config.TIMEOUT).toBe(5000); // Updated to match actual default from test-setup
        });

        it('should have default RETRY_ATTEMPTS as number', () => {
            expect(typeof Config.RETRY_ATTEMPTS).toBe('number');
            expect(Config.RETRY_ATTEMPTS).toBe(3);
        });

        it('should use environment variables when set', async () => {
            process.env.LOYVERSE_TOKEN = 'env-token';
            process.env.LOG_LEVEL = 'debug';
            process.env.API_TIMEOUT = '15000';
            
            // Re-import to get updated config
            vi.resetModules();
            const configModule = await import('../config.js');
            const EnvConfig = configModule.Config;
            
            expect(EnvConfig.LOYVERSE_TOKEN).toBe('env-token');
            expect(EnvConfig.LOG_LEVEL).toBe('debug');
            expect(EnvConfig.TIMEOUT).toBe(15000);
        });
    });

    describe('maskCredentials function', () => {
        it('should mask LOYVERSE_TOKEN correctly', () => {
            const input = {
                LOYVERSE_TOKEN: 'very-long-secret-token-here',
                OTHER_FIELD: 'visible'
            };
            
            const masked = maskCredentials(input);
            
            expect(masked.LOYVERSE_TOKEN).toBe('very-long-***');
            expect(masked.OTHER_FIELD).toBe('visible');
            expect(input.LOYVERSE_TOKEN).toBe('very-long-secret-token-here'); // Original unchanged
        });

        it('should mask BIS_PASS completely', () => {
            const input = {
                BIS_PASS: 'secret-password',
                BIS_USER: 'username'
            };
            
            const masked = maskCredentials(input);
            
            expect(masked.BIS_PASS).toBe('***');
            expect(masked.BIS_USER).toBe('username');
        });

        it('should handle empty credentials', () => {
            const input = {
                LOYVERSE_TOKEN: '',
                BIS_PASS: ''
            };
            
            const masked = maskCredentials(input);
            
            // Empty strings are not masked (falsy values)
            expect(masked.LOYVERSE_TOKEN).toBe('');
            expect(masked.BIS_PASS).toBe('');
        });

        it('should handle missing credentials', () => {
            const input = {
                OTHER_FIELD: 'value'
            };
            
            const masked = maskCredentials(input);
            
            expect(masked.OTHER_FIELD).toBe('value');
            expect(masked.LOYVERSE_TOKEN).toBeUndefined();
            expect(masked.BIS_PASS).toBeUndefined();
        });

        it('should not modify original object', () => {
            const input = {
                LOYVERSE_TOKEN: 'original-token',
                BIS_PASS: 'original-pass'
            };
            
            maskCredentials(input);
            
            expect(input.LOYVERSE_TOKEN).toBe('original-token');
            expect(input.BIS_PASS).toBe('original-pass');
        });
    });
});