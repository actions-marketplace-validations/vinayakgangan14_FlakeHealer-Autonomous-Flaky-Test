export interface TestFailure {
    testName: string;
    testFile: string;
    line?: number;
    column?: number;
    errorMessage: string;
    stackTrace: string;
    durationMs?: number;
    runner: 'vitest' | 'jest' | 'pytest' | 'playwright' | 'custom';
}
export interface RunIterationResult {
    iteration: number;
    passed: boolean;
    durationMs: number;
    stdout: string;
    stderr: string;
    exitCode: number;
    failure?: TestFailure;
}
export interface StressHarnessReport {
    targetCommand: string;
    testFile?: string;
    totalRuns: number;
    passedRuns: number;
    failedRuns: number;
    flakeRate: number;
    isConfirmedFlake: boolean;
    failures: TestFailure[];
    durations: number[];
    averageDurationMs: number;
}
export interface FailureContext {
    targetFile: string;
    targetFileContent: string;
    failingSnippet: string;
    lineStart: number;
    lineEnd: number;
    failure: TestFailure;
    category: 'race_condition' | 'timeout' | 'state_leak' | 'resource_contention' | 'unknown';
}
export interface PatchProposal {
    patchId: string;
    explanation: string;
    rootCause: string;
    targetFile: string;
    originalCode: string;
    patchedCode: string;
    gitDiff: string;
}
export interface VerificationResult {
    verified: boolean;
    totalStressRuns: number;
    failedRuns: number;
    patch: PatchProposal;
    iterationsAttempted: number;
    details: string;
}
export interface HealerConfig {
    command: string;
    testFile?: string;
    reproduceRuns: number;
    verifyRuns: number;
    concurrency: number;
    llmProvider: 'gemini' | 'openai' | 'anthropic' | 'offline';
    apiKey?: string;
    modelName?: string;
    autoGitBranch: boolean;
    verbose: boolean;
}
//# sourceMappingURL=types.d.ts.map