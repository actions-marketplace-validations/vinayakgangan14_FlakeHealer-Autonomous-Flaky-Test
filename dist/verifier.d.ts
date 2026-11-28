import { PatchProposal, VerificationResult } from './types.js';
export interface VerifierOptions {
    command: string;
    testFile?: string;
    verifyRuns: number;
    concurrency?: number;
    onProgress?: (completed: number, total: number, lastPassed: boolean) => void;
}
export declare class StressVerifier {
    /**
     * Applies the candidate patch and tests it across the Monte Carlo stress crucible.
     */
    static verifyPatch(patch: PatchProposal, options: VerifierOptions): Promise<VerificationResult>;
}
//# sourceMappingURL=verifier.d.ts.map