/**
 * Tests for logger.js module
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('Logger Module', () => {
    let Logger;
    let consoleSpy;

    beforeEach(async () => {
        vi.resetModules();
        
        // Mock console methods
        consoleSpy = {
            log: vi.fn(),
            warn: vi.fn(),
            error: vi.fn()
        };
        vi.stubGlobal('console', consoleSpy);
        
        // Import Logger class
        const loggerModule = await import('../logger.js');
        Logger = loggerModule.default || loggerModule;
    });

    describe('Logger instantiation', () => {
        it('should create logger with default level', () => {
            const logger = new Logger();
            expect(logger.level).toBe('info');
        });

        it('should create logger with custom level', () => {
            const logger = new Logger({ level: 'debug' });
            expect(logger.level).toBe('debug');
        });

        it('should have correct level hierarchy', () => {
            const logger = new Logger();
            expect(logger.levels.debug).toBe(0);
            expect(logger.levels.info).toBe(1);
            expect(logger.levels.warn).toBe(2);
            expect(logger.levels.error).toBe(3);
        });
    });

    describe('shouldLog method', () => {
        it('should allow logs at current level and above', () => {
            const logger = new Logger({ level: 'info' });
            
            expect(logger.shouldLog('debug')).toBe(false);
            expect(logger.shouldLog('info')).toBe(true);
            expect(logger.shouldLog('warn')).toBe(true);
            expect(logger.shouldLog('error')).toBe(true);
        });

        it('should work with debug level', () => {
            const logger = new Logger({ level: 'debug' });
            
            expect(logger.shouldLog('debug')).toBe(true);
            expect(logger.shouldLog('info')).toBe(true);
            expect(logger.shouldLog('warn')).toBe(true);
            expect(logger.shouldLog('error')).toBe(true);
        });

        it('should work with error level', () => {
            const logger = new Logger({ level: 'error' });
            
            expect(logger.shouldLog('debug')).toBe(false);
            expect(logger.shouldLog('info')).toBe(false);
            expect(logger.shouldLog('warn')).toBe(false);
            expect(logger.shouldLog('error')).toBe(true);
        });
    });

    describe('formatMessage method', () => {
        it('should format message with timestamp and level', () => {
            const logger = new Logger();
            const message = logger.formatMessage('info', 'Test message');
            
            expect(message).toMatch(/^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] \[INFO\] Test message$/);
        });

        it('should handle different log levels', () => {
            const logger = new Logger();
            
            expect(logger.formatMessage('debug', 'Debug msg')).toContain('[DEBUG] Debug msg');
            expect(logger.formatMessage('warn', 'Warn msg')).toContain('[WARN] Warn msg');
            expect(logger.formatMessage('error', 'Error msg')).toContain('[ERROR] Error msg');
        });
    });

    describe('Logging methods', () => {
        it('should log debug messages when level allows', () => {
            const logger = new Logger({ level: 'debug' });
            logger.debug('Debug message');
            
            expect(consoleSpy.log).toHaveBeenCalledWith(
                expect.stringContaining('[DEBUG] Debug message'),
                {}
            );
        });

        it('should not log debug messages when level too high', () => {
            const logger = new Logger({ level: 'info' });
            logger.debug('Debug message');
            
            expect(consoleSpy.log).not.toHaveBeenCalled();
        });

        it('should log info messages', () => {
            const logger = new Logger({ level: 'info' });
            logger.info('Info message');
            
            expect(consoleSpy.log).toHaveBeenCalledWith(
                expect.stringContaining('[INFO] Info message'),
                {}
            );
        });

        it('should log warn messages', () => {
            const logger = new Logger({ level: 'info' });
            logger.warn('Warning message');
            
            expect(consoleSpy.warn).toHaveBeenCalledWith(
                expect.stringContaining('[WARN] Warning message'),
                {}
            );
        });

        it('should log error messages', () => {
            const logger = new Logger({ level: 'info' });
            logger.error('Error message');
            
            expect(consoleSpy.error).toHaveBeenCalledWith(
                expect.stringContaining('[ERROR] Error message'),
                {}
            );
        });

        it('should handle data parameter', () => {
            const logger = new Logger({ level: 'debug' });
            const testData = { key: 'value', count: 42 };
            
            logger.info('Message with data', testData);
            
            expect(consoleSpy.log).toHaveBeenCalledWith(
                expect.stringContaining('[INFO] Message with data'),
                testData
            );
        });

        it('should work without data parameter', () => {
            const logger = new Logger();
            
            logger.info('Simple message');
            
            expect(consoleSpy.log).toHaveBeenCalledWith(
                expect.stringContaining('[INFO] Simple message'),
                {}
            );
        });
    });

    describe('Edge cases', () => {
        it('should handle empty messages', () => {
            const logger = new Logger();
            logger.info('');
            
            expect(consoleSpy.log).toHaveBeenCalledWith(
                expect.stringMatching(/^\[.*\] \[INFO\] $/),
                {}
            );
        });

        it('should handle null/undefined messages', () => {
            const logger = new Logger();
            
            logger.info(null);
            logger.info(undefined);
            
            expect(consoleSpy.log).toHaveBeenCalledTimes(2);
        });

        it('should handle invalid log level in shouldLog', () => {
            const logger = new Logger();
            
            expect(logger.shouldLog('invalid')).toBe(false);
        });
    });
});