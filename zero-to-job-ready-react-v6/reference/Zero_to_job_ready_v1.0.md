# Zero-to-Job-Ready: The Full-Stack Software Engineer Curriculum
### An AI-Balanced, Industry-Driven Path from First Principles to a Junior Engineering Role
**Program Version 7.0**

---

## Program Overview

| Field | Value |
|---|---|
| Core Program | 39 weeks (~9 months) · ~715 hours |
| Standout Extension (optional) | +13 weeks (~3 months) · ~190 hours |
| Full Program | 52 weeks (~12 months) · ~905 hours |
| Daily Target (Core) | 3–3.5 h (average; varies by week) |
| Daily Target (Extension) | 3.5–4 h (average; varies by week) |
| Phases | 15 total — 9 Core + 6 Extension |
| Core Focus | Full-Stack (Phases 1–4) → Advanced (Phases 5–8) |
| Parallel Track | DSA (Phase 9 → Phase 12) |
| Embedded Design Awareness | ~8.5 h woven across Phases 1–4 |

*Hour and intensity figures are weekly averages — see **Part III · Program Summary → Weekly Load** for the exact week-by-week breakdown, which varies by phase rather than following a flat rate.*

---

## Design Philosophy

- **Months 1–6:** Full-stack development is the priority. DSA runs light (2 h/week). System design and generative-AI concepts are woven in as embedded design-awareness segments inside existing modules, not run as separate tracks.
- **Months 7–9 (Core completion):** Full-stack curriculum is complete. Capstone, system design, GenAI, and interview preparation take center stage, while DSA shifts into an intensive 8 h/week. **Core graduates are job-ready for junior roles at this point.**
- **Months 10–12 (Optional Extension):** For candidates who want to stand out — real users, open-source contributions, technical writing, advanced engineering, and FAANG-level DSA. Everything here layers on top of the Core Program without altering it.
- **All 15 phases share equal structural rigor.** The program configuration marks Phases 6–9 and 12–14 as side or parallel tracks relative to the main sequence.
- **Built for flexible pacing.** Miss a day and the plan shifts forward; an exam week compresses the schedule; finishing early unlocks the next day's material immediately.
- **The Core Program is never altered by the Extension.** Students who stop at 9 months are fully job-ready. Those who continue to 12 months become genuinely competitive for top-tier roles.

---

## Table of Contents

**Part I · Core Program**
1. Phase 1 — Foundations
2. Phase 2 — Frontend Engineering
3. Phase 3 — Backend Engineering
4. Phase 4 — Production Engineering
5. Phase 5 — Capstone Build
6. Phase 6 — System Design
7. Phase 7 — Generative AI Engineering
8. Phase 8 — Interview Preparation
9. Phase 9 — DSA (Parallel · Core)

**Part II · Standout Extension (Optional)**
10. Phase 10 — Extended Capstone
11. Phase 11 — Advanced Engineering Topics
12. Phase 12 — DSA Intensive (Extension)
13. Phase 13 — Open Source Contribution
14. Phase 14 — Technical Presence
15. Phase 15 — Career Launch & Final Sprint

**Part III · Program Summary**
- Weekly Load
- Milestones
- Hours Breakdown

**Appendix**
- App Configuration

---

---

# PART I · CORE PROGRAM
**Weeks 1–39 · ~9 months · ~715 hours**

---

# PHASE 1 — Foundations
**Weeks 1–5 · ~84 h · Main Focus**

---

### Module 1.1 — How the Web Works
**Week 1 · ~15 h · Level 2/5 — Foundational**

**Topics:**

**1.1.1 — Internet Fundamentals** (~5 h)
- Internet vs World Wide Web
- Clients, servers, routers, ISPs, data centres
- Public vs private networks, ports, bandwidth, latency, packet loss
- Static vs dynamic websites; frontend vs backend responsibilities

**1.1.2 — Addressing & DNS** (~4 h)
- IPv4 vs IPv6, MAC addresses, ports
- DNS resolution — domain → IP
- DNS records (A, AAAA, CNAME, MX)
- Domain registration, nameservers, subdomains, TTL/caching

**1.1.3 — Protocols & Delivery** (~4 h)
- HTTP request/response, methods, status codes
- HTTPS, TLS, certificates — SSL as obsolete predecessor
- TCP (3-way handshake) vs UDP
- Proxies, reverse proxies, VPNs
- Client–server model and request lifecycle

**1.1.4 — Browser Rendering** (~2 h)
- HTML → DOM, CSS → CSSOM
- Render tree, style calculation, layout, paint, compositing
- DevTools: Network, Elements, Console, Application

**Build:** Document the URL-to-rendered-page journey for a real website

---

### Module 1.2 — Developer Environment & Git
**Week 2 · ~15 h · Level 2/5 — Foundational**

**Topics:**

**1.2.1 — Environment Setup** (~3 h)
- VS Code, extensions, editor settings
- Node.js LTS + npm
- Files, folders, absolute vs relative paths
- Browser DevTools setup

**1.2.2 — Terminal & Shell** (~4 h)
- `pwd`, `ls`, `cd`, `mkdir`, file creation, copy/move
- Processes, ports, stopping servers
- Shell differences (PowerShell / Git Bash / WSL)
- Destructive commands — safety awareness

**1.2.3 — Git Fundamentals** (~5 h)
- Repository, working tree, staging, commit, history
- `git init`, `clone`, `status`, `add`, `commit`, `log`, `diff`, `pull`, `push`
- Branching, switching, merging, conflict resolution
- `.gitignore`; commit lockfiles not `node_modules`

**1.2.4 — GitHub & Collaboration** (~3 h)
- Profile, repo, README
- Issues, project boards, pull requests
- Code review etiquette
- Agile / Scrum / user stories / acceptance criteria

**Build:** Public GitHub repo — README + feature branch + merged PR

---

### Module 1.3 — JavaScript Essentials
**Weeks 3–5 · ~54 h · Level 3/5 — Intermediate**

**Topics:**

