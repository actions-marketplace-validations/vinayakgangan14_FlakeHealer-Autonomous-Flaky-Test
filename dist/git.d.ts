import { PatchProposal, StressHarnessReport, VerificationResult } from './types.js';
export declare class GitManager {
    /**
     * Create a Git branch and commit the verified patch.
     */
    static createBranchAndCommit(patch: PatchProposal, reproductionReport: StressHarnessReport, verification: VerificationResult): Promise<{
        branchName: string;
        commitSha: string;
        prBody: string;
    } | null>;
    static generatePRMarkdown(patch: PatchProposal, reproduction: StressHarnessReport, verification: VerificationResult): string;
}
//# sourceMappingURL=git.d.ts.map