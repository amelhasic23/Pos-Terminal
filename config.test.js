import { describe, it, expect, beforeEach } from 'vitest';
import { Config, maskCredentials } from './config.js';

describe('Config Module', () => {
    describe('Config object', () => {
        it('should have required properties', () => {
            expect(Config).toHaveProperty('LOYVERSE_API');
            expect(Config).toHaveProperty('LOYVERSE_TOKEN');
            expect(Config).toHaveProperty('BIS_API');
            expect(Config).toHaveProperty('BIS_USER');
            expect(Config).toHaveProperty('BIS_PASS');
            expect(Config).toHaveProperty('BIS_FIRMA');
            expect(Config).toHaveProperty('LOG_LEVEL');
            expect(Config).toHaveProperty('TIMEOUT');
            expect(Config).toHaveProperty('RETRY_ATTEMPTS');
        });

        it('should have correct default values', () => {
            expect(Config.LOYVERSE_API).toBe('https://api.loyverse.com/v1.0');
            expect(Config.BIS_API).toBe('https://www.bis-erp.com/WSBIS_WEB/awws/internetProdaja');
            expect(Config.LOG_LEVEL).toBe('info');
            expect(Config.TIMEOUT).toBe(5000);
            expect(Config.RETRY_ATTEMPTS).toBe(3);
        });

        it('TIMEOUT should be a number', () => {
            expect(typeof Config.TIMEOUT).toBe('number');
        });

        it('RETRY_ATTEMPTS should be a number', () => {
            expect(typeof Config.RETRY_ATTEMPTS).toBe('number');
        });
    });

    describe('maskCredentials function', () => {
        it('should mask LOYVERSE_TOKEN', () => {
            const obj = { LOYVERSE_TOKEN: 'abcdefghijklmnop' };
            const masked = maskCredentials(obj);
            expect(masked.LOYVERSE_TOKEN).toBe('abcdefghij***');
        });

        it('should mask BIS_PASS', () => {
            const obj = { BIS_PASS: 'mypassword' };
            const masked = maskCredentials(obj);
            expect(masked.BIS_PASS).toBe('***');
        });

        it('should not modify original object', () => {
            const obj = { LOYVERSE_TOKEN: 'secret123', BIS_PASS: 'pass123' };
            const masked = maskCredentials(obj);
            expect(obj.LOYVERSE_TOKEN).toBe('secret123');
            expect(obj.BIS_PASS).toBe('pass123');
        });

        it('should handle empty credentials gracefully', () => {
            const obj = { LOYVERSE_TOKEN: '', BIS_PASS: '' };
            const masked = maskCredentials(obj);
            expect(masked.LOYVERSE_TOKEN).toBeDefined();
            expect(masked.BIS_PASS).toBe('');
        });

        it('should preserve other properties', () => {
            const obj = { OTHER_PROP: 'value', LOYVERSE_TOKEN: 'token123' };
            const masked = maskCredentials(obj);
            expect(masked.OTHER_PROP).toBe('value');
        });
    });
});