**1.3.1 — Variables, Data Types & Coercion** (~5 h)
- `const`/`let`/`var` — scope, hoisting, TDZ
- Primitives: string, number, bigint, boolean, undefined, null, symbol
- Reference types: objects, arrays, functions
- `typeof` + edge cases
- Truthy/falsy, `==` vs `===`, implicit vs explicit coercion

**1.3.2 — Operators, Conditions & Loops** (~4 h)
- Arithmetic, assignment, comparison, logical operators
- `if`/`else-if`/`else`, `switch`, ternary
- `for`, `while`, `do-while`, `break`, `continue`
- Short-circuit, optional chaining, nullish coalescing

**1.3.3 — Functions & Closures** (~7 h)
- Declarations vs expressions vs arrow functions
- Parameters, arguments, return values, defaults
- Lexical scope, block scope, function scope
- **Recursion** — base case, termination, stack trace
- Closures and state encapsulation
- Callbacks, higher-order functions
- Execution context, call stack

**1.3.4 — Arrays & Methods** (~7 h)
- Create, access, `length`, mutation
- `push`/`pop`/`shift`/`unshift`/`slice`/`splice`
- `map`/`filter`/`reduce`/`some`/`every`
- `sort` with comparators, `flat`/`flatMap`
- Multidimensional arrays

**1.3.5 — Strings, Numbers & Built-ins** (~4 h)
- Template literals + common string methods
- Search, split, join, trim, replace, transform
- `Number`, `Math`, `Date`, `Intl`
- `Set` and `Map` vs arrays/objects
- `JSON.parse` / `stringify` safely

**1.3.6 — Objects & OOP** (~9 h)
- Key-value pairs, dot vs bracket notation
- Nested objects, destructuring, spread, rest
- `Object.keys`/`values`/`entries`/`assign`/`freeze`/`seal`
- Classes, constructors, `this`
- Prototypes, prototype-chain, inheritance, composition
- `[Design Awareness]` SOLID principles in class design — SRP, OCP, LSP, ISP, DIP *(~1.5 h)*

**1.3.7 — Async JavaScript & Error Handling** (~10 h)
- Call stack, event loop, task queue, microtask queue
- Callbacks → promises → `async`/`await`
- `try`/`catch`/`finally`
- `Promise.all`/`allSettled`/`race`/`any`
- `setTimeout`, `setInterval`, `requestAnimationFrame`

**1.3.8 — TypeScript Basics** (~5 h)
- Setup, `tsconfig`, primitives
- `unknown` vs `any`, type narrowing
- Interfaces vs type aliases
- Union and intersection types

**1.3.9 — ES Modules & Code Organisation** (~3 h)
- `import`/`export`
- Small files, clear responsibilities
- Testing pure functions

**Build:** JavaScript app — structured data + external API

---

# PHASE 2 — Frontend Engineering
**Weeks 6–13 · ~131 h · Main Focus**

---

### Module 2.1 — HTML & CSS
**Weeks 6–7 · ~30 h · Level 3/5 — Intermediate**

**Topics:**

**2.1.1 — Semantic HTML & Forms** (~8 h)
- Semantic tags (`header`/`nav`/`main`/`section`/`article`/`aside`/`footer`)
- Heading hierarchy, landmarks, links, images, alt text
- Forms: labels, inputs, native validation (`required`/`min`/`max`/`pattern`)
- Buttons, submit, GET vs POST

**2.1.2 — CSS Core** (~8 h)
- Selectors, specificity, cascade, inheritance
- Box model, `box-sizing`, margin/padding/border
- Units (`px`/`rem`/`em`/`%`/`vw`/`vh`)
- Typography, colour, backgrounds, shadows
- Custom properties + design tokens

**2.1.3 — Layout Mastery** (~9 h)
- Flexbox: alignment, distribution, wrapping
- CSS Grid: tracks, named areas, 2D layouts
- Combining Grid + Flex
- Positioning (`relative`/`absolute`/`fixed`/`sticky`), `z-index`
- `clamp()` / `min()` / `max()` / `aspect-ratio`

**2.1.4 — Responsive & Accessibility** (~5 h)
- Mobile-first strategy, media queries
- Container queries
- Keyboard nav, focus, contrast, ARIA
- First rule of ARIA — native HTML first

**Build:** Responsive multi-page site — accessible nav + form + Tailwind

---

### Module 2.2 — DOM & Browser APIs
**Week 8 · ~22 h · Level 3/5 — Intermediate**

**Topics:**

**2.2.1 — DOM Manipulation** (~7 h)
- DOM tree, selection (`getElementById`/`querySelector`/`querySelectorAll`)
- Traversal, `closest`, live vs static collections
- Safe manipulation (`textContent` vs `innerHTML` risks)
- Create/append/insert/remove, document fragments

**2.2.2 — Events & Forms** (~6 h)
- `addEventListener`, bubbling, capturing, delegation
- Click, input, change, submit, keyboard, pointer events
- Form validation, `preventDefault`, loading/disabled states

**2.2.3 — Browser APIs & Storage** (~5 h)
- `window`/`navigator`/`location`/`history`
- `localStorage`/`sessionStorage`, cookies + attributes
- `URL`, `URLSearchParams`, clipboard, visibility

**2.2.4 — Fetch, CORS & Performance** (~4 h)
- `fetch` request/response, error handling
- JSON bodies, headers
- CORS, same-origin policy, preflight
- Loading/success/empty/error UI states
- Debouncing, throttling, DevTools debugging

**Build:** Deployed interactive app — persistence + API + error states

---

### Module 2.3 — React in TypeScript
**Weeks 9–11 · ~44 h · Level 4/5 — Advanced**

**Topics:**

**2.3.1 — React Foundations** (~6 h)
- Why React; declarative vs imperative
- SPA, client-side navigation
- Vite setup, project structure, JSX rules
- Components, props, children, lists, keys

**2.3.2 — State & Re-rendering** (~8 h)
- `useState`, immutable updates
- Re-rendering, reconciliation, state preservation
- Derived state vs duplicated state
- Lifting state up, prop drilling, composition

**2.3.3 — Hooks & Effects** (~10 h)
- Rules of Hooks
- `useEffect` — dependency arrays, cleanup, external sync
- `useRef` for mutable values and DOM refs
- `useMemo`, `useCallback` — when measured
- Custom hooks for reusable logic
- `useContext`, `useReducer`

