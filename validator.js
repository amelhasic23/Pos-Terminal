/**
 * Validator Module
 */

const validator = {
    /**
     * Validate URL format
     */
    validateUrl: (url) => {
        try {
            new URL(url);
            return true;
        } catch (error) {
            throw new Error(`Invalid URL: ${url}`);
        }
    },

    /**
     * Sanitize string input with enhanced CSP security
     */
    sanitizeString: (str) => {
        if (typeof str !== 'string') {
            return String(str || '');
        }
        return str
            .trim()
            .replace(/[<>\"']/g, '')
            .replace(/javascript:/gi, '')
            .replace(/data:/gi, '')
            .replace(/vbscript:/gi, '')
            .replace(/on\w+=/gi, '')
            .substring(0, 500);
    },

    /**
     * Validate and sanitize CSP nonce
     */
    validateCSPNonce: (nonce) => {
        if (!nonce) return null;
        // CSP nonce should be base64 encoded and at least 128 bits (16 bytes)
        const base64Pattern = /^[A-Za-z0-9+/]{21,}={0,2}$/;
        return base64Pattern.test(nonce) ? nonce : null;
    },

    /**
     * Sanitize HTML content for CSP compliance
     */
    sanitizeHTML: (html) => {
        if (typeof html !== 'string') return '';
        return html
            .replace(/<script[^>]*>.*?<\/script>/gis, '')
            .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
            .replace(/javascript:/gi, '')
            .replace(/vbscript:/gi, '');
    },

    /**
     * Validate JSON body
     */
    validateJsonBody: (data) => {
        if (!data || typeof data !== 'object') {
            throw new Error('Invalid JSON body');
        }
        try {
            JSON.stringify(data);
            return true;
        } catch (error) {
            throw new Error('Invalid JSON structure');
        }
    }
};

module.exports = validator;
