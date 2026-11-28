# 🩺 FlakeHealer: Autonomous Flaky-Test & Root-Cause Healer

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![GitHub Action](https://img.shields.io/badge/GitHub_Action-v1-purple.svg)](action.yml)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/flakehealer/flakehealer)

> Modern CI/CD pipelines fail constantly due to race conditions, timing windows, and environment drift. **FlakeHealer** automatically isolates non-deterministic test failures, reproduces them in an isolated stress harness, synthesizes deterministic patches with AI, and verifies them through a 100-run crucible before submitting a pull request.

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

## 📄 License
Licensed under Apache 2.0. Open-source and free for all developers.