**2.3.4 — Forms, Routing & API** (~10 h)
- Controlled inputs, React Hook Form + Zod
- React Router: nested routes, layouts, params, protected routes
- TanStack Query: fetching, caching, mutations, invalidation
- Loading/error/empty states

**2.3.5 — State Management & Performance** (~10 h)
- Local vs server vs global state decisions
- Zustand, Redux Toolkit principles
- `React.memo`, code splitting, Suspense, error boundaries
- React DevTools profiling
- `[Design Awareness]` Component design patterns — when to split, when to compose, smart vs dumb components *(~1.5 h)*

**Build:** Typed React dashboard — routing + forms + API + reusable components

---

### Module 2.4 — Next.js & Advanced TypeScript
**Weeks 12–13 · ~35 h · Level 4/5 — Advanced**

**Topics:**

**2.4.1 — Next.js App Router** (~9 h)
- React vs full-stack React framework
- File-based routing, layouts, loading/error files
- Dynamic segments, route groups
- Metadata, static assets

**2.4.2 — Server vs Client Components** (~8 h)
- React Server Components (model vs framework)
- Server Components default; Client Components for interactivity
- Server-only / client-only boundaries
- Hydration + mismatch causes
- Static prerendering vs request-time rendering vs streaming (SSG/SSR/ISR)

**2.4.3 — Data Fetching, Caching & Actions** (~10 h)
- Fetching in server/client contexts
- Version-specific caching model — verify defaults
- Route Handlers for HTTP endpoints
- Server Actions — validate/authenticate/authorize on server
- When Next.js backend vs separate Node backend

**2.4.4 — Advanced TypeScript** (~8 h)
- Generics with constraints, `keyof`
- Utility types (`Partial`/`Pick`/`Omit`/`Record`/`Awaited`)
- Discriminated unions
- Conditional types intro
- Runtime validation with Zod → inferred types

**Build:** Typed Next.js app — server/client boundaries + data fetch + validated mutation + auth

---

# PHASE 3 — Backend Engineering
**Weeks 14–19 · ~101 h · Main Focus**

---

### Module 3.1 — Backend Engineering
**Weeks 14–16 · ~44 h · Level 4/5 — Advanced**

**Topics:**

**3.1.1 — Node.js & Express** (~8 h)
- Node.js runtime, event loop, non-blocking I/O
- npm, `package.json`, scripts, env vars
- HTTP servers, Express setup
- Routes, controllers, services

**3.1.2 — REST API Design** (~10 h)
- REST resources, representations, statelessness
- Resource-oriented routes, HTTP methods
- Status codes, response shapes
- Pagination, filtering, search, sorting
- Versioning, idempotency keys
- `[Design Awareness]` API design reflection — REST vs RPC, resource design, when to call external AI APIs *(~2 h included)*

**3.1.3 — Architecture & Middleware** (~8 h)
- MVC, layered architecture
- Route/controller/service/repository responsibilities
- App-level, router-level, third-party middleware
- Centralised error handling
- Zod validation + sanitisation
- Structured logging + request IDs

**3.1.4 — Auth & Security** (~12 h)
- AuthN vs AuthZ
- Argon2id/bcrypt + unique salt
- Sessions (secure cookies) vs bearer tokens
- JWT — signature, claims, expiry; signed ≠ encrypted
- OAuth 2.0 vs OIDC
- RBAC + server-enforced permissions
- CSRF, XSS, SSRF, injection, broken access control
- CORS, security headers, rate limiting
- Secrets management, least privilege

**3.1.5 — Documentation & Ops** (~6 h)
- OpenAPI/Swagger
- Postman collections
- Health checks, graceful shutdown

**Build:** Documented REST API — validation + authN + RBAC + centralised errors

---

### Module 3.2 — PostgreSQL & Relational Databases
**Weeks 17–18 · ~37 h · Level 4/5 — Advanced**

**Topics:**

**3.2.1 — Relational Modelling** (~7 h)
- Entities, attributes, relationships, cardinality
- ER diagrams, primary/foreign keys
- Normalisation + update anomalies
- `[Design Awareness]` Data modeling decisions — normalisation trade-offs, when to denormalise, schema evolution *(~1.5 h)*

**3.2.2 — SQL Fundamentals** (~10 h)
- Create DB/tables with correct types
- `SELECT`/`INSERT`/`UPDATE`/`DELETE`
- `WHERE`/`ORDER BY`/`LIMIT`/`OFFSET`
- Aggregates, `GROUP BY`, `HAVING`
- Joins (INNER/LEFT/RIGHT), subqueries, CTEs
- Parameterised queries — never concatenate input

**3.2.3 — Schema, Migrations & Prisma** (~8 h)
- Primary/foreign/unique/check constraints
- Type selection (text, numeric, date, JSON)
- 1-1, 1-M, M-M relationships
- Version-controlled migrations
- Prisma (TypeScript ORM) while retaining SQL understanding
- Seed data, failed-migration recovery

**3.2.4 — Transactions, Indexing & Performance** (~12 h)
- ACID, transaction boundaries
- Indexes, composite indexes, read/write trade-offs
- `EXPLAIN` / `EXPLAIN ANALYZE`
- Locks, isolation levels, concurrency problems
- Connection pooling, backups, N+1 avoidance
- Least-privilege DB credentials

**Build:** PostgreSQL-backed app — migrations + joins + indexes + transactions

---

### Module 3.3 — MongoDB & Document Databases
**Week 19 · ~20 h · Level 3/5 — Intermediate**

**Topics:**

**3.3.1 — MongoDB Fundamentals** (~6 h)
- Document model, BSON types, collections
- Compass, Atlas, local setup
- CRUD operations
- Embedded vs referenced documents — query-pattern driven

**3.3.2 — Mongoose & Modelling** (~7 h)
- Connect Node.js to MongoDB
- Schemas, validation, models
- `populate` and its trade-offs
- Middleware hooks (pre/post)

