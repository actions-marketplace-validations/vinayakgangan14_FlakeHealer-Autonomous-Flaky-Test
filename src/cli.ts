#!/usr/bin/env node
import { Command } from 'commander';
import pc from 'picocolors';
import { StressHarness } from './harness.js';
import { FlakeAnalyzer } from './analyzer.js';
import { AgenticHealer } from './agent/llm.js';
import { StressVerifier } from './verifier.js';
import { GitManager } from './git.js';

const program = new Command();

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
    console.log(pc.bold(pc.cyan('\n🩺 FlakeHealer: Autonomous Flaky-Test & Root-Cause Healer')));
    console.log(pc.gray('=========================================================\n'));

    const reproduceRuns = parseInt(options.reproduceRuns, 10);
    const verifyRuns = parseInt(options.verifyRuns, 10);
    const provider = (options.provider || (process.env.GEMINI_API_KEY ? 'gemini' : 'offline')) as any;
    const apiKey = options.apiKey || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY;

    // STEP 1: REPRODUCTION & FLAKE MEASUREMENT
    console.log(pc.yellow(`[1/4] Reproducing & Stress-Testing target command (${reproduceRuns} iterations)...`));
    console.log(pc.gray(`Command: ${options.cmd} ${options.test || ''}`));

    const report = await StressHarness.execute({
      command: options.cmd,
      testFile: options.test,
      runs: reproduceRuns,
      onProgress: (done, total, passed) => {
        const symbol = passed ? pc.green('✓') : pc.red('✗');
        process.stdout.write(`\r  Progress: [${done}/${total}] ${symbol} `);
      }
    });

    console.log('\n');
    const flakePct = (report.flakeRate * 100).toFixed(1);
    console.log(`  Passed: ${pc.green(String(report.passedRuns))}/${reproduceRuns}`);
    console.log(`  Failed: ${pc.red(String(report.failedRuns))}/${reproduceRuns}`);
    console.log(`  Flake Rate: ${report.flakeRate > 0 ? pc.bold(pc.red(`${flakePct}%`)) : pc.green('0.0%')}`);

    if (report.failedRuns === 0) {
      console.log(pc.green('\n✅ Test passed 100% of reproduction runs! No flakiness detected.'));
      return;
    }

    const firstFailure = report.failures[0];
    if (!firstFailure) {
      console.log(pc.red('\n❌ Test failed, but no structured failure trace could be extracted.'));
      return;
    }

    if (!firstFailure.testFile && options.test) {
      firstFailure.testFile = options.test;
    }

    console.log(pc.bold(`\n  Target Test: ${pc.magenta(firstFailure.testName)}`));
    console.log(`  Error: ${pc.red(firstFailure.errorMessage)}`);

    // STEP 2: CONTEXT & ROOT-CAUSE ANALYSIS
    console.log(pc.yellow('\n[2/4] Analyzing code context and isolating root-cause pattern...'));
    const context = FlakeAnalyzer.extractContext(firstFailure);
    if (!context) {
      console.log(pc.red(`❌ Could not locate test file on disk: ${firstFailure.testFile}`));
      return;
    }

    console.log(`  File: ${pc.cyan(context.targetFile)}`);
    console.log(`  Detected Category: ${pc.bold(pc.magenta(context.category.toUpperCase()))}`);

    // STEP 3: AGENTIC HEALING & PATCH GENERATION
    console.log(pc.yellow(`\n[3/4] Synthesizing deterministic patch (Provider: ${provider})...`));
    const patch = await AgenticHealer.generatePatch(context, {
      provider,
      apiKey,
      modelName: options.model
    });

    console.log(pc.green(`  Root Cause: ${patch.rootCause}`));
    console.log(pc.cyan(`  Fix Applied: ${patch.explanation}`));

    // STEP 4: VERIFICATION CRUCIBLE
    console.log(pc.yellow(`\n[4/4] Entering Verification Crucible (${verifyRuns} stress runs under chaos)...`));
    const verification = await StressVerifier.verifyPatch(patch, {
      command: options.cmd,
      testFile: options.test || context.targetFile,
      verifyRuns,
      onProgress: (done, total, passed) => {
        const symbol = passed ? pc.green('✓') : pc.red('✗');
        process.stdout.write(`\r  Stress Verification: [${done}/${total}] ${symbol} `);
      }
    });

    console.log('\n');

    if (verification.verified) {
      console.log(pc.bold(pc.green(`🎉 HEALING SUCCESSFUL! Passed ${verifyRuns}/${verifyRuns} stress runs without a single flake.`)));
      console.log(pc.gray('\n--- Generated Code Diff ---'));
      console.log(patch.gitDiff);

      if (options.git) {
        console.log(pc.yellow('\n[Git] Creating dedicated branch and committing verified patch...'));
        const gitResult = await GitManager.createBranchAndCommit(patch, report, verification);
        if (gitResult) {
          console.log(pc.green(`  Created Branch: ${pc.bold(gitResult.branchName)}`));
          console.log(`  Commit SHA: ${gitResult.commitSha}`);
          console.log(pc.cyan('\n  Ready to open Pull Request!'));
        }
      }
    } else {
      console.log(pc.red(`❌ VERIFICATION FAILED: Patch failed ${verification.failedRuns}/${verifyRuns} stress runs.`));
      console.log(pc.gray('Changes were rolled back cleanly. No broken code left in workspace.'));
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
    console.log(pc.bold(pc.cyan(`\n📊 FlakeHealer Triage: Running ${runs} stress iterations...`)));
    const report = await StressHarness.execute({
      command: options.cmd,
      runs,
      onProgress: (done, total, passed) => {
        const symbol = passed ? pc.green('✓') : pc.red('✗');
        process.stdout.write(`\r  Progress: [${done}/${total}] ${symbol} `);
      }
    });

    console.log('\n');
    const flakePct = (report.flakeRate * 100).toFixed(1);
    console.log(`  Total Iterations: ${report.totalRuns}`);
    console.log(`  Passed: ${pc.green(String(report.passedRuns))}`);
    console.log(`  Failed: ${pc.red(String(report.failedRuns))}`);
    console.log(`  Flake Probability: ${report.flakeRate > 0 ? pc.bold(pc.red(`${flakePct}%`)) : pc.green('0.0%')}`);
    console.log(`  Average Duration: ${report.averageDurationMs.toFixed(0)} ms\n`);
  });

program.parse(process.argv);
