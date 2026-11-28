import { StressHarnessReport } from './types.js';
export interface HarnessOptions {
    command: string;
    testFile?: string;
    runs: number;
    concurrency?: number;
    timeoutMs?: number;
    onProgress?: (completed: number, total: number, lastPassed: boolean) => void;
}
export declare class StressHarness {
    /**
     * Execute the target test command across multiple iterations to measure flakiness.
     */
    static execute(options: HarnessOptions): Promise<StressHarnessReport>;
}
//# sourceMappingURL=harness.d.ts.map