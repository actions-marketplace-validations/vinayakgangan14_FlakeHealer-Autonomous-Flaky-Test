import { FailureContext, TestFailure } from './types.js';
export declare class FlakeAnalyzer {
    /**
     * Extract code context and classify the likely root cause category.
     */
    static extractContext(failure: TestFailure, baseDir?: string): FailureContext | null;
    private static findFileRecursive;
}
//# sourceMappingURL=analyzer.d.ts.map