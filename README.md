# 🩺 FlakeHealer: Autonomous Flaky-Test & Root-Cause Healer

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![GitHub Action](https://img.shields.io/badge/GitHub_Action-v1-purple.svg)](action.yml)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/flakehealer/flakehealer)

> Modern CI/CD pipelines fail constantly due to race conditions, timing windows, and environment drift. **FlakeHealer** automatically isolates non-deterministic test failures, reproduces them in an isolated stress harness, synthesizes deterministic patches with AI, and verifies them through a 100-run crucible before submitting a pull request.

> 🏢 **Deploying FlakeHealer across a company team or private monorepo?**  
> We provide dedicated enterprise pilots with self-hosted VPC execution, priority cloud stress-runners, and team-wide automation.  
> [**👉 Request an Enterprise Pilot or Book a Demo**](https://github.com/vinayakgangan14/flake-healer/issues/new?title=%5BEnterprise+Pilot%5D+Company+Inquiry&body=Company+Name%3A%0D%0ATeam+Size%3A%0D%0ACurrent+CI+Stack+%28GitHub+Actions%2C+GitLab%2C+CircleCI%29%3A%0D%0AContact+Email%3A)

---

## ⚡ The Problem: The High Cost of Flaky Tests

* **Lost Developer Hours:** Engineering teams lose an estimated 10%–15% of their weekly velocity rerunning builds and investigating false-alarm test failures.
* **Wasted CI Cloud Spend:** Rerunning 40-minute test suites across 100+ PRs burns thousands of dollars every month on GitHub Actions, CircleCI, and AWS runners.
* **Eroded Trust:** Developers start ignoring test failures ("just re-trigger CI, it's probably flaky"), which lets real bugs slip silently into production.

---

## 🚀 How FlakeHealer Solves It

```mermaid
flowchart LR
    A[CI Test Failure] --> B[Stress & Chaos Harness\nReproduce Intermittent Race]
    B --> C[Root-Cause AST Analyzer\nIdentify Sleep / State Leak]
    C --> D[AI Patch Synthesizer\nZero-Hallucination Guardrails]
    D --> E[Verification Crucible\n100x Stress Runs]
    E --> F[Automated PR with Trace Evidence]
```

### 🖥️ Live Terminal Execution

```text
$ npx github:vinayakgangan14/flake-healer heal --cmd "npm test" --reproduce-runs 10 --verify-runs 15

🩺 FlakeHealer: Autonomous Flaky-Test & Root-Cause Healer
=========================================================

[1/4] Reproducing & Stress-Testing target command (10 iterations)...
  Progress: [1/10] ✓   Progress: [2/10] ✓   Progress: [3/10] ✗   Progress: [4/10] ✗   Progress: [5/10] ✓ 
  Progress: [6/10] ✓   Progress: [7/10] ✓   Progress: [8/10] ✓   Progress: [9/10] ✗   Progress: [10/10] ✗ 

  Passed: 6/10 | Failed: 4/10
  Flake Rate: 40.0% ❌ (Flake Confirmed)

  Target Test: AsyncJobQueue > should complete background job asynchronously
  Error: AssertionError: expected false to be true

[2/4] Analyzing code context and isolating root-cause pattern...
  File: tests/flaky-async.test.ts
  Detected Category: TIMEOUT (Arbitrary sleep racing against async worker)

[3/4] Synthesizing deterministic patch (Provider: gemini)...
  Root Cause: Test relies on hardcoded timer/sleep which fails under variable CI CPU load.
  Fix Applied: Injected deterministic polling helper (waitFor) and eliminated arbitrary timeouts.

[4/4] Entering Verification Crucible (15 stress runs under chaos)...
  Stress Verification: [1/15] ✓  [2/15] ✓  [3/15] ✓  ...  [15/15] ✓

🎉 HEALING SUCCESSFUL! Passed 15/15 stress runs without a single flake (0.0% failure rate).
```

### 1. Chaos & Stress Harness
Flaky tests pass on local machines and only fail under CI thread contention. FlakeHealer executes tests across a randomized concurrency harness to systematically trigger and measure the failure probability (entropy).

### 2. Differential AST & Trace Analysis
Analyzes stack traces and source ASTs to categorize the exact anti-pattern:
* Arbitrary timeouts / fixed sleeps (`sleep(2000)`, `setTimeout`)
* Asynchronous race conditions (unawaited promises, unhandled state changes)
* State leaks (un-cleared mocks, leaked database transactions, singleton contamination)

### 3. Strict Deterministic Guardrails
Unlike generic coding assistants, FlakeHealer enforces strict invariants:
* ❌ **Forbidden:** Adding blind `sleep(5000)` calls.
* ❌ **Forbidden:** Adding blind retry decorators (`@pytest.mark.flaky(reruns=5)`).
* ❌ **Forbidden:** Weakening or deleting test assertions.
* ✅ **Enforced:** Event-driven synchronization (`waitFor`, condition polling, mock teardown hooks).

### 4. The 100x Verification Crucible
A patch is never committed on the basis of a single passing run. FlakeHealer subjects candidate patches to up to **100 consecutive runs under chaos**. If even a single run fails, the patch is discarded.

---

## 📦 Quick Start

### 1. As a CLI Tool
```bash
# Run FlakeHealer on any failing test command
npx flake-healer heal --cmd "npm test" --test "tests/auth.test.ts" --verify-runs 50
```

### 2. Measure Test Entropy (Triage Mode)
```bash
# Quantify flakiness without modifying code
npx flake-healer triage --cmd "pytest tests/api" --runs 20
```

### 3. In GitHub Actions (`.github/workflows/ci.yml`)
Add FlakeHealer to your workflow in 3 lines:

```yaml
- name: Autonomous Flaky-Test Healer
  if: failure()
  uses: flakehealer/action@v1
  with:
    test-command: "npm test"
    api-key: ${{ secrets.GEMINI_API_KEY }}
    verify-runs: 30
```

---

## 🛠️ Supported Test Runners

* ✅ **Vitest**
* ✅ **Jest**
* ✅ **Playwright**
* ✅ **Pytest**
* ✅ **Custom Test Runners via JUnit XML / Exit Codes**

---

## 🏢 Plans & Commercial Tiers

| Feature | Community (Open Source) | Team ($499 / mo) | Enterprise ($2,500 / mo) |
| :--- | :--- | :--- | :--- |
| **CLI & Local Stress Harness** | ✅ Free Forever | ✅ Included | ✅ Included |
| **Verification Crucible** | Up to 25 runs | Up to 100 runs | Up to 500 parallel runs |
| **Automated PR Bot** | Manual | Up to 5 Repos | Unlimited Repos & Monorepos |
| **Execution Sandbox** | Local Runner | Hosted Cloud Runners | Self-Hosted VPC / On-Premise |
| **Support & SLA** | Community Issues | Priority Email | Dedicated Slack Channel & Custom AST Rules |

For commercial pilots and enterprise agreements: [Open an Enterprise Inquiry](https://github.com/vinayakgangan14/flake-healer/issues/new?title=%5BEnterprise+Inquiry%5D&body=Company+Name%3A%0D%0ATeam+Size%3A%0D%0AContact+Email%3A).

---

## 📄 License
Licensed under Apache 2.0. Open-source and free for all developers.
