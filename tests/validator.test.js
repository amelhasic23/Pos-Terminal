/**
 * Tests for validator.js module
 */
import { describe, it, expect, beforeEach } from 'vitest';

describe('Validator Module', () => {
    let validator;

    beforeEach(async () => {
        // Import validator module
        validator = await import('../validator.js');
        validator = validator.default || validator;
    });

    describe('validateUrl method', () => {
        it('should validate correct HTTP URLs', () => {
            expect(validator.validateUrl('http://example.com')).toBe(true);
            expect(validator.validateUrl('http://localhost:3000')).toBe(true);
            expect(validator.validateUrl('http://api.example.com/v1/test')).toBe(true);
        });

        it('should validate correct HTTPS URLs', () => {
            expect(validator.validateUrl('https://example.com')).toBe(true);
            expect(validator.validateUrl('https://api.loyverse.com/v1.0')).toBe(true);
            expect(validator.validateUrl('https://www.bis-erp.com/path')).toBe(true);
        });

        it('should validate URLs with query parameters', () => {
            expect(validator.validateUrl('https://example.com?param=value')).toBe(true);
            expect(validator.validateUrl('https://api.com/v1/items?limit=10&offset=0')).toBe(true);
        });

        it('should validate URLs with fragments', () => {
            expect(validator.validateUrl('https://example.com#section')).toBe(true);
            expect(validator.validateUrl('https://docs.com/api#authentication')).toBe(true);
        });

        it('should throw error for invalid URLs', () => {
            expect(() => validator.validateUrl('invalid-url')).toThrow('Invalid URL: invalid-url');
            expect(() => validator.validateUrl('not-a-url')).toThrow();
            expect(() => validator.validateUrl('')).toThrow();
            expect(() => validator.validateUrl(null)).toThrow();
            expect(() => validator.validateUrl(undefined)).toThrow();
        });

        it('should throw error for malformed URLs', () => {
            expect(() => validator.validateUrl('http://')).toThrow();
            expect(() => validator.validateUrl('https://')).toThrow();
            expect(() => validator.validateUrl('://example.com')).toThrow();
        });
    });

    describe('sanitizeString method', () => {
        it('should trim whitespace', () => {
            expect(validator.sanitizeString('  hello world  ')).toBe('hello world');
            expect(validator.sanitizeString('\n\ttest\n')).toBe('test');
        });

        it('should remove dangerous characters', () => {
            expect(validator.sanitizeString('hello<script>world')).toBe('helloscriptworld');
            expect(validator.sanitizeString('test"quote')).toBe('testquote');
            expect(validator.sanitizeString("test'quote")).toBe('testquote');
            expect(validator.sanitizeString('test>arrow')).toBe('testarrow');
        });

        it('should limit string length to 500 characters', () => {
            const longString = 'a'.repeat(600);
            const result = validator.sanitizeString(longString);
            
            expect(result.length).toBe(500);
            expect(result).toBe('a'.repeat(500));
        });

        it('should handle non-string inputs', () => {
            expect(validator.sanitizeString(123)).toBe('123');
            expect(validator.sanitizeString(true)).toBe('true');
            expect(validator.sanitizeString(null)).toBe('');
            expect(validator.sanitizeString(undefined)).toBe('');
            expect(validator.sanitizeString({})).toBe('[object Object]');
        });

        it('should handle empty string', () => {
            expect(validator.sanitizeString('')).toBe('');
        });

        it('should handle complex input with multiple issues', () => {
            const input = '   <script>alert("test")</script>   ';
            const expected = 'scriptalert(test)/script';
            
            expect(validator.sanitizeString(input)).toBe(expected);
        });
    });

    describe('validateJsonBody method', () => {
        it('should validate correct JSON objects', () => {
            expect(validator.validateJsonBody({})).toBe(true);
            expect(validator.validateJsonBody({ key: 'value' })).toBe(true);
            expect(validator.validateJsonBody({ nested: { key: 'value' } })).toBe(true);
            expect(validator.validateJsonBody({ array: [1, 2, 3] })).toBe(true);
        });

        it('should validate arrays as JSON', () => {
            expect(validator.validateJsonBody([])).toBe(true);
            expect(validator.validateJsonBody([1, 2, 3])).toBe(true);
            expect(validator.validateJsonBody([{ key: 'value' }])).toBe(true);
        });

        it('should handle complex objects', () => {
            const complexObj = {
                string: 'value',
                number: 42,
                boolean: true,
                null_value: null,
                array: [1, 'two', { three: 3 }],
                nested: {
                    deep: {
                        value: 'test'
                    }
                }
            };
            
            expect(validator.validateJsonBody(complexObj)).toBe(true);
        });

        it('should throw error for null input', () => {
            expect(() => validator.validateJsonBody(null)).toThrow('Invalid JSON body');
        });

        it('should throw error for undefined input', () => {
            expect(() => validator.validateJsonBody(undefined)).toThrow('Invalid JSON body');
        });

        it('should throw error for primitive types', () => {
            expect(() => validator.validateJsonBody('string')).toThrow('Invalid JSON body');
            expect(() => validator.validateJsonBody(123)).toThrow('Invalid JSON body');
            expect(() => validator.validateJsonBody(true)).toThrow('Invalid JSON body');
        });

        it('should handle circular references', () => {
            const obj = { key: 'value' };
            obj.circular = obj; // Create circular reference
            
            expect(() => validator.validateJsonBody(obj)).toThrow('Invalid JSON structure');
        });

        it('should handle objects with functions (not JSON serializable)', () => {
            const objWithFunction = {
                key: 'value',
                func: function() { return 'test'; }
            };
            
            // Functions are ignored in JSON.stringify, so this should still work
            expect(validator.validateJsonBody(objWithFunction)).toBe(true);
        });

        it('should handle objects with undefined values', () => {
            const objWithUndefined = {
                key: 'value',
                undefined_key: undefined
            };
            
            // undefined values are ignored in JSON.stringify, so this should work
            expect(validator.validateJsonBody(objWithUndefined)).toBe(true);
        });
    });
});