**3.3.3 — Indexing, Aggregation & Transactions** (~7 h)
- Single-field, compound, text, wildcard indexes
- `explain()` for plans
- Aggregation pipeline: `$match`/`$group`/`$project`/`$sort`/`$lookup`/`$facet`
- Update operators: `$set`/`$push`/`$addToSet`/`$pull`/`$pop`
- Multi-document transactions

**Build:** MongoDB/Mongoose exercise — real model + indexes + aggregation

---

# PHASE 4 — Production Engineering
**Weeks 20–26 · ~106 h · Main Focus**

---

### Module 4.1 — Advanced Full-Stack
**Weeks 20–22 · ~42 h · Level 4/5 — Advanced**

**Topics:**

**4.1.1 — Full-Stack Integration** (~8 h)
- FE → API → DB integration
- API contracts, shared types
- Client/server validation boundaries
- Dev/staging/prod config separation
- Monolith-first; avoid premature microservices

**4.1.2 — Auth & User Management** (~8 h)
- Register/login/logout/reset/verify flows
- Session and token handling across FE+BE
- RBAC dashboards + server-enforced permissions
- Refresh, expiry, revocation, account lifecycle

**4.1.3 — Uploads, Email & Payments** (~8 h)
- Multipart/form-data, Multer (memory vs disk), limits
- Content-inspection file validation
- S3/Cloudinary, signed URLs, safe deletion
- Email delivery + templates + retries
- Payment sandbox + server-side verification
- Webhooks: signature verification, replay protection, idempotency

**4.1.4 — Real-Time Features** (~8 h)
- WebSockets vs polling vs SSE
- Socket.IO: events, rooms, namespaces
- Authenticate connections + authorise rooms
- Disconnect handling, reconnection, duplicate events

**4.1.5 — Redis & Background Jobs** (~6 h)
- Redis caching, TTL, invalidation, data structures
- Pub/Sub: at-most-once, non-durable
- BullMQ: retries, backoff, delayed jobs
- Idempotent job handlers

**4.1.6 — Team Workflow** (~4 h)
- Feature branches, PRs, code review in team repo
- Conflict resolution across FE+BE
- Release checklist, architecture decision records

**Build:** Production-style full-stack — roles + uploads + payment + real-time

---

### Module 4.2 — Testing & Code Quality
**Week 23 · ~20 h · Level 3/5 — Intermediate**

**Topics:**

**4.2.1 — Testing Strategy** (~4 h)
- Unit, integration, E2E, acceptance
- Testing pyramid, risk-based scope
- Test isolation, determinism, flaky tests

**4.2.2 — Unit & Component Tests** (~6 h)
- Vitest for pure functions, utilities
- Mocking external dependencies
- React Testing Library — user-visible behaviour
- Forms, validation, loading states, error states

**4.2.3 — API & E2E Tests** (~6 h)
- Supertest for Express routes
- Isolated test DB environments
- Webhook signature + idempotency tests
- Playwright E2E — critical user journeys
- Traces, screenshots, failure evidence

**4.2.4 — Debugging & Code Review** (~4 h)
- Browser + Node.js breakpoints
- Structured logs, request IDs
- Code review for correctness, security, maintainability
- OWASP Top 10:2025 awareness
- Pre-release checklist

**Build:** Full test suite (unit + integration + E2E) in CI

---

### Module 4.3 — DevOps for Developers
**Weeks 24–25 · ~34 h · Level 4/5 — Advanced**

**Topics:**

**4.3.1 — DevOps Foundations** (~4 h)
- Dev/test/staging/prod environments
- CI/CD concepts
- Env vars, secret management
- IaC concepts

**4.3.2 — Linux & SSH** (~5 h)
- Navigation, permissions, processes
- Ports, CPU, memory, disk
- SSH + key management
- Logs and service status

**4.3.3 — Docker & Compose** (~8 h)
- Images, containers, registries, lifecycle
- Dockerfile: `FROM`/`WORKDIR`/`COPY`/`RUN`/`EXPOSE`/`CMD`
- `.dockerignore`, multi-stage builds
- Compose: app + DB + cache
- Env vars, volumes, networks, logs
- EXPOSE metadata vs runtime port publishing

**4.3.4 — Nginx & Reverse Proxy** (~5 h)
- Web server + reverse proxy roles
- Static serving + proxy to app
- TLS termination
- Domain + DNS records
- Size limits, timeouts, proxy headers

**4.3.5 — AWS Deployment** (~6 h)
- Regions, AZs, responsibility boundaries
- EC2 + deploy containerised/Node.js app
- Security groups, least privilege
- S3, RDS, IAM
- ALB, health checks, CloudFront CDN
- Billing alerts, resource cleanup
- Platform diversity: Vercel, Railway, Fly.io

**4.3.6 — CI/CD & Monitoring** (~4 h)
- GitHub Actions: lint → test → build → deploy
- Secrets in CI
- Logs, metrics, traces
- Health checks, backups, restore drills
- Horizontal vs vertical scaling

**4.3.7 — `[Design Awareness]` Conceptual HLD** (~2 h)
- Load balancers, CDNs, caching layers
- When to scale horizontally vs vertically
- Reliability trade-offs at a high level

**Build:** Deployed app — HTTPS + env config + CI/CD + backups + monitoring

---

### Module 4.4 — Review & Consolidation
**Week 26 · ~10 h · Level 2/5 — Foundational**

**Topics:**

**4.4.1 — Full-Stack Review** (~5 h)
- Revisit weak areas across Phases 1–4
- Fill gaps from university disruptions
- Update portfolio (all built projects)

**4.4.2 — Transition Planning** (~5 h)
- Reflect on strengths and gaps
- Prepare for Phases 5–8
- Read ahead on system design fundamentals

**Milestone:** Full-Stack core complete — junior full-stack developer ready

---

# PHASE 5 — Capstone Build
**Weeks 27–30 · ~45 h · Main Focus**

---

### Module 5.1 — Capstone Build & Demo Day
**Weeks 27–30 · ~45 h · Level 5/5 — Expert**

**Topics:**

**5.1.1 — Discovery & Planning** (~8 h)
- Real user problem; target users
- Functional + non-functional requirements
- User flows, data model, task plan
- Risks, dependencies, privacy

