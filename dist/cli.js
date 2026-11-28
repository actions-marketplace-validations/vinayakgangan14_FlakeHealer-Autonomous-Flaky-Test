#!/usr/bin/env node
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const commander_1 = require("commander");
const picocolors_1 = __importDefault(require("picocolors"));
const harness_js_1 = require("./harness.js");
const analyzer_js_1 = require("./analyzer.js");
const llm_js_1 = require("./agent/llm.js");
const verifier_js_1 = require("./verifier.js");
const git_js_1 = require("./git.js");
const program = new commander_1.Command();
program
    .name('flake-healer')
    .description('Autonomous Flaky-Test & Root-Cause Healer')
    .version('0.1.0');
// Command: HEAL
program
    .command('heal')
    .description('Isolate, reproduce under stress, patch with AI, and verify 100x')
    .requiredOption('-c, --cmd <command>', 'Test command to execute (e.g. "npm test" or "npx vitest run")')
    .option('-t, --test <file>', 'Specific test file path')
    .option('-r, --reproduce-runs <number>', 'Number of reproduction stress iterations', '10')
    .option('-v, --verify-runs <number>', 'Number of post-patch verification stress iterations', '25')
    .option('--provider <provider>', 'LLM provider: gemini | openai | offline', 'offline')
    .option('--api-key <key>', 'API key for LLM provider')
    .option('--model <model>', 'Model name (e.g. gemini-2.5-flash or gpt-4o)')
    .option('--git', 'Automatically create a Git branch and commit the verified fix', false)
    .action(async (options) => {
    console.log(picocolors_1.default.bold(picocolors_1.default.cyan('\n🩺 FlakeHealer: Autonomous Flaky-Test & Root-Cause Healer')));
    console.log(picocolors_1.default.gray('=========================================================\n'));
    const reproduceRuns = parseInt(options.reproduceRuns, 10);
    const verifyRuns = parseInt(options.verifyRuns, 10);
    const provider = (options.provider || (process.env.GEMINI_API_KEY ? 'gemini' : 'offline'));
    const apiKey = options.apiKey || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY;
    // STEP 1: REPRODUCTION & FLAKE MEASUREMENT
    console.log(picocolors_1.default.yellow(`[1/4] Reproducing & Stress-Testing target command (${reproduceRuns} iterations)...`));
    console.log(picocolors_1.default.gray(`Command: ${options.cmd} ${options.test || ''}`));
    const report = await harness_js_1.StressHarness.execute({
        command: options.cmd,
        testFile: options.test,
        runs: reproduceRuns,
        onProgress: (done, total, passed) => {
            const symbol = passed ? picocolors_1.default.green('✓') : picocolors_1.default.red('✗');
            process.stdout.write(`\r  Progress: [${done}/${total}] ${symbol} `);
        }
    });
    console.log('\n');
    const flakePct = (report.flakeRate * 100).toFixed(1);
    console.log(`  Passed: ${picocolors_1.default.green(String(report.passedRuns))}/${reproduceRuns}`);
    console.log(`  Failed: ${picocolors_1.default.red(String(report.failedRuns))}/${reproduceRuns}`);
    console.log(`  Flake Rate: ${report.flakeRate > 0 ? picocolors_1.default.bold(picocolors_1.default.red(`${flakePct}%`)) : picocolors_1.default.green('0.0%')}`);
    if (report.failedRuns === 0) {
        console.log(picocolors_1.default.green('\n✅ Test passed 100% of reproduction runs! No flakiness detected.'));
        return;
    }
    const firstFailure = report.failures[0];
    if (!firstFailure) {
        console.log(picocolors_1.default.red('\n❌ Test failed, but no structured failure trace could be extracted.'));
        return;
    }
    if (!firstFailure.testFile && options.test) {
        firstFailure.testFile = options.test;
    }
    console.log(picocolors_1.default.bold(`\n  Target Test: ${picocolors_1.default.magenta(firstFailure.testName)}`));
    console.log(`  Error: ${picocolors_1.default.red(firstFailure.errorMessage)}`);
    // STEP 2: CONTEXT & ROOT-CAUSE ANALYSIS
    console.log(picocolors_1.default.yellow('\n[2/4] Analyzing code context and isolating root-cause pattern...'));
    const context = analyzer_js_1.FlakeAnalyzer.extractContext(firstFailure);
    if (!context) {
        console.log(picocolors_1.default.red(`❌ Could not locate test file on disk: ${firstFailure.testFile}`));
        return;
    }
    console.log(`  File: ${picocolors_1.default.cyan(context.targetFile)}`);
    console.log(`  Detected Category: ${picocolors_1.default.bold(picocolors_1.default.magenta(context.category.toUpperCase()))}`);
    // STEP 3: AGENTIC HEALING & PATCH GENERATION
    console.log(picocolors_1.default.yellow(`\n[3/4] Synthesizing deterministic patch (Provider: ${provider})...`));
    const patch = await llm_js_1.AgenticHealer.generatePatch(context, {
        provider,
        apiKey,
        modelName: options.model
    });
    console.log(picocolors_1.default.green(`  Root Cause: ${patch.rootCause}`));
    console.log(picocolors_1.default.cyan(`  Fix Applied: ${patch.explanation}`));
    // STEP 4: VERIFICATION CRUCIBLE
    console.log(picocolors_1.default.yellow(`\n[4/4] Entering Verification Crucible (${verifyRuns} stress runs under chaos)...`));
    const verification = await verifier_js_1.StressVerifier.verifyPatch(patch, {
        command: options.cmd,
        testFile: options.test || context.targetFile,
        verifyRuns,
        onProgress: (done, total, passed) => {
            const symbol = passed ? picocolors_1.default.green('✓') : picocolors_1.default.red('✗');
            process.stdout.write(`\r  Stress Verification: [${done}/${total}] ${symbol} `);
        }
    });
    console.log('\n');
    if (verification.verified) {
        console.log(picocolors_1.default.bold(picocolors_1.default.green(`🎉 HEALING SUCCESSFUL! Passed ${verifyRuns}/${verifyRuns} stress runs without a single flake.`)));
        console.log(picocolors_1.default.gray('\n--- Generated Code Diff ---'));
        console.log(patch.gitDiff);
        if (options.git) {
            console.log(picocolors_1.default.yellow('\n[Git] Creating dedicated branch and committing verified patch...'));
            const gitResult = await git_js_1.GitManager.createBranchAndCommit(patch, report, verification);
            if (gitResult) {
                console.log(picocolors_1.default.green(`  Created Branch: ${picocolors_1.default.bold(gitResult.branchName)}`));
                console.log(`  Commit SHA: ${gitResult.commitSha}`);
                console.log(picocolors_1.default.cyan('\n  Ready to open Pull Request!'));
            }
        }
    }
    else {
        console.log(picocolors_1.default.red(`❌ VERIFICATION FAILED: Patch failed ${verification.failedRuns}/${verifyRuns} stress runs.`));
        console.log(picocolors_1.default.gray('Changes were rolled back cleanly. No broken code left in workspace.'));
    }
});
// Command: TRIAGE (Measures flakiness entropy without patching)
program
    .command('triage')
    .description('Measure the flakiness entropy and failure rate of a test suite')
    .requiredOption('-c, --cmd <command>', 'Test command to execute')
    .option('-r, --runs <number>', 'Number of iterations', '15')
    .action(async (options) => {
    const runs = parseInt(options.runs, 10);
    console.log(picocolors_1.default.bold(picocolors_1.default.cyan(`\n📊 FlakeHealer Triage: Running ${runs} stress iterations...`)));
    const report = await harness_js_1.StressHarness.execute({
        command: options.cmd,
        runs,
        onProgress: (done, total, passed) => {
            const symbol = passed ? picocolors_1.default.green('✓') : picocolors_1.default.red('✗');
            process.stdout.write(`\r  Progress: [${done}/${total}] ${symbol} `);
        }
    });
    console.log('\n');
    const flakePct = (report.flakeRate * 100).toFixed(1);
    console.log(`  Total Iterations: ${report.totalRuns}`);
    console.log(`  Passed: ${picocolors_1.default.green(String(report.passedRuns))}`);
    console.log(`  Failed: ${picocolors_1.default.red(String(report.failedRuns))}`);
    console.log(`  Flake Probability: ${report.flakeRate > 0 ? picocolors_1.default.bold(picocolors_1.default.red(`${flakePct}%`)) : picocolors_1.default.green('0.0%')}`);
    console.log(`  Average Duration: ${report.averageDurationMs.toFixed(0)} ms\n`);
});
program.parse(process.argv);
//# sourceMappingURL=cli.js.map