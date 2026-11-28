import { spawn } from 'node:child_process';
const child = spawn(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'tests/financial.integration.test.js'], {
  stdio: 'inherit',
  env: { ...process.env, M2_TEST_MONGODB_URI: process.env.M2_TEST_MONGODB_URI || 'mongodb://127.0.0.1:27018' },
});
child.on('exit', code => process.exit(code ?? 1));
child.on('error', () => process.exit(1));