**5.1.2 — Architecture & Design** (~10 h)
- System context diagram
- API contracts, DB schema, auth rules
- Build in small, reviewable increments
- Git branches, issues, PRs
- Technical decision records

**5.1.3 — Implementation & Testing** (~18 h)
- Critical-flow tests (unit + integration + E2E)
- Accessibility, responsive, performance review
- Prod environment, secrets, domain, HTTPS
- CI/CD deploy + verify logs/health/backups
- API docs, setup instructions

**5.1.4 — Demo & Portfolio** (~9 h)
- Technical defence: architecture, trade-offs, limitations
- Portfolio: README, live demo, screenshots
- 1-page CV + project summaries

**Build:** Deployed capstone + 2 supporting projects + portfolio + CV

---

# PHASE 6 — System Design
**Weeks 31–34 · ~40 h · Side Track**

---

### Module 6.1 — Low-Level Design (LLD)
**Weeks 31–32 · ~20 h · Level 4/5 — Advanced**

**Topics:**

**6.1.1 — LLD Foundations** (~6 h)
- OOP: encapsulation, composition, relationships
- UML class + sequence diagrams
- Translating requirements to classes
- Machine-coding approach

**6.1.2 — SOLID & Design Principles** (~5 h)
- SRP, OCP, LSP, ISP, DIP
- DRY, KISS, YAGNI
- Composition over inheritance
- Dependency injection

**6.1.3 — Design Patterns** (~5 h)
- Creational: Factory, Builder, Singleton, Abstract Factory, Prototype
- Structural: Adapter, Facade, Decorator, Proxy, Composite
- Behavioural: Strategy, Observer, Command, State, Iterator, Template Method, Chain of Responsibility, Mediator
- When a simple function/composition beats a pattern

**6.1.4 — Machine Coding** (~4 h)
- Parking Lot / Vending Machine / Splitwise / Elevator
- Explain extensibility, testability, trade-offs

---

### Module 6.2 — High-Level Design (HLD)
**Weeks 33–34 · ~20 h · Level 5/5 — Expert**

**Topics:**

**6.2.1 — HLD Foundations** (~6 h)
- Functional vs non-functional requirements
- Scale, traffic, latency, availability, consistency, durability
- Back-of-envelope estimation
- Architecture diagrams (context/container/component)

**6.2.2 — Core Distributed Components** (~7 h)
- Load balancers, CDNs, API gateways
- Caching, TTL, invalidation, consistency
- Indexing, replication, sharding
- Sync REST vs async messaging
- Queues, event-driven, idempotent consumers
- Retries, timeouts, circuit breakers, rate limiting

**6.2.3 — Scalable Architecture** (~7 h)
- Monolith vs modular monolith vs microservices
- Service boundaries by domain + data ownership
- Eventual consistency, sagas, outbox pattern
- Observability: logs, metrics, traces
- AWS architecture (VPC, IAM, ECR, ECS, Fargate, ALB, CloudWatch)
- 2 full HLD mock interviews

---

# PHASE 7 — Generative AI Engineering
**Weeks 35–37 · ~35 h · Side Track**

---

### Module 7.1 — GenAI Foundations
**Weeks 35–36 · ~20 h · Level 4/5 — Advanced**

**Topics:**

**7.1.1 — LLM Fundamentals** (~6 h)
- Tokens, tokenisation, context windows
- Temperature, sampling, hallucination
- Message roles (system/user/assistant)
- Probabilistic ≠ deterministic

**7.1.2 — Calling LLM APIs** (~6 h)
- Secure API calls from backend
- Token budgets, cost awareness
- Rate limits, retries, backoff
- API key protection

**7.1.3 — Prompt Engineering & Structured Output** (~8 h)
- Clear instructions, few-shot, constraints
- JSON mode, schema-constrained outputs
- Zod validation of AI responses
- Tool/function calling — validate, authorize, execute
- Streaming + progressive UI

---

### Module 7.2 — RAG & Advanced Patterns
**Week 37 · ~15 h · Level 4/5 — Advanced**

**Topics:**

**7.2.1 — Embeddings & Retrieval** (~5 h)
- Embeddings as semantic vectors
- Similarity search, distance metrics
- Chunking strategies, metadata
- Vector DBs / vector extensions
- Privacy, access control, deletion

**7.2.2 — RAG Pipeline** (~6 h)
- Ingest → parse → chunk → embed → retrieve → rerank → answer
- Grounding answers, source references
- Handling missing evidence
- Evaluating retrieval quality vs answer quality

**7.2.3 — AI Evaluation & Safety** (~4 h)
- Test datasets, correctness, groundedness
- Model confidence ≠ calibrated probability
- Prompt injection, untrusted content
- Moderation, data minimisation

**Build:** RAG-based Document QA with traceable sources + Zod-validated outputs

---

# PHASE 8 — Interview Preparation
**Weeks 38–39 · ~25 h · Side Track**

---

### Module 8.1 — Interview Preparation
**Weeks 38–39 · ~25 h · Level 4/5 — Advanced**

**Topics:**

**8.1.1 — DSA Mock Rounds** (~6 h)
- Think-aloud, complexity, follow-ups
- Timed problem solving
- Communication under pressure

**8.1.2 — LLD + HLD Mock Rounds** (~6 h)
- Structure, deep-dive, failure scenarios
- Defend design decisions
- Trade-off discussions

**8.1.3 — Behavioral Interviews** (~5 h)
- STAR method
- 8 prepared stories (conflict, failure, ownership, teamwork, learning, ambiguity, influence, growth)
- Mock behavioral round

**8.1.4 — Portfolio & Applications** (~8 h)
- Resume optimisation (ATS-friendly, quantifiable impact)
- LinkedIn polish, cold outreach
- Take-home strategy
- 20+ applications sent
- 3+ mock HR rounds

**Core Program Milestone:** Job-ready junior full-stack developer

---

# PHASE 9 — DSA (Parallel · Core)
**Weeks 5–39 · ~148 h · Parallel Throughout**

---

