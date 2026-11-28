"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StressHarness = void 0;
const node_child_process_1 = require("node:child_process");
const node_util_1 = require("node:util");
const detector_js_1 = require("./detector.js");
const execAsync = (0, node_util_1.promisify)(node_child_process_1.exec);
class StressHarness {
    /**
     * Execute the target test command across multiple iterations to measure flakiness.
     */
    static async execute(options) {
        const { command, testFile, runs, concurrency = 1, timeoutMs = 30000, onProgress } = options;
        const results = [];
        const failures = [];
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
            let failure;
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
            }
            catch (err) {
                passed = false;
                stdout = err.stdout || '';
                stderr = err.stderr || '';
                exitCode = err.code ?? 1;
                failure = detector_js_1.TestOutputDetector.parseOutput(stdout, stderr);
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
exports.StressHarness = StressHarness;
//# sourceMappingURL=harness.js.map