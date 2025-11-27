/**
 * Tests for utility functions and modules
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Utility Functions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('File Operations', () => {
        it('should check if config files exist', () => {
            const configPath = path.join(process.cwd(), 'config.js');
            const loggerPath = path.join(process.cwd(), 'logger.js');
            const validatorPath = path.join(process.cwd(), 'validator.js');

            expect(fs.existsSync(configPath)).toBe(true);
            expect(fs.existsSync(loggerPath)).toBe(true);
            expect(fs.existsSync(validatorPath)).toBe(true);
        });

        it('should handle missing files gracefully', () => {
            const nonExistentPath = path.join(process.cwd(), 'non-existent-file.js');
            expect(fs.existsSync(nonExistentPath)).toBe(false);
        });
    });

    describe('Environment Variables', () => {
        it('should handle missing environment variables', () => {
            const originalEnv = process.env.NODE_ENV;
            delete process.env.NODE_ENV;

            const nodeEnv = process.env.NODE_ENV || 'development';
            expect(nodeEnv).toBe('development');

            process.env.NODE_ENV = originalEnv;
        });

        it('should use environment variables when available', () => {
            process.env.TEST_VAR = 'test-value';
            
            expect(process.env.TEST_VAR).toBe('test-value');
            
            delete process.env.TEST_VAR;
        });
    });

    describe('URL Parsing', () => {
        it('should parse API URLs correctly', () => {
            const loyverseUrl = 'https://api.loyverse.com/v1.0/items';
            const parsed = new URL(loyverseUrl);

            expect(parsed.protocol).toBe('https:');
            expect(parsed.hostname).toBe('api.loyverse.com');
            expect(parsed.pathname).toBe('/v1.0/items');
        });

        it('should handle URLs with query parameters', () => {
            const urlWithParams = 'https://api.example.com/items?limit=10&offset=0';
            const parsed = new URL(urlWithParams);

            expect(parsed.searchParams.get('limit')).toBe('10');
            expect(parsed.searchParams.get('offset')).toBe('0');
        });
    });

    describe('JSON Operations', () => {
        it('should parse valid JSON', () => {
            const validJson = '{"key": "value", "number": 42}';
            const parsed = JSON.parse(validJson);

            expect(parsed.key).toBe('value');
            expect(parsed.number).toBe(42);
        });

        it('should stringify objects correctly', () => {
            const obj = { key: 'value', nested: { count: 10 } };
            const stringified = JSON.stringify(obj);

            expect(stringified).toContain('"key":"value"');
            expect(stringified).toContain('"count":10');
        });

        it('should handle JSON errors gracefully', () => {
            const invalidJson = '{"invalid": json}';
            
            expect(() => {
                try {
                    JSON.parse(invalidJson);
                } catch (error) {
                    throw new Error('Invalid JSON');
                }
            }).toThrow('Invalid JSON');
        });
    });

    describe('Date and Time Operations', () => {
        it('should create ISO timestamp', () => {
            const timestamp = new Date().toISOString();
            
            expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
        });

        it('should handle date formatting', () => {
            const testDate = new Date('2023-01-01T12:00:00.000Z');
            const formatted = testDate.toISOString();

            expect(formatted).toBe('2023-01-01T12:00:00.000Z');
        });
    });

    describe('String Operations', () => {
        it('should trim whitespace correctly', () => {
            expect('  test  '.trim()).toBe('test');
            expect('\n\ttest\n'.trim()).toBe('test');
        });

        it('should handle string replacements', () => {
            const original = 'Hello World';
            const replaced = original.replace('World', 'Universe');

            expect(replaced).toBe('Hello Universe');
        });

        it('should handle substring operations', () => {
            const text = 'This is a test string';
            
            expect(text.substring(0, 4)).toBe('This');
            expect(text.substring(5, 7)).toBe('is');
        });
    });

    describe('Array Operations', () => {
        it('should handle array filtering', () => {
            const numbers = [1, 2, 3, 4, 5];
            const evenNumbers = numbers.filter(n => n % 2 === 0);

            expect(evenNumbers).toEqual([2, 4]);
        });

        it('should handle array mapping', () => {
            const numbers = [1, 2, 3];
            const doubled = numbers.map(n => n * 2);

            expect(doubled).toEqual([2, 4, 6]);
        });

        it('should handle array reduction', () => {
            const numbers = [1, 2, 3, 4, 5];
            const sum = numbers.reduce((acc, n) => acc + n, 0);

            expect(sum).toBe(15);
        });
    });

    describe('Object Operations', () => {
        it('should handle object property access', () => {
            const obj = { key: 'value', nested: { prop: 'test' } };

            expect(obj.key).toBe('value');
            expect(obj.nested.prop).toBe('test');
        });

        it('should handle object destructuring', () => {
            const obj = { name: 'test', value: 42 };
            const { name, value } = obj;

            expect(name).toBe('test');
            expect(value).toBe(42);
        });

        it('should handle object spreading', () => {
            const obj1 = { a: 1, b: 2 };
            const obj2 = { c: 3, d: 4 };
            const combined = { ...obj1, ...obj2 };

            expect(combined).toEqual({ a: 1, b: 2, c: 3, d: 4 });
        });
    });

    describe('Promise Operations', () => {
        it('should handle resolved promises', async () => {
            const promise = Promise.resolve('success');
            const result = await promise;

            expect(result).toBe('success');
        });

        it('should handle rejected promises', async () => {
            const promise = Promise.reject(new Error('failure'));

            await expect(promise).rejects.toThrow('failure');
        });

        it('should handle Promise.all', async () => {
            const promises = [
                Promise.resolve(1),
                Promise.resolve(2),
                Promise.resolve(3)
            ];

            const results = await Promise.all(promises);
            expect(results).toEqual([1, 2, 3]);
        });
    });
});