import * as fs from 'node:fs';
import * as path from 'node:path';
import { FailureContext, TestFailure } from './types.js';

export class FlakeAnalyzer {
  /**
   * Extract code context and classify the likely root cause category.
   */
  public static extractContext(failure: TestFailure, baseDir: string = process.cwd()): FailureContext | null {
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
      } else {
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
    let category: FailureContext['category'] = 'unknown';
    const lowerError = failure.errorMessage.toLowerCase();
    const lowerStack = failure.stackTrace.toLowerCase();
    const lowerSnippet = failingSnippet.toLowerCase();

    if (
      lowerError.includes('timeout') || 
      lowerSnippet.includes('settimeout') || 
      lowerSnippet.includes('sleep(') ||
      lowerError.includes('timed out')
    ) {
      category = 'timeout';
    } else if (
      lowerError.includes('unhandled rejection') ||
      lowerSnippet.includes('promise.race') ||
      lowerError.includes('expected') && (lowerSnippet.includes('async') || lowerSnippet.includes('await'))
    ) {
      category = 'race_condition';
    } else if (
      lowerError.includes('already exists') ||
      lowerError.includes('duplicate') ||
      lowerSnippet.includes('mock') ||
      lowerSnippet.includes('singleton')
    ) {
      category = 'state_leak';
    } else if (
      lowerError.includes('eaddrinuse') ||
      lowerError.includes('connection refused')
    ) {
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

  private static findFileRecursive(dir: string, targetName: string): string | null {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          const sub = this.findFileRecursive(full, targetName);
          if (sub) return sub;
        } else if (entry.name === targetName) {
          return full;
        }
      }
    } catch {
      return null;
    }
    return null;
  }
}
