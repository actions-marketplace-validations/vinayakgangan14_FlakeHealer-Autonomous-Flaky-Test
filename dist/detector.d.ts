import { TestFailure } from './types.js';
export declare class TestOutputDetector {
    /**
     * Strip ANSI terminal escape sequences.
     */
    static stripAnsi(text: string): string;
    /**
     * Parse stdout/stderr to extract structured failure information.
     */
    static parseOutput(stdout: string, stderr: string): TestFailure | undefined;
}
//# sourceMappingURL=detector.d.ts.map