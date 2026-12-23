# Support Knowledge Agent Control Plane: details

Full technical text. The short version is in the [README](../README.md).

[![CI](https://github.com/Daniel5569/support-knowledge-agent-control-plane/actions/workflows/ci.yml/badge.svg)](https://github.com/Daniel5569/support-knowledge-agent-control-plane/actions/workflows/ci.yml)

![Screenshot of an earlier version](screenshot.png)

The screenshot shows an earlier version of the page, which still said "AI drafts". Today the page says "rule-based drafts": no AI model is used.

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](../LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A520-blue.svg)
![Python](https://img.shields.io/badge/python-%E2%89%A53.12-blue.svg)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/Daniel5569/support-knowledge-agent-control-plane&root-directory=apps/web)


A demo of the control layer around a support assistant: it finds help articles for a ticket, composes a cited reply from a template, and decides with fixed rules whether a person must approve it.

> **What runs today:** keyword matching, a template reply and fixed rules, on 5 invented tickets and 6 invented articles. **No AI model is used.** The dashboard runs its own TypeScript copy of the rules and never calls the Python engine. Approvals change the screen only: they are not saved. With the sample data every ticket needs approval; none is cleared for automatic sending.

## Business Problem

Every B2B SaaS team wants AI to reduce ticket load. The moment the AI touches a refund, a cancellation, or a security configuration, the risk profile of a wrong answer is measured in lost revenue and broken customer trust.

Most AI support tools treat this as a prompt quality problem. This system treats it as a **policy enforcement problem**: a draft is prepared, and rules decide whether it is safe to send — based on stale knowledge detection, contradiction checks, sensitive-topic classification, and explicit action blocking. A human approves anything that touches billing, cancellations, or security before it leaves the queue.

**Three things that make it different:**
- Keyword-intersection retrieval that is deterministic by design so unit tests can assert exact article ranking, not probabilistic output
- A composable risk-flag layer that runs stale-doc detection, contradiction detection, sensitive-topic classification, and SLA scoring independently and folds them into a single policy decision
- JSON Schema files for the shared objects; a script checks the sample tickets, articles and audit events against them

---

## Quick Start

**Prerequisites:** Node.js ≥ 20.11, Python 3.12

```bash
git clone https://github.com/Daniel5569/support-knowledge-agent-control-plane.git
cd support-knowledge-agent-control-plane
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The dashboard runs entirely on seeded local data. No external API, LLM, or helpdesk connection is made. To also start the Python engine, which answers on its own port and is not called by the dashboard:

```bash
docker-compose up
```

Expected output after `npm run dev`:

```
▲ Next.js 15.3.4
- Local: http://localhost:3000
- Environments: .env
✓ Ready in 1.2s
```

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                              │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│             Next.js Dashboard  (port 3000)                  │
│   Ticket queue · Answer workspace · Policy panel            │
│   KB freshness · Audit log                                  │
│                                                             │
│   /api/tickets         /api/drafts/[ticketId]               │
└───────────────────────────┬─────────────────────────────────┘
                            ┆ not connected yet
┌───────────────────────────▼─────────────────────────────────┐
│           Python Agent Engine  (port 8080)                  │
│   retrieval → drafting → policy                             │
│   GET /drafts/:id   GET /freshness   GET /health            │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│            Seed Data  apps/web/data/seed-data.json          │
│   tickets · knowledgeArticles · policy · auditEvents        │
└───────────────────────────┬─────────────────────────────────┘
                            │ schema contracts
┌───────────────────────────▼─────────────────────────────────┐
│       packages/shared/contracts/*.schema.json               │
│   Ticket · Article · Draft · PolicyDecision · AuditEvent    │
└─────────────────────────────────────────────────────────────┘
```

| Layer | Technology |
|---|---|
| Dashboard | Next.js 15 (App Router), React 19, TypeScript |
| Agent engine | Python 3.12, stdlib `http.server` |
| Shared contracts | JSON Schema (Draft-07) |
| Infrastructure | Docker Compose |
| CI | GitHub Actions (Node 20 + Python 3.12) |
| Validation tooling | Node.js ESM scripts (`tools/`) |

---

## Key Features

**Deterministic retrieval engine**
`retrieval.py` scores knowledge articles against tickets using token-intersection counting over a normalized token set. No embeddings, no model calls. Retrieval output is reproducible across environments, which means tests assert exact article rankings rather than checking probabilistic proximity — a meaningful property when auditing which sources were used for a given customer reply.

**Composable risk-flag pipeline**
Risk signals are detected independently: `stale_knowledge` fires when any cited article has `freshnessStatus: stale`; `conflicting_docs` fires when two retrieved articles state different export row limits (the only conflict it looks for); `sla_risk` fires on ticket priority; `missing_coverage` fires on an explicit ticket tag. These flags compose into the confidence formula and then into the policy decision, so adding a new risk signal does not require touching the policy logic.

**Policy layer with explicit action blocking**
`policy.py` separates three distinct concerns: auto-send eligibility (confidence threshold), approval routing (sensitive topic classification), and hard action blocking (`issue_refund`, `cancel_contract`, `change_sso_config`). Blocked actions are returned in the `PolicyDecision` response so the frontend can disable controls — the restriction lives in the engine, not in UI copy that can drift.

**Shared JSON Schemas**
JSON Schemas in `packages/shared/contracts/` describe the objects shared by the web app and the engine. The `test-contracts.mjs` tool checks that the seed tickets, articles and audit events conform to these schemas. Drafts and policy decisions are not checked yet, and the TypeScript types in `lib/types.ts` are written by hand.

**KB freshness analysis**
`freshness.py` aggregates article `freshnessStatus` counts and surfaces the owners of articles in `review_due` or `stale` state. The dashboard counts article status by itself, and the risk-flag pipeline reads `freshnessStatus` directly from each article. The summary is available from the engine at `GET /freshness`.

**Audit view (sample data)**
The dashboard shows three sample `AuditEvent` records. New decisions are not recorded: saving them is the next step, not a feature.

---

## Project Structure

```
.
├── apps/web/                          # Next.js 15 dashboard
│   ├── app/
│   │   ├── api/
│   │   │   ├── tickets/route.ts       # Ticket list endpoint
│   │   │   └── drafts/[ticketId]/     # Draft generation endpoint
│   │   ├── layout.tsx
│   │   └── page.tsx                   # Root page (dashboard entry point)
│   ├── components/
│   │   ├── Dashboard.tsx              # Main layout: queue + workspace + panels
│   │   ├── ConfidenceBar.tsx          # Confidence score visualisation
│   │   └── StatusBadge.tsx            # Ticket status and priority badges
│   ├── data/
│   │   └── seed-data.json             # Mock tickets, articles, policy, audit events
│   └── lib/
│       ├── agent-simulation.ts        # TypeScript copy of the rules (article order can differ slightly)
│       └── types.ts                   # TypeScript types matching the JSON Schema contracts
│
├── services/agent/                    # Python support-agent engine
│   ├── support_agent/
│   │   ├── worker.py                  # HTTP server entry point (port 8080)
│   │   ├── retrieval.py               # Token-intersection article retrieval
│   │   ├── drafting.py                # Draft builder and risk-flag composer
│   │   ├── policy.py                  # Policy decision engine and action blocking
│   │   └── freshness.py               # KB freshness aggregation
│   └── tests/
│       └── test_support_agent.py      # Deterministic unit tests
│
├── packages/shared/contracts/         # JSON Schema contracts (shared across layers)
│   ├── ticket.schema.json
│   ├── article.schema.json
│   ├── draft.schema.json
│   ├── policy-decision.schema.json
│   └── audit-event.schema.json
│
├── tools/                             # Repo health and verification scripts
│   ├── check.mjs                      # Orchestrates the full verification suite
│   ├── lint-repo.mjs                  # Required file and gitignore checks
│   ├── security-check.mjs             # Secret and artifact scan
│   ├── test-contracts.mjs             # JSON Schema validation against seed data
│   ├── run-python-tests.mjs           # Python unittest runner (cross-platform)
│   ├── npm-audit.mjs                  # Dependency vulnerability audit
│   └── compose-check.mjs              # Docker Compose config validation
│
├── docs/
│   ├── ARCHITECTURE.md
│   └── RUNBOOK.md
│
├── .github/workflows/ci.yml           # CI: check suite on push and pull request
├── .env.example                       # Environment variable reference
├── docker-compose.yml                 # Web + agent services
├── LICENSE
└── package.json
```

---

## API / Usage

The Python agent engine exposes three endpoints. All responses are JSON.

**Draft for a ticket**

```
GET http://localhost:8080/drafts/TCK-1003
```

Real output, shortened:

```json
{
  "draft": {
    "id": "DRF-1003",
    "ticketId": "TCK-1003",
    "confidence": 0.48,
    "proposedAction": "escalate",
    "riskFlags": ["angry_customer", "billing", "cancellation", "refund", "stale_knowledge"]
  },
  "decision": {
    "allowAutoSend": false,
    "requiresApproval": true,
    "blockedActions": ["issue_refund", "cancel_contract"],
    "reviewerRole": "support_lead"
  }
}
```

`confidence` is a formula (number of articles found minus number of risk flags), not a measured probability.

---

## Configuration

| Variable | Description | Example value | Required |
|---|---|---|---|
| `NEXT_PUBLIC_APP_NAME` | Reserved: not read by the code yet | `Support Knowledge Agent Control Plane` | No |
| `AGENT_ENGINE_URL` | Reserved: not read by the code yet | `http://agent:8080` | No |
| `MOCK_DATA_MODE` | Reserved: not read by the code yet | `true` | No |

The Next.js layer always runs `agent-simulation.ts` in-process, with the local sample data.

---

## Why This Project Matters

B2B SaaS support teams face a specific AI adoption problem: every team wants AI to reduce ticket load, but the moment the AI touches a refund, a cancellation, or a security configuration, the risk profile of a wrong answer is measured in lost revenue and broken customer trust — not just a bad NPS score. The missing piece is not a better language model; it is a control layer that enforces policy before output reaches a customer, maintains an auditable record of every source cited, and surfaces knowledge gaps to the people responsible for fixing them. This repo is a small model of that control layer, separating retrieval, drafting, policy, and freshness into independently testable components so the architecture is legible to an engineering team evaluating whether to build or buy.

---

## Verification

```bash
npm run check        # repo shape, contracts, Python tests, secret scan, build
npm run check:full   # same suite plus npm audit
```

Full documentation: [docs/ARCHITECTURE.md](ARCHITECTURE.md) · [docs/RUNBOOK.md](RUNBOOK.md)


## Architecture Decisions

**Why deterministic keyword-intersection retrieval instead of embedding-based search?**
Embedding search is probabilistic — the same query can return different results across model versions. Deterministic keyword intersection means a unit test can assert the exact ranked article list for a given ticket. This is critical for a compliance-oriented support system: the behavior must be auditable and reproducible, not dependent on a model that may change under you. LLM embeddings are a valid upgrade path; the retrieval interface is a clean boundary for that swap.

**Why composable risk flags instead of a single LLM judge?**
A single LLM judge makes a holistic decision — but when it blocks a draft, the operator cannot see which rule triggered it or why. Composable flags (stale-doc detection, contradiction detection, sensitive-topic classification, SLA scoring) run independently and contribute to a single policy decision. Each flag is testable in isolation, the final decision is auditable, and adding a new risk rule does not require re-training or re-prompting the whole system.

**Why JSON Schema contracts between TypeScript and Python?**
Shared types expressed in code (TypeScript interfaces, Python dataclasses) diverge silently when two runtimes evolve independently. JSON Schema is a language-neutral contract. Today CI checks the sample data against it; checking the drafts of both runtimes is still to do.

**Why block actions before human approval instead of logging them after?**
Logging after the fact means the action already happened. A refund was issued, a cancellation was processed, a security setting was changed. Here nothing is ever sent or executed: the demo shows the decision and the screen where a person would approve it.

**Why separate the Python engine from the Next.js gateway?**
The retrieval-and-drafting engine (Python) is CPU-bound and depends on the knowledge base and policy rules. The control dashboard (Next.js) is I/O-bound and depends on the ticket queue and reviewer workflow. Separating them means each can be tested, scaled, and deployed independently. The JSON Schema contract is the only thing that must stay in sync between them.

## License

MIT — see [LICENSE](../LICENSE).
