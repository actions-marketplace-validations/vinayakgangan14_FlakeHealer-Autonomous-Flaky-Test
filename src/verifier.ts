import * as fs from 'node:fs';
import { PatchProposal, VerificationResult } from './types.js';
import { StressHarness } from './harness.js';

export interface VerifierOptions {
  command: string;
  testFile?: string;
  verifyRuns: number;
  concurrency?: number;
  onProgress?: (completed: number, total: number, lastPassed: boolean) => void;
}

export class StressVerifier {
  /**
   * Applies the candidate patch and tests it across the Monte Carlo stress crucible.
   */
  public static async verifyPatch(
    patch: PatchProposal,
    options: VerifierOptions
  ): Promise<VerificationResult> {
    const { command, testFile, verifyRuns, concurrency, onProgress } = options;

    // 1. Backup original file
    const backupContent = fs.readFileSync(patch.targetFile, 'utf8');

    try {
      // 2. Apply patch to file
      fs.writeFileSync(patch.targetFile, patch.patchedCode, 'utf8');

      // 3. Execute stress runs under load
      const report = await StressHarness.execute({
        command,
        testFile: testFile || patch.targetFile,
        runs: verifyRuns,
        concurrency,
        onProgress
      });

      // 4. Check if 100% of stress runs passed
      const verified = report.failedRuns === 0 && report.passedRuns === verifyRuns;

      if (!verified) {
        // Rollback on verification failure
        fs.writeFileSync(patch.targetFile, backupContent, 'utf8');
      }

      return {
        verified,
        totalStressRuns: verifyRuns,
        failedRuns: report.failedRuns,
        patch,
        iterationsAttempted: 1,
        details: verified
          ? `Successfully passed ${verifyRuns}/${verifyRuns} stress runs with 0% failure rate.`
          : `Patch failed ${report.failedRuns}/${verifyRuns} stress runs under chaos harness.`
      };
    } catch (err: any) {
      // Rollback on catastrophic error
      fs.writeFileSync(patch.targetFile, backupContent, 'utf8');
      return {
        verified: false,
        totalStressRuns: verifyRuns,
        failedRuns: verifyRuns,
        patch,
        iterationsAttempted: 1,
        details: `Verification threw an error: ${err.message}`
      };
    }
  }
}
