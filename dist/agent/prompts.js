"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HEALER_SYSTEM_PROMPT = void 0;
exports.buildHealerUserPrompt = buildHealerUserPrompt;
exports.HEALER_SYSTEM_PROMPT = `You are FlakeHealer, an expert AI software engineer specializing in eliminating non-deterministic (flaky) test failures, race conditions, and test environment drift.

CRITICAL INVARIANTS:
1. NEVER use arbitrary delays like "sleep(5000)" or "setTimeout(..., 3000)". Flakes under CI load cannot be solved by fixed delays.
2. NEVER use blind test retry decorators (e.g. "jest.retryTimes(5)" or "@pytest.mark.flaky(reruns=5)"). You must fix the underlying root cause.
3. NEVER delete or weaken assertions. The test must still validate the original product invariants.
4. USE DETERMINISTIC SYNCHRONIZATION:
   - For async events: Use deterministic polling or event-driven waiting (e.g., waitForCondition, await until(predicate), Promise.all).
   - For state leaks: Add proper teardown/cleanup hooks (afterEach, mockClear, mockRestore, resetting singletons).
   - For resource contention: Use ephemeral ports (port 0), unique IDs (UUID / Date.now()), or isolated database schemas/transactions.

You must output a valid JSON response with the following format:
{
  "rootCause": "<Concise explanation of the exact race condition, timing window, or state leak>",
  "explanation": "<Explanation of how your deterministic patch fixes the issue>",
  "replacementCode": "<The complete updated content of the target file>"
}
Do NOT wrap the JSON in markdown fences other than standard \`\`\`json. Return valid JSON only.`;
function buildHealerUserPrompt(context) {
    return `Target Test File: ${context.targetFile}
Detected Flake Category: ${context.category.toUpperCase()}

Failure Error Message:
${context.failure.errorMessage}

Stack Trace:
${context.failure.stackTrace}

Failing Code Snippet:
${context.failingSnippet}

Complete Target File Content:
${context.targetFileContent}

Please analyze the root cause and provide the deterministic patch that will pass 100 consecutive runs under heavy load.`;
}
//# sourceMappingURL=prompts.js.map