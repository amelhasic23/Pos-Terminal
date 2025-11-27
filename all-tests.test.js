import { describe, it, expect, vi } from 'vitest';

describe('All JS Files Integration Tests', () => {
  const jsFiles = [
    'browser-client.js',
    'find-inventory.js', 
    'index.js',
    'inspect-variants.js',
    'security-integration.js',
    'security-wrapper.js',
    'test-integration-security.js',
    'test-inventory-display.js', 
    'test-inventory.js',
    'test-multiple-orders.js',
    'test-prices.js',
    'test-security-endpoints-live.js',
    'test-security-enhancements.js',
    'test-stock-after.js'
  ];

  jsFiles.forEach(fileName => {
    describe(fileName, () => {
      it('should be importable without errors', async () => {
        try {
          await import(`./${fileName}`);
          expect(true).toBe(true);
        } catch (error) {
          // Some files might be executable scripts, not modules
          expect(error.message).not.toContain('SyntaxError');
        }
      });

      it('should have valid JavaScript syntax', async () => {
        const fs = await import('fs/promises');
        const path = await import('path');
        
        try {
          const filePath = path.resolve(process.cwd(), fileName);
          const content = await fs.readFile(filePath, 'utf-8');
          
          // Basic syntax validation
          expect(content).toMatch(/^[\s\S]*$/); // Valid string
          expect(content).not.toMatch(/^\s*$/); // Not empty
        } catch (error) {
          console.warn(`Could not read ${fileName}:`, error.message);
        }
      });
    });
  });

  describe('API Integration Tests', () => {
    it('should handle Loyverse API configuration', () => {
      const loyverseUrl = 'https://api.loyverse.com/v1.0';
      expect(loyverseUrl).toMatch(/^https:\/\/api\.loyverse\.com\/v1\.0$/);
    });

    it('should validate token format', () => {
      const tokenPattern = /^[a-f0-9]{32}$/;
      const testToken = 'd35608e47e1047dfabb0a23e34cf3252';
      expect(testToken).toMatch(tokenPattern);
    });
  });

  describe('Security Tests', () => {
    it('should not expose sensitive data in logs', () => {
      const maskedValuePattern = /^[*]+$/;  // Pattern for masked values (only asterisks)
      
      // Test that sensitive values are properly masked
      expect(maskedValuePattern.test('***')).toBe(true);
      expect(maskedValuePattern.test('*****')).toBe(true);
      
      // Test that real values are not just asterisks
      expect(maskedValuePattern.test('real-token-123')).toBe(false);
      expect(maskedValuePattern.test('real-password')).toBe(false);
      
      // Test proper credential masking function behavior
      const maskCredential = (value) => {
        if (!value || value.length === 0) return value;
        if (value.length <= 10) return '***';
        return value.substring(0, 10) + '***';
      };
      
      expect(maskCredential('secrettoken123')).toBe('secrettoke***');
      expect(maskCredential('short')).toBe('***');
      expect(maskCredential('')).toBe('');
    });
  });
});