### Module 9.1 — Problem-Solving Foundations
**Weeks 5–10 · ~12 h (light 2 h/week) · Level 2/5 — Foundational**

**Topics:**

**9.1.1 — Complexity Analysis** (~4 h)
- Time + space complexity
- Big-O notation, common growth rates (O(1) → O(n!))
- Complexity reduction techniques

**9.1.2 — Problem-Solving Framework** (~4 h)
- Inputs, outputs, constraints, examples
- Dry runs, edge cases
- Brute-force baseline before optimising

**9.1.3 — Basic Patterns** (~4 h)
- Conditions, loops, math operations
- Divisibility, primes, powers, sqrt, GCD
- Small practice problems

---

### Module 9.2 — Arrays, Strings & Hashing
**Weeks 10–18 · ~16 h (light 2 h/week) · Level 3/5 — Intermediate**

**Topics:**

**9.2.1 — Array Fundamentals** (~4 h)
- Traverse, insert, delete, update
- Rotation algorithms
- 2D arrays: rows, columns, diagonals, matrix search

**9.2.2 — Two Pointers & Sliding Window** (~4 h)
- Two-pointer patterns
- Sliding window (fixed + variable)
- Prefix sums
- Kadane's algorithm (max subarray)

**9.2.3 — String Patterns** (~4 h)
- Palindrome, anagram
- Character frequency
- Longest common prefix
- String transformation, search, split/join

**9.2.4 — Hashing (Set & Map)** (~4 h)
- `Set`/`Map` operations
- Membership, frequency, lookup problems
- When hashing beats sorting

---

### Module 9.3 — Recursion & Core Patterns
**Weeks 18–26 · ~16 h (light 2 h/week) · Level 3/5 — Intermediate**

**Topics:**

**9.3.1 — Recursion** (~6 h)
- Call stack, base case, recursive relation
- Tracing recursive calls
- Space complexity of recursion
- Common recursive patterns

**9.3.2 — Backtracking Basics** (~5 h)
- Subsets, permutations, combinations
- N-Queens intro
- Pruning strategies

**9.3.3 — Interview Patterns** (~5 h)
- Recognise patterns quickly
- Communicate approach
- Timed practice sets

---

### Module 9.4 — Searching, Sorting & Binary Search
**Weeks 27–30 · ~32 h (intensive 8 h/week) · Level 4/5 — Advanced**

**Topics:**

**9.4.1 — Sorting Algorithms** (~12 h)
- Selection, insertion, merge, quick sort
- Cyclic sort
- Time + space comparison
- Stability, in-place vs out-of-place

**9.4.2 — Binary Search** (~12 h)
- Sorted arrays
- Lower bound, upper bound, first/last occurrence
- Rotated arrays
- 2D matrix search
- Answer-space binary search

**9.4.3 — Practice Set** (~8 h)
- 15–20 medium problems
- Weekly contest participation

---

### Module 9.5 — Linked Lists, Stacks & Queues
**Weeks 30–32 · ~16 h (intensive 8 h/week) · Level 4/5 — Advanced**

**Topics:**

**9.5.1 — Linked Lists** (~6 h)
- Singly, doubly, circular
- Traverse, insert, delete, search
- Reversal, cycle detection, middle element
- Merge sorted lists

**9.5.2 — Stacks** (~5 h)
- Array + linked-list implementation
- Push, pop, peek, isEmpty, size
- Monotonic stack pattern
- Valid parentheses, next greater element

**9.5.3 — Queues** (~5 h)
- Array + linked-list implementation
- Circular queue, deque
- Sliding window maximum (deque pattern)

---

### Module 9.6 — Trees, Heaps & Graphs
**Weeks 32–35 · ~24 h (intensive 8 h/week) · Level 4/5 — Advanced**

**Topics:**

**9.6.1 — Trees** (~10 h)
- Terminology, binary trees, types
- Preorder/inorder/postorder/level-order traversals
- Height, diameter, path sum
- Lowest Common Ancestor
- Symmetry check

**9.6.2 — Binary Search Trees** (~4 h)
- Properties, search, insert, delete
- Average vs worst-case complexity
- Validation, range queries

**9.6.3 — Heaps** (~4 h)
- Min-heap, max-heap, priority queues
- Heapify, insert, extract
- Top-k problems

**9.6.4 — Graphs** (~6 h)
- Adjacency list/matrix
- BFS, DFS
- Connected components, cycle detection
- Bipartite, topological sort

---

### Module 9.7 — Backtracking, Greedy & DP
**Weeks 35–39 · ~32 h (intensive 8 h/week) · Level 5/5 — Expert**

**Topics:**

**9.7.1 — Backtracking** (~8 h)
- N-Queens, Sudoku, word search
- Subset sum
- Optimizing with pruning

**9.7.2 — Greedy Algorithms** (~6 h)
- Greedy choice property
- Proving/testing greedy suitability
- Interval scheduling, coin change variants

**9.7.3 — Dynamic Programming** (~12 h)
- Memoisation vs tabulation
- 1D DP: Fibonacci, climb stairs, house robber
- 2D DP: grid paths, edit distance, LCS
- Knapsack variants
- When DP beats greedy/recursion

**9.7.4 — Interview Preparation** (~6 h)
- Mixed problem sets (easy + medium)
- Communication drills
- Timed mock interviews

**Target:** 150–180 total problems solved

---

# PART II · STANDOUT EXTENSION
**Weeks 40–52 · ~3 months · ~190 hours**

*Optional track for candidates targeting top-tier roles. The Core Program above remains complete and unchanged.*

---

# PHASE 10 — Extended Capstone
**Weeks 40–43 · ~45 h · Main Focus**

### Module 10.1 — Extended Capstone Intensive
**Weeks 40–43 · ~45 h · Level 5/5 — Expert**

**Topics:**

**10.1.1 — Real Users & Feedback** (~10 h)
- Onboard 10+ real users
- Instrument analytics (signup, activation, retention)
- Collect structured feedback (surveys, interviews)
- Iterate on real pain points

**10.1.2 — Production Observability** (~10 h)
- Sentry error tracking + source maps
- Structured logs with correlation IDs
- Metrics dashboard (response time, error rate, DB latency)
- Alerting rules for critical failures

