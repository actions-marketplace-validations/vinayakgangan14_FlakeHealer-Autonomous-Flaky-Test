"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TestOutputDetector = void 0;
class TestOutputDetector {
    /**
     * Strip ANSI terminal escape sequences.
     */
    static stripAnsi(text) {
        return text.replace(/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, '');
    }
    /**
     * Parse stdout/stderr to extract structured failure information.
     */
    static parseOutput(stdout, stderr) {
        const rawCombined = `${stdout}\n${stderr}`;
        const clean = this.stripAnsi(rawCombined);
        // 1. Vitest pattern:
        // FAIL  fixtures/flaky-async.test.ts > suite > test name
        // or: ❯ fixtures/flaky-async.test.ts:29:28
        const vitestFailLine = clean.match(/FAIL\s+([^\n>]+)(?:\s*>\s*([^\n]+))?/);
        const vitestLocationMatch = clean.match(/❯\s+([^\s:]+\.(?:test|spec)\.[jt]sx?):(\d+):(\d+)/i);
        // Jest / generic matcher:
        const fileMatch = vitestLocationMatch ||
            clean.match(/(?:FAIL|●)\s+([^\s:]+\.(?:test|spec)\.[jt]sx?)/i) ||
            clean.match(/at\s+.*?\((.*?(\.(?:test|spec)\.[jt]sx?)):(\d+):(\d+)\)/i) ||
            clean.match(/([a-zA-Z0-9_\-\\\/]+\.(?:test|spec)\.[jt]sx?):(\d+):(\d+)/i);
        // Extract Error Message
        const errorMatch = clean.match(/(?:AssertionError|Error|TimeoutError):\s*([^\n]+)/i) ||
            clean.match(/Expected:\s*([^\n]+)\s*Received:\s*([^\n]+)/i);
        const testFile = vitestLocationMatch ? vitestLocationMatch[1].trim()
            : (vitestFailLine ? vitestFailLine[1].trim()
                : (fileMatch ? fileMatch[1].trim() : ''));
        const line = vitestLocationMatch ? parseInt(vitestLocationMatch[2], 10)
            : (fileMatch && fileMatch[2] ? parseInt(fileMatch[2], 10) : undefined);
        const column = vitestLocationMatch ? parseInt(vitestLocationMatch[3], 10)
            : (fileMatch && fileMatch[3] ? parseInt(fileMatch[3], 10) : undefined);
        let testName = 'Unknown Test';
        if (vitestFailLine && vitestFailLine[2]) {
            testName = vitestFailLine[2].trim();
        }
        else if (vitestFailLine) {
            testName = vitestFailLine[1].trim();
        }
        const errorMessage = errorMatch ? errorMatch[0].trim() : 'Test failed with non-zero exit code';
        const stackTrace = clean.slice(-2000);
        let runner = 'custom';
        if (clean.includes('vitest') || clean.includes('VITEST'))
            runner = 'vitest';
        else if (clean.includes('jest'))
            runner = 'jest';
        else if (clean.includes('playwright'))
            runner = 'playwright';
        else if (clean.includes('pytest'))
            runner = 'pytest';
        return {
            testName,
            testFile,
            line,
            column,
            errorMessage,
            stackTrace,
            runner
        };
    }
}
exports.TestOutputDetector = TestOutputDetector;
//# sourceMappingURL=detector.js.map