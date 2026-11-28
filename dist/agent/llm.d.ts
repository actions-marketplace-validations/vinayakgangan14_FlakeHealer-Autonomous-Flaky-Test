import { FailureContext, PatchProposal } from '../types.js';
export interface LLMOptions {
    provider: 'gemini' | 'openai' | 'anthropic' | 'offline';
    apiKey?: string;
    modelName?: string;
}
export declare class AgenticHealer {
    /**
     * Request an autonomous patch for the flaky test failure context.
     */
    static generatePatch(context: FailureContext, options: LLMOptions): Promise<PatchProposal>;
    private static callGemini;
    private static callOpenAI;
    /**
     * Deterministic Offline Rule Engine (Heuristic Healer)
     * Handles top flaky patterns locally without requiring an API key.
     */
    private static generateOfflineHeuristicPatch;
    private static parseJsonResponse;
}
//# sourceMappingURL=llm.d.ts.map