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
exports.FlakeAnalyzer = void 0;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
class FlakeAnalyzer {
    /**
     * Extract code context and classify the likely root cause category.
     */
    static extractContext(failure, baseDir = process.cwd()) {
        // Resolve test file path
        let resolvedPath = path.isAbsolute(failure.testFile)
            ? failure.testFile
            : path.resolve(baseDir, failure.testFile);
        if (!fs.existsSync(resolvedPath)) {
            // Try searching for file matching basename
            const basename = path.basename(failure.testFile);
            const found = this.findFileRecursive(baseDir, basename);
            if (found) {
                resolvedPath = found;
            }
            else {
                return null;
            }
        }
        const content = fs.readFileSync(resolvedPath, 'utf8');
        const lines = content.split('\n');
        const targetLine = failure.line ?? 1;
        const lineStart = Math.max(1, targetLine - 20);
        const lineEnd = Math.min(lines.length, targetLine + 20);
        const failingSnippet = lines.slice(lineStart - 1, lineEnd).join('\n');
        // Classify category based on error message & code pattern
        let category = 'unknown';
        const lowerError = failure.errorMessage.toLowerCase();
        const lowerStack = failure.stackTrace.toLowerCase();
        const lowerSnippet = failingSnippet.toLowerCase();
        if (lowerError.includes('timeout') ||
            lowerSnippet.includes('settimeout') ||
            lowerSnippet.includes('sleep(') ||
            lowerError.includes('timed out')) {
            category = 'timeout';
        }
        else if (lowerError.includes('unhandled rejection') ||
            lowerSnippet.includes('promise.race') ||
            lowerError.includes('expected') && (lowerSnippet.includes('async') || lowerSnippet.includes('await'))) {
            category = 'race_condition';
        }
        else if (lowerError.includes('already exists') ||
            lowerError.includes('duplicate') ||
            lowerSnippet.includes('mock') ||
            lowerSnippet.includes('singleton')) {
            category = 'state_leak';
        }
        else if (lowerError.includes('eaddrinuse') ||
            lowerError.includes('connection refused')) {
            category = 'resource_contention';
        }
        return {
            targetFile: resolvedPath,
            targetFileContent: content,
            failingSnippet,
            lineStart,
            lineEnd,
            failure,
            category
        };
    }
    static findFileRecursive(dir, targetName) {
        try {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            for (const entry of entries) {
                if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist')
                    continue;
                const full = path.join(dir, entry.name);
                if (entry.isDirectory()) {
                    const sub = this.findFileRecursive(full, targetName);
                    if (sub)
                        return sub;
                }
                else if (entry.name === targetName) {
                    return full;
                }
            }
        }
        catch {
            return null;
        }
        return null;
    }
}
exports.FlakeAnalyzer = FlakeAnalyzer;
//# sourceMappingURL=analyzer.js.map