**10.1.3 — Scaling Feature** (~12 h)
- Implement one: read replica / Redis cache layer / queue-based async processing
- Measure before/after with load testing
- Document architectural decision (ADR)

**10.1.4 — Documentation & Demo** (~8 h)
- Architecture Decision Records (ADRs)
- Demo video (5–10 min) with real flows
- Technical blog post about one challenge solved

**10.1.5 — Polish** (~5 h)
- Accessibility audit (axe + manual)
- Core Web Vitals optimisation
- SEO basics (meta, sitemap, robots)
- Final deployment verification

**Deliverable:** Live product with real users, monitoring, scaling feature, ADRs, demo video, blog post

---

# PHASE 11 — Advanced Engineering Topics
**Weeks 43–46 · ~25 h · Main Focus**

### Module 11.1 — Modern Engineering Specialization
**Weeks 43–46 · ~25 h · Level 4/5 — Advanced**

**Topics:**

**11.1.1 — GraphQL** (~8 h)
- Schema design (types, queries, mutations)
- Resolvers and data loading (DataLoader)
- Apollo Server / GraphQL Yoga setup
- Trade-offs vs REST; when to choose each

**11.1.2 — Advanced TypeScript** (~5 h)
- Conditional types
- Template literal types
- Mapped types
- `infer` keyword
- Type-level programming patterns

**11.1.3 — Browser Performance** (~6 h)
- Web Workers for heavy computation
- Service Workers + caching strategies
- Intersection Observer for lazy loading
- Core Web Vitals (LCP, FID, CLS) + measurement
- Performance profiling workflows

**11.1.4 — PWA & Accessibility Testing** (~6 h)
- PWA: manifest, offline mode, install prompt
- `axe` DevTools audit
- Screen reader testing (VoiceOver / NVDA)
- WCAG 2.2 AA compliance checklist

**Deliverable:** Extend capstone with GraphQL endpoint OR PWA support; full a11y audit report

---

# PHASE 12 — DSA Intensive (Extension)
**Weeks 40–48 · ~40 h · Parallel**

### Module 12.1 — FAANG-Level DSA Mastery
**Weeks 40–48 · ~40 h · Level 5/5 — Expert**

**Topics:**

