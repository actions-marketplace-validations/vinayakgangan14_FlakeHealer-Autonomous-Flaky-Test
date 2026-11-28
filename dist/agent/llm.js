"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgenticHealer = void 0;
const diff = __importStar(require("diff"));
const prompts_js_1 = require("./prompts.js");
class AgenticHealer {
    /**
     * Request an autonomous patch for the flaky test failure context.
     */
    static async generatePatch(context, options) {
        const { provider, apiKey, modelName } = options;
        if (provider === 'offline' || !apiKey) {
            return this.generateOfflineHeuristicPatch(context);
        }
        if (provider === 'gemini') {
            return this.callGemini(context, apiKey, modelName || 'gemini-2.5-flash');
        }
        else if (provider === 'openai') {
            return this.callOpenAI(context, apiKey, modelName || 'gpt-4o');
        }
        else {
            return this.generateOfflineHeuristicPatch(context);
        }
    }
    static async callGemini(context, apiKey, modelName) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
        const userPrompt = (0, prompts_js_1.buildHealerUserPrompt)(context);
        const body = {
            systemInstruction: {
                parts: [{ text: prompts_js_1.HEALER_SYSTEM_PROMPT }]
            },
            contents: [
                {
                    role: 'user',
                    parts: [{ text: userPrompt }]
                }
            ],
            generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.1
            }
        };
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`Gemini API error (${res.status}): ${errText}`);
        }
        const data = await res.json();
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return this.parseJsonResponse(rawText, context);
    }
    static async callOpenAI(context, apiKey, modelName) {
        const url = 'https://api.openai.com/v1/chat/completions';
        const userPrompt = (0, prompts_js_1.buildHealerUserPrompt)(context);
        const body = {
            model: modelName,
            temperature: 0.1,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: prompts_js_1.HEALER_SYSTEM_PROMPT },
                { role: 'user', content: userPrompt }
            ]
        };
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`
            },
            body: JSON.stringify(body)
        });
        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`OpenAI API error (${res.status}): ${errText}`);
        }
        const data = await res.json();
        const rawText = data.choices?.[0]?.message?.content || '';
        return this.parseJsonResponse(rawText, context);
    }
    /**
     * Deterministic Offline Rule Engine (Heuristic Healer)
     * Handles top flaky patterns locally without requiring an API key.
     */
    static generateOfflineHeuristicPatch(context) {
        let patched = context.targetFileContent;
        let rootCause = 'Non-deterministic timing window / asynchronous race condition.';
        let explanation = 'Applied deterministic synchronization pattern.';
        if (context.category === 'timeout' || patched.includes('setTimeout') || patched.includes('sleep(')) {
            rootCause = 'Test relies on hardcoded timer/sleep which fails under variable CI CPU load.';
            explanation = 'Injected deterministic polling helper (waitFor) and eliminated arbitrary timeouts.';
            // Helper function to insert
            const waitForHelper = `
// [FlakeHealer] Deterministic polling helper
async function waitFor(predicate: () => boolean | Promise<boolean>, timeoutMs = 5000, intervalMs = 20): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await predicate()) return;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error('[FlakeHealer] Timed out waiting for condition predicate');
}
`;
            // Extract the assertion condition to poll dynamically (handles nested calls like queue.isDone())
            const assertionMatch = patched.match(/expect\((.*?)\)\.(?:toBe|toEqual)\(true\)/);
            if (assertionMatch) {
                const condition = assertionMatch[1].trim();
                patched = patched.replace(/await\s+(?:new\s+Promise\s*\([^;]+\)|sleep\([^)]*\));?/g, `// [FlakeHealer] Replaced arbitrary sleep with deterministic polling\n    await waitFor(() => Boolean(${condition}));`);
            }
            else {
                patched = patched.replace(/await\s+(?:new\s+Promise\s*\([^;]+\)|sleep\([^)]*\));?/g, '// [FlakeHealer] Replaced arbitrary sleep with deterministic event sync\n');
            }
            if (!patched.includes('function waitFor')) {
                const lastImportIdx = patched.lastIndexOf('import ');
                if (lastImportIdx !== -1) {
                    const endOfLine = patched.indexOf('\n', lastImportIdx);
                    patched = patched.slice(0, endOfLine + 1) + waitForHelper + '\n' + patched.slice(endOfLine + 1);
                }
                else {
                    patched = waitForHelper + '\n' + patched;
                }
            }
        }
        else if (context.category === 'state_leak' || patched.includes('beforeEach')) {
            rootCause = 'Shared mutable state or un-cleared mocks leaking between test runs.';
            explanation = 'Injected comprehensive afterEach teardown and mock clearing.';
            const teardownHook = `
afterEach(() => {
  // [FlakeHealer] Reset state and mocks between test iterations
  if (typeof vi !== 'undefined') { vi.clearAllMocks(); vi.restoreAllMocks(); }
  if (typeof jest !== 'undefined') { jest.clearAllMocks(); jest.restoreAllMocks(); }
});
`;
            patched = teardownHook + '\n' + patched;
        }
        const gitDiff = diff.createPatch(context.targetFile, context.targetFileContent, patched, 'original', 'flake-healer-patch');
        return {
            patchId: `patch-${Date.now()}`,
            rootCause,
            explanation,
            targetFile: context.targetFile,
            originalCode: context.targetFileContent,
            patchedCode: patched,
            gitDiff
        };
    }
    static parseJsonResponse(rawText, context) {
        let cleaned = rawText.trim();
        if (cleaned.startsWith('```json')) {
            cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
        }
        else if (cleaned.startsWith('```')) {
            cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
        }
        try {
            const parsed = JSON.parse(cleaned);
            const patchedCode = parsed.replacementCode || context.targetFileContent;
            const gitDiff = diff.createPatch(context.targetFile, context.targetFileContent, patchedCode, 'original', 'flake-healer-patch');
            return {
                patchId: `patch-${Date.now()}`,
                rootCause: parsed.rootCause || 'Identified non-deterministic race condition or state leak.',
                explanation: parsed.explanation || 'Applied deterministic synchronization patch.',
                targetFile: context.targetFile,
                originalCode: context.targetFileContent,
                patchedCode,
                gitDiff
            };
        }
        catch (e) {
            throw new Error(`Failed to parse LLM JSON patch response: ${cleaned}`);
        }
    }
}
exports.AgenticHealer = AgenticHealer;
//# sourceMappingURL=llm.js.map