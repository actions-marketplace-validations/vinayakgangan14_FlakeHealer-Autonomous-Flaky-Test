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
exports.StressVerifier = void 0;
const fs = __importStar(require("node:fs"));
const harness_js_1 = require("./harness.js");
class StressVerifier {
    /**
     * Applies the candidate patch and tests it across the Monte Carlo stress crucible.
     */
    static async verifyPatch(patch, options) {
        const { command, testFile, verifyRuns, concurrency, onProgress } = options;
        // 1. Backup original file
        const backupContent = fs.readFileSync(patch.targetFile, 'utf8');
        try {
            // 2. Apply patch to file
            fs.writeFileSync(patch.targetFile, patch.patchedCode, 'utf8');
            // 3. Execute stress runs under load
            const report = await harness_js_1.StressHarness.execute({
                command,
                testFile: testFile || patch.targetFile,
                runs: verifyRuns,
                concurrency,
                onProgress
            });
            // 4. Check if 100% of stress runs passed
            const verified = report.failedRuns === 0 && report.passedRuns === verifyRuns;
            if (!verified) {
                // Rollback on verification failure
                fs.writeFileSync(patch.targetFile, backupContent, 'utf8');
            }
            return {
                verified,
                totalStressRuns: verifyRuns,
                failedRuns: report.failedRuns,
                patch,
                iterationsAttempted: 1,
                details: verified
                    ? `Successfully passed ${verifyRuns}/${verifyRuns} stress runs with 0% failure rate.`
                    : `Patch failed ${report.failedRuns}/${verifyRuns} stress runs under chaos harness.`
            };
        }
        catch (err) {
            // Rollback on catastrophic error
            fs.writeFileSync(patch.targetFile, backupContent, 'utf8');
            return {
                verified: false,
                totalStressRuns: verifyRuns,
                failedRuns: verifyRuns,
                patch,
                iterationsAttempted: 1,
                details: `Verification threw an error: ${err.message}`
            };
        }
    }
}
exports.StressVerifier = StressVerifier;
//# sourceMappingURL=verifier.js.map