**12.1.1 — Advanced Patterns** (~15 h)
- Advanced sliding window
- Monotonic stack/queue
- Union-Find (DSU) with path compression
- Dijkstra's shortest path
- Topological sort (Kahn's + DFS)
- Bit manipulation techniques

**12.1.2 — DP Deep Dive** (~10 h)
- DP on trees
- DP on strings (edit distance, palindromic partitions)
- Interval DP
- Bitmask DP
- State compression

**12.1.3 — Problem Practice** (~10 h)
- 50+ additional problems
- Focus: medium-hard LeetCode / Codeforces
- Topic-wise mixed sets

**12.1.4 — Contests & Mocks** (~5 h)
- Weekly LeetCode/Codeforces contests
- Post-contest analysis of missed patterns
- 2 timed mock interviews with feedback

**Target:** 200+ total problems solved (150 core + 50 extension)

---

# PHASE 13 — Open Source Contribution
**Weeks 42–48 · ~30 h · Parallel**

### Module 13.1 — Real Collaboration
**Weeks 42–48 · ~30 h · Level 4/5 — Advanced**

**Topics:**

**13.1.1 — Finding Your Project** (~4 h)
- Explore `good-first-issue` labels
- Choose project aligned with stack (React/Next/Node ecosystems)
- Read `CONTRIBUTING.md`, code of conduct, issue templates

**13.1.2 — Understanding the Codebase** (~6 h)
- Clone, install, run, test locally
- Read source code architecture
- Understand build system + CI pipeline
- Ask good clarifying questions

**13.1.3 — First Pull Request** (~10 h)
- Pick issue, discuss scope with maintainer
- Write focused fix/feature
- Write clear PR description with context
- Add/update tests

**13.1.4 — Review Cycle** (~6 h)
- Respond to maintainer feedback
- Iterate on changes
- Get merged — celebrate

**13.1.5 — Second Contribution** (~4 h)
- Target: 1–2 merged PRs in external repos
- Document the journey in a blog post

**Deliverable:** 1–2 merged PRs in real open source repositories

---

# PHASE 14 — Technical Presence
**Weeks 40–48 · ~20 h · Parallel**

### Module 14.1 — Visibility & Community
**Weeks 40–48 · ~20 h · Level 3/5 — Intermediate**

**Topics:**

**14.1.1 — Blog Writing** (~10 h)
- 4–5 blog posts total
- Topics: capstone learnings, OSS journey, deep-dive tech
- Publish on personal blog / dev.to / Medium
- Structure: hook, problem, approach, learnings, code

**14.1.2 — LinkedIn Presence** (~4 h)
- Profile optimisation (headline, about, featured)
- 300+ relevant connections
- Regular posts about learnings

**14.1.3 — GitHub Profile** (~3 h)
- Pinned repos (capstone, best projects)
- README with stats + skills
- Active contribution graph

**14.1.4 — Community Participation** (~3 h)
- Join dev communities (Discord, Twitter/X, dev.to)
- Help others, ask good questions
- Share wins and learnings

**Deliverable:** 4+ blog posts published · LinkedIn 300+ connections · polished GitHub profile

---

# PHASE 15 — Career Launch & Final Sprint
**Weeks 46–52 · ~30 h · Main Focus**

### Module 15.1 — Job Search & Interview Mastery
**Weeks 46–52 · ~30 h · Level 4/5 — Advanced**

**Topics:**

**15.1.1 — Resume Optimisation** (~4 h)
- ATS-friendly formatting
- Quantifiable impact (metrics, numbers)
- Role-specific project summaries
- Tailored to target companies

**15.1.2 — Networking & Cold Outreach** (~6 h)
- LinkedIn outreach templates that work
- Warm referral requests (from mutual connections)
- Direct outreach to hiring managers / tech leads
- Follow-up sequences

**15.1.3 — Applications** (~8 h)
- 20+ targeted applications
- Track in spreadsheet (Notion / Airtable)
- Iterate on rejections — improve materials

**15.1.4 — Final Mock Interviews** (~8 h)
- 5+ full mock rounds
- Rotate: DSA + LLD + HLD + behavioral
- Feedback-driven improvement
- Record + review for self-assessment

**15.1.5 — Salary Negotiation** (~4 h)
- Market research (levels.fyi, Glassdoor, Blind)
- Negotiation scripts for common scenarios
- Multiple offer handling strategy

**Deliverable:** 20+ applications sent · 5+ mock interviews done · negotiation-ready

**Program Complete — Standout Candidate Ready**

---

# PART III · PROGRAM SUMMARY

## Weekly Load

### Core Program (W1–39)

| Weeks | Main | Side | Total |
|---|---|---|---|
| W1–4 | 17 h | 0 | **17 h** |
| W5 | 15 h | 2 h (DSA) | **17 h** |
| W6–26 | 15–17 h | 2 h (DSA) | **17–19 h** |
| W27–30 | 11 h | 8 h (DSA) | **19 h** |
| W31–34 | 10 h | 8 h (DSA) | **18 h** |
| W35–39 | 12 h | 8 h (DSA) | **20 h** |

### Standout Extension (W40–52)

| Weeks | Main | Parallel | Total |
|---|---|---|---|
| W40–42 | 11 h (Capstone) | 5 h (DSA) + 2 h (Presence) | **18 h** |
| W42–43 | 11 h (Capstone) | 6 h (OSS) + 5 h (DSA) + 2 h (Presence) | **24 h** *(peak load)* |
| W43–46 | 8 h (Advanced) | 6 h (OSS) + 5 h (DSA) + 2 h (Presence) | **21 h** |
| W46–48 | 6 h (Career Launch) | 6 h (OSS) + 5 h (DSA) + 2 h (Presence) | **19 h** |
| W48–52 | 6 h (Final Sprint) | 5 h (DSA) | **11 h** |

**Note — Peak weeks W42–43 (~24 h):** app flags "intensive sprint mode," allowing a DSA-hours trim if needed.

---

## Milestones

| Week | Milestone |
|---|---|
| **W5** | DSA parallel track begins (light) |
| **W13** | Typed React + Next.js full-stack app |
| **W19** | PostgreSQL + MongoDB integrated |
| **W26** | Full-Stack core complete — junior-ready |
| **W30** | Capstone deployed |
| **W34** | System Design complete (LLD + HLD) |
| **W37** | GenAI feature shipped |
| **W39** | **Core Program complete** — job-ready junior |
| **W43** | Capstone shipped to real users |
| **W46** | 200+ DSA problems · Advanced topics done |
| **W48** | OSS PRs merged · 4+ blog posts live |
| **W52** | **Standout Program complete** — FAANG-competitive |

---

## Hours Breakdown

| Component | Core | Extension | Total |
|---|---|---|---|
| Full-Stack modules (M1.1–M4.4) | ~422 h | — | ~422 h |
| Capstone (M5.1) | ~45 h | — | ~45 h |
| System Design (M6.1–M6.2) | ~40 h | — | ~40 h |
| GenAI (M7.1–M7.2) | ~35 h | — | ~35 h |
| Interview Prep (M8.1) | ~25 h | — | ~25 h |
| DSA (M9.1–M9.7) | ~148 h | — | ~148 h |
| Extended Capstone (M10.1) | — | ~45 h | ~45 h |
| Advanced Topics (M11.1) | — | ~25 h | ~25 h |
| DSA Intensive (M12.1) | — | ~40 h | ~40 h |
| Open Source (M13.1) | — | ~30 h | ~30 h |
| Technical Presence (M14.1) | — | ~20 h | ~20 h |
| Career Launch (M15.1) | — | ~30 h | ~30 h |
| **Total** | **~715 h** | **~190 h** | **~905 h** |

---

# APPENDIX · APP CONFIGURATION

```yaml
program:
  core:
  weeks: [1, 39]
  totalHours: 715
  outcome: "job-ready-junior"
  extension:
  weeks: [40, 52]
  optional: true
  totalHours: 190
  outcome: "standout-competitive"
  combined:
  weeks: [1, 52]
  totalHours: 905

phases:
  # ─── CORE PROGRAM (W1–39) ───
  - id: P1
  name: "Foundations"
  type: main
  weeks: [1, 5]
  - id: P2
  name: "Frontend Engineering"
  type: main
  weeks: [6, 13]
  - id: P3
  name: "Backend Engineering"
  type: main
  weeks: [14, 19]
  - id: P4
  name: "Production Engineering"
  type: main
  weeks: [20, 26]
  - id: P5
  name: "Capstone Build"
  type: main
  weeks: [27, 30]
  - id: P6
  name: "System Design"
  type: side
  weeks: [31, 34]
  - id: P7
  name: "Generative AI Engineering"
  type: side
  weeks: [35, 37]
  - id: P8
  name: "Interview Preparation"
  type: side
  weeks: [38, 39]
  - id: P9
  name: "DSA"
  type: parallel
  weeks: [5, 39]
  intensity:
  light: [5, 26] # 2 h/week
  intensive: [27, 39] # 8 h/week

  # ─── STANDOUT EXTENSION (W40–52) ───
  - id: P10
  name: "Extended Capstone"
  type: main
  weeks: [40, 43]
  extension: true
  - id: P11
  name: "Advanced Engineering Topics"
  type: main
  weeks: [43, 46]
  extension: true
  - id: P12
  name: "DSA Intensive"
  type: parallel
  weeks: [40, 48]
  extension: true
  - id: P13
  name: "Open Source Contribution"
  type: parallel
  weeks: [42, 48]
  extension: true
  - id: P14
  name: "Technical Presence"
  type: parallel
  weeks: [40, 48]
  extension: true
  - id: P15
  name: "Career Launch & Final Sprint"
  type: main
  weeks: [46, 52]
  extension: true

flags:
  intensiveSprintWeeks:
  - [42, 43] # Extension peak — allow DSA trim
  coreEndWeek: 39