import { vi } from 'vitest';

// Global test setup
global.console = {
  ...console,
  log: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn()
};

// Mock environment variables
process.env.NODE_ENV = 'test';
process.env.LOYVERSE_TOKEN = 'd35608e47e1047dfabb0a23e34cf3252';
process.env.API_TIMEOUT = '5000';

// Global error handler for unhandled promises
process.on('unhandledRejection', (error) => {
  console.error('Unhandled promise rejection:', error);
});
