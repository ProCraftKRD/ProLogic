/**
 * ProLogic Open-Source Root Test Runner Entrypoint
 * 
 * Top-level test harness entrypoint for developers, contributors, and CI systems.
 * Imports and executes all 19 test suites verifying the clean-room simulation engine,
 * CAD import/export pipeline, truth table generation, Boolean math workbench,
 * and Windows security/installer architecture.
 * 
 * Execution:
 *   npm test
 *   node -e "require('./dist/tests/runner').main()"
 */

import { main } from '../src/tests/runner';

if (require.main === module) {
  main().catch((err: any) => {
    console.error('Fatal test execution failure:', err);
    process.exit(1);
  });
}

export { main };
