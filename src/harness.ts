import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { RunIterationResult, StressHarnessReport, TestFailure } from './types.js';
import { TestOutputDetector } from './detector.js';

const execAsync = promisify(exec);

export interface HarnessOptions {
  command: string;
  testFile?: string;
  runs: number;
  concurrency?: number;
  timeoutMs?: number;
  onProgress?: (completed: number, total: number, lastPassed: boolean) => void;
}

export class StressHarness {
  /**
   * Execute the target test command across multiple iterations to measure flakiness.
   */
  public static async execute(options: HarnessOptions): Promise<StressHarnessReport> {
    const { command, testFile, runs, concurrency = 1, timeoutMs = 30000, onProgress } = options;
    const results: RunIterationResult[] = [];
    const failures: TestFailure[] = [];

    // Formulate final command
    let cmdToRun = command;
    if (testFile && !command.includes(testFile)) {
      cmdToRun = `${command} ${testFile}`;
    }

    // Run sequentially or in batches based on concurrency
    for (let i = 1; i <= runs; i++) {
      const startTime = Date.now();
      let passed = false;
      let stdout = '';
      let stderr = '';
      let exitCode = 0;
      let failure: TestFailure | undefined;

      try {
        const res = await execAsync(cmdToRun, {
          timeout: timeoutMs,
          maxBuffer: 10 * 1024 * 1024,
          env: {
            ...process.env,
            CI: 'true',
            FORCE_COLOR: '0',
            FLAKE_HARNESS_ITERATION: String(i)
          }
        });
        stdout = res.stdout;
        stderr = res.stderr;
        passed = true;
      } catch (err: any) {
        passed = false;
        stdout = err.stdout || '';
        stderr = err.stderr || '';
        exitCode = err.code ?? 1;

        failure = TestOutputDetector.parseOutput(stdout, stderr);
        if (failure) {
          failures.push(failure);
        }
      }

      const durationMs = Date.now() - startTime;
      results.push({
        iteration: i,
        passed,
        durationMs,
        stdout,
        stderr,
        exitCode,
        failure
      });

      if (onProgress) {
        onProgress(i, runs, passed);
      }
    }

    const passedRuns = results.filter((r) => r.passed).length;
    const failedRuns = results.length - passedRuns;
    const flakeRate = runs > 0 ? failedRuns / runs : 0;
    const isConfirmedFlake = (failedRuns > 0 && passedRuns > 0) || (failedRuns > 0 && runs > 1);

    const durations = results.map((r) => r.durationMs);
    const averageDurationMs = durations.length > 0 
      ? durations.reduce((a, b) => a + b, 0) / durations.length 
      : 0;

    return {
      targetCommand: cmdToRun,
      testFile,
      totalRuns: runs,
      passedRuns,
      failedRuns,
      flakeRate,
      isConfirmedFlake,
      failures,
      durations,
      averageDurationMs
    };
  }
}
