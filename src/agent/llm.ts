import * as diff from 'diff';
import { FailureContext, PatchProposal } from '../types.js';
import { HEALER_SYSTEM_PROMPT, buildHealerUserPrompt } from './prompts.js';

export interface LLMOptions {
  provider: 'gemini' | 'openai' | 'anthropic' | 'offline';
  apiKey?: string;
  modelName?: string;
}

export class AgenticHealer {
  /**
   * Request an autonomous patch for the flaky test failure context.
   */
  public static async generatePatch(
    context: FailureContext,
    options: LLMOptions
  ): Promise<PatchProposal> {
    const { provider, apiKey, modelName } = options;

    if (provider === 'offline' || !apiKey) {
      return this.generateOfflineHeuristicPatch(context);
    }

    if (provider === 'gemini') {
      return this.callGemini(context, apiKey, modelName || 'gemini-2.5-flash');
    } else if (provider === 'openai') {
      return this.callOpenAI(context, apiKey, modelName || 'gpt-4o');
    } else {
      return this.generateOfflineHeuristicPatch(context);
    }
  }

  private static async callGemini(
    context: FailureContext,
    apiKey: string,
    modelName: string
  ): Promise<PatchProposal> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
    const userPrompt = buildHealerUserPrompt(context);

    const body = {
      systemInstruction: {
        parts: [{ text: HEALER_SYSTEM_PROMPT }]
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

    const data: any = await res.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return this.parseJsonResponse(rawText, context);
  }

  private static async callOpenAI(
    context: FailureContext,
    apiKey: string,
    modelName: string
  ): Promise<PatchProposal> {
    const url = 'https://api.openai.com/v1/chat/completions';
    const userPrompt = buildHealerUserPrompt(context);

    const body = {
      model: modelName,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: HEALER_SYSTEM_PROMPT },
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

    const data: any = await res.json();
    const rawText = data.choices?.[0]?.message?.content || '';
    return this.parseJsonResponse(rawText, context);
  }

  /**
   * Deterministic Offline Rule Engine (Heuristic Healer)
   * Handles top flaky patterns locally without requiring an API key.
   */
  private static generateOfflineHeuristicPatch(context: FailureContext): PatchProposal {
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
        patched = patched.replace(
          /await\s+(?:new\s+Promise\s*\([^;]+\)|sleep\([^)]*\));?/g,
          `// [FlakeHealer] Replaced arbitrary sleep with deterministic polling\n    await waitFor(() => Boolean(${condition}));`
        );
      } else {
        patched = patched.replace(
          /await\s+(?:new\s+Promise\s*\([^;]+\)|sleep\([^)]*\));?/g,
          '// [FlakeHealer] Replaced arbitrary sleep with deterministic event sync\n'
        );
      }

      if (!patched.includes('function waitFor')) {
        const lastImportIdx = patched.lastIndexOf('import ');
        if (lastImportIdx !== -1) {
          const endOfLine = patched.indexOf('\n', lastImportIdx);
          patched = patched.slice(0, endOfLine + 1) + waitForHelper + '\n' + patched.slice(endOfLine + 1);
        } else {
          patched = waitForHelper + '\n' + patched;
        }
      }
    } else if (context.category === 'state_leak' || patched.includes('beforeEach')) {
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

    const gitDiff = diff.createPatch(
      context.targetFile,
      context.targetFileContent,
      patched,
      'original',
      'flake-healer-patch'
    );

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

  private static parseJsonResponse(rawText: string, context: FailureContext): PatchProposal {
    let cleaned = rawText.trim();
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    try {
      const parsed = JSON.parse(cleaned);
      const patchedCode = parsed.replacementCode || context.targetFileContent;
      const gitDiff = diff.createPatch(
        context.targetFile,
        context.targetFileContent,
        patchedCode,
        'original',
        'flake-healer-patch'
      );

      return {
        patchId: `patch-${Date.now()}`,
        rootCause: parsed.rootCause || 'Identified non-deterministic race condition or state leak.',
        explanation: parsed.explanation || 'Applied deterministic synchronization patch.',
        targetFile: context.targetFile,
        originalCode: context.targetFileContent,
        patchedCode,
        gitDiff
      };
    } catch (e) {
      throw new Error(`Failed to parse LLM JSON patch response: ${cleaned}`);
    }
  }
}
