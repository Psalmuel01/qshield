# QShield — UI & product design specification
**Companion to the QShield PRD | Stellar Full Orbit 2026**

## Instructions to the implementation agent

Read this document alongside the QShield technical PRD and the supplied design kit. The PRD remains authoritative for security, data, contract interfaces and implementation scope; this specification supersedes its earlier high-level visual direction and expands its frontend information architecture. Implement the design in the actual app, not a disconnected mockup. Don't change cryptographic or transaction behavior to make the UI easier.

Inspiration: the *Unvibe* section of Koladele Olaitan's **Two prompts I design with** (December 2026), particularly its examples of real product information, typography, considered navigation, contrasting layouts, low visual noise and accessible interactions. Take the design philosophy, not the examples' branding or layouts verbatim. The flyer/carousel section is not the model for the app.

**Quality definition:** A wallet engineer should understand QShield's purpose in seconds, progress from inspection to a verified account transition without confusion, and find the interface credible enough to assess a real security integration.

Design QShield to look like an established open-source financial security product rather than a hackathon template, portfolio dashboard, crypto exchange or AI-generated landing page.

## 1. Art direction

**Working direction: “Proof, not promises.”** Cool, editorial, precise, technically confident.

- Light-first interface: porcelain white, cool off-white, ink navy text, a restrained deep cobalt action color. A single dark ink panel can frame a genuine product preview on the landing page. Do not use default neon-dark blockchain styling.
- One central visual idea: **the account remains fixed; its authorization changes**. Use a typographic before/after receipt, with the identical contract identity anchored vertically and the retired and successor fingerprints placed either side. The rejected/accepted observations and ledger evidence are the visual story.
- Create a simple, original QShield wordmark and small geometric logomark based on two linked authorization states or a key transition. Avoid stock shield-with-padlock marks, quantum particle graphics, generic circuitry, floating orbs and lock illustrations.
- Prefer readable rendered product screenshots or live, native HTML product demonstrations. If there is no deployed evidence yet, use a clearly labeled illustrative workflow showing roles and states, not fictitious accounts, transactions, timestamps or results.
- Flat surfaces, comfortable whitespace, subtle one-pixel functional boundaries. Use white space and different layout rhythm instead of placing every element inside an identical card.
- Use a single consistent Lucide icon family at normal 18–20px with consistent stroke. Icons support labels, never replace critical labels. No emoji icons.
- No purple/blue gradients, glow, glassmorphism, glowing dots, fake 3D, excessive blur, decorative numerical labels, eyebrow headings, repeated pill rows, decorative dividers, generic three-card grids, enormous shadows or fake testimonials/partner logos.
- All copy concrete and calm. No “unlock,” “seamless,” “revolutionary,” “future-proof,” “military-grade,” or unverified “quantum-safe” assertions. Use “post-quantum contract authorization” and test-only qualifications where precise.

## 2. Typography

Two intentional families, not interchangeable defaults:

| Role | Family | Why |
|---|---|---|
| Display, headings, body, UI controls | **Geologica** (variable) | Technical geometry with personality, readable counters, strong weights and a distinctive visual rhythm without a generic startup-font look. |
| Public keys, addresses, hashes, ledger/epoch numbers, code | **IBM Plex Mono** | Differentiates exact technical values from prose, supports clear aligned numbers and communicates engineering precision. |

Use self-hosted variable WOFF2 where available and verify applicable open font licensing; load through Next.js local fonts or a pinned asset. Include license notices as required. Preload only the primary face; font-display: swap with a suitable metric-matched fallback if possible. Avoid remote font requests on sensitive signing routes. Fallback UI: system sans; mono: ui-monospace. Do not silently substitute Inter, Roboto, Poppins, Montserrat, DM Sans, Space Grotesk, Geist or other generic fonts.

Typography scale (rem equivalent in the design tokens):
- Hero H1: clamp(2.5rem, 5vw, 4.5rem), 600 weight, line-height 1.04–1.1, tracking -0.035em. Allow wrap; no clipped ascent.
- Landing section headings: 36–44px, 600, line-height 1.12.
- App page heading: 30–36px, 600; section heading: 22–24px, 600.
- Body: 16px/1.55 minimum; landing body 17–18px.
- Controls: 14–16px/1.45; labels 14px; secondary caption and accessible technical values 12–14px.
- Set tabular-nums for quantities. Prefer ordinary 400 and 600 weights on a screen; use semibold for primary actions.
- Body paragraphs 45–75 characters wide, headings balance where supported. No letter-spaced uppercase banner labels. Never make critical warnings or amounts tiny.

## 3. Design tokens

Use CSS variables, mapped once into Tailwind/shadcn theme tokens; don't hardcode raw hex per component.

```css
:root {
  --background: #F5F7FA;
  --surface: #FFFFFF;
  --foreground: #152033;
  --muted-foreground: #46566B;
  --line: #DCE3ED; /* nonessential separator only */
  --control-border: #69798D; /* meaningful input boundary */
  --accent: #1948B8;
  --accent-foreground: #FFFFFF;
  --dark-surface: #152033;
  --dark-muted: #C1CCDC;
  --dark-focus: #91B3FF;
  --success: #126246;
  --success-surface: #E7F5EE;
  --danger: #A12636;
  --danger-surface: #FBECEF;
  --warning: #7B4E13;
  --warning-surface: #FFF5DF;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
}
```

Use status colors only for status, with text and an icon. Warning amber is not a brand accent or page background; it communicates a real risk. No color-only meaning. Focus indicator: 2px solid accent plus 2px offset on light surfaces; use dark-focus on dark surfaces. Avoid assigning decorative line color to a critical input border. Recalculate any additional hover/pressed/focus color, theme variation or overlay.

Computed WCAG contrast ratios (foreground/background):
| Pair | Ratio |
|---|---:|
| Ink on cool background | 15.21:1 |
| Ink on white | 16.33:1 |
| Muted on cool background | 6.98:1 |
| Muted on white | 7.49:1 |
| Accent on white / white on accent | 7.89:1 |
| Accent on cool background | 7.35:1 |
| White on dark surface | 16.33:1 |
| Dark muted on dark surface | 10.06:1 |
| Dark focus on dark surface | 7.85:1 |
| Success on success surface | 6.53:1 |
| Danger on danger surface | 6.45:1 |
| Warning on warning surface | 6.59:1 |
| Control border on white | 4.45:1 |
| Control border on cool background | 4.15:1 |

All designated normal text pairs exceed 4.5:1; control-border is intended for graphical boundaries, not normal text. Verify actual composited colors in browser, including focus/selected/hover states, and don't assume these checks certify the full site.

Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128px. Page max width 1280px (1400 for unusually wide technical data); desktop landing gutter 48–64px, tablet 24–32px, mobile 16–20px. App gutter 24–32px desktop, 16px mobile. Keep group padding smaller than inter-group spacing.

Buttons: 44–48px height, 10px radius, no pill styling by default. Primary solid cobalt, secondary neutral outlined, tertiary text with clear affordance. One dominant action per section. Use actual status labels when meaningful. Border radius 6/10/16 only. Shadows reserved for menus/dialog elevation.

## 4. Information architecture and navigation

There are two distinct spaces: the public product website and the authenticated/local-signing workspace. No forced login to understand the product or inspect a public account. Build using the existing Next.js route structure with shared layout primitives.

### Public website
- `/` Landing
- `/how-it-works` Optional; may be a real anchor to the landing workflow instead of duplicating content
- `/docs` Actual integration documentation, or an explicit link to the real public repository's README/docs
- `/security` Actual threat model, limitations and support links
- `/app` Product workspace entry

Header: left original wordmark, center/right compact nav **Product / How it works / Developers / Security**, right **Open app** primary button. Product/How it works may be working section anchors. Developers leads to real docs, not a placeholder. Add GitHub in footer and optionally nav when public repo exists. Sticky top navigation only if it stays unobtrusive. Mobile: logo, Open app, accessible menu; keyboard support, focus restoration and escape. No dead links, pricing, investor logos or marketing sections without real content.

### Application shell
Desktop: 236–248px sidebar and main area. Top contextual bar includes page title/account selector and a quiet **Stellar Testnet** network indication. Connected G-address shown truncated with accessible full-value copy. No account secret shown. Sidebar navigation:
- Overview — `/app`
- Inspect account — `/app/inspect`
- Create & migrate — `/app/create`
- Smart account — `/app/account/[id]`
- Transition Lab — `/app/account/[id]/transition`
- Evidence — `/app/account/[id]/evidence` or a real evidence section in Transition Lab
- Documentation and Back to website at the bottom

For routes requiring account selection, show a purposeful choose-account or create-account view. Do not render a dummy account. Current item is clearly marked using neutral surface, accent only as needed, aria-current. Breadcrumbs only when useful for account subpages. On mobile collapse sidebar to accessible drawer; title and testnet stay visible. Preserve workspace context when navigating. No meaningless notifications icon, avatar, charts or account filters simply to fill space.

## 5. Public landing page: exact composition and copy guidance

The landing should be complete and editorial at 1440px, not one oversized hero followed by empty sections. Avoid oversized vertical whitespace that makes navigation and product hard to discover.

### Hero
An asymmetric 5/7 or 6/6 split, aligned left, with a product preview on the right. Desktop above fold; mobile stacks copy then preview. No centered gradient headline. Give valid title wraps generous line height.

**H1:** “Change the key. Keep the account.”

Supporting copy: “QShield helps Stellar developers inspect classic account authorization, migrate test assets into a post-quantum smart account, and verify that retired signing keys can no longer authorize spending.”

Primary CTA: **Open app**. Secondary text/button: **See how it works**. Explicit small caption: “Stellar Testnet prototype. Contract-level authorization only.”

Right: one highly polished transition evidence panel, structured around a fixed smart-account identity and two authorization observations; display an illustrative state when a live report is unavailable. Once deployed, use a real report with abbreviated contract ID, epoch before/after, rejected retired key (method labeled) and accepted successor. Display genuine evidence links, never invented numbers or transactions. Native HTML with useful typography, no oversaturated decorative hero image.

### Product walkthrough
Heading: “From classical authorization to a verified transition.”
Show three real tasks using an ordered workflow, not identical icon cards:
- Inspect the original account and its signer configuration.
- Create/fund a verified Soroban contract account using ML-DSA.
- Validate and replace the active key; verify address/balance continuity and retired-key rejection.

Use one integrated walkthrough with distinct views (an inspector excerpt, transaction review, transition evidence). If not real screenshots, label illustrative and simplify to concepts. Do not use decorative 01/02/03; numbering is acceptable here as a genuine task sequence if it improves comprehension.

### The differentiator
Heading: “A key change you can verify.”
Two-column evidence-oriented content: left short explanation of proof of possession and current-policy approval; right a receipt-like panel showing same C-address, changed fingerprint, epoch and status. Describe the specific difference between moving funds from G to C and replacing the key within C. Show clearly that different ML-DSA parameter sets share one cryptographic family.

### Developer section
Heading: “Built for Stellar developers.”
Explain CAP-87, native host verification, SDK and reproducible CLI. Use real, implemented code example from repository once it exists, with copy control. Link to README/run instructions, contract source, deployment manifest and measured benchmarks when available. Do not put fabricated sample command outputs or copied competitor logos in this section.

### Security section and final CTA
Heading: “Know what is protected.”
A concise boundary: Soroban contract authorization is the demo; outer Stellar transaction envelope remains Ed25519; prototype is unaudited and Testnet-only. Link to actual security documentation. Place a final primary “Open app” action, avoid repeating the hero paragraphs.

### Footer
QShield wordmark + one factual product description. Product links: Inspect, Create & migrate, Transition Lab (with account-selection entry if necessary), Developer docs, Security, GitHub. “Stellar Testnet. Open-source prototype.” Only link real pages. Add original favicon, theme-color, page title/description, and a social preview generated from actual product direction.

## 6. Workspace page requirements

### Overview
Real account state, not SaaS vanity metrics. With no account: “Inspect an account” and “Create a smart account” paths; brief explanation that inspection does not require keys. When account exists: a single account identity panel with real XLM balance, verified authorization classification, policy epoch, current signer and latest observed ledger. Prominent next task. Recent activity only if actual chain/evidence data available.

### Inspector
Title: “Inspect an account.” Address field with visible label and format validation, submit “Inspect account”, network and observation time. Results use a clear readable status line, account details, signer table (type, weight, thresholds), relevant balance, limitations and primary recommended next action. Unknown contract authorization is not a green success state. No meaningless readiness percentage.

### Create & migrate
Focused stepper (actual steps, not decorative numbers): policy → keys → backup → deploy → verify → deposit. One active task and one main action. Existing step state preserved. Layout with form main area and useful summary/checks side panel on desktop; stacked on mobile. Show both successful and failed states and safe reload/abort behavior. No simulated success.

### Smart account
Clear identity and current policy, balance, fingerprint and epoch. Transfer form vs account summary. Transaction review is a deliberate dialog or dedicated review screen before authorization. Show exact recipient, asset, amount, network, fee estimate, fee payer, current policy and full details. Explicitly identify what will be signed; never silently authorize.

### Transition Lab — the signature screen
Page title “Transition Lab” and helper “Replace the active signing key without changing this smart account's address.”
- Anchor: fixed C-address and before balance.
- Compare current vs successor key in aligned columns: algorithm, fingerprint, epoch, PoP status; neutral styling until actual results.
- Confirmation step for backup verification, successor proof, approval by current policy, exact intended change.
- Ledger transaction status with honest waiting/error states.
- Evidence table: checks, expected result, observed result, method (local / RPC simulation / confirmed transaction), receipt reference where available.
- Use concise status typography and check/error icons; no animation that implies success before confirmation.
- Preserve same-address and balance-continuity observations, then explicitly show retired-key rejection and successor success. Export evidence report with real data.
- Recovery unavailable: say so and offer safe next steps, never a “recover” button without an implemented mechanism.

### Evidence
Readable receipt-style report and actual download button for JSON. Account and policy snapshots, transaction receipts, separate observed checks and resource metrics. Exact decimals, monospaced addresses, hashes and ledger values; allow copy and explorer redirect. Distinguish estimates from paid fees, local tests from ledger transactions, and stale data from confirmed results. If no report, provide direct path to Transition Lab with account prerequisites.

## 7. Component system and states

Maintain consistent primitives rather than styling each route independently:
- SiteHeader, SiteFooter, AppSidebar, AppTopbar, PageHeading
- Button, IconButton, LinkButton, FormField, Select, Dialog, Drawer, Tooltip
- AddressValue (truncated display + accessible full value + copy), KeyFingerprint, Amount, NetworkStatus
- StatusMessage (neutral / success / error / warning with text), EmptyState, LoadingSkeleton
- AccountSummary, SignerTable, TransactionPreview, Stepper, TransitionComparison, EvidenceTable, ReceiptPanel
- Local state / connecting / pending / confirmed / failure / unknown outcome distinctly modeled using actual operation status; never conflate progress and success.

Inputs use label and helper/error text, correct input mode, disabled and loading states, retain entered values upon errors. Buttons must have visible hover, pressed and focus; use fixed width where loaders would cause movement. Icon buttons have accessible names and 44px hit area. Alerts explain how to resolve errors. Toasts supplement rather than replace inline feedback. Focus management and dialog escape must work. The account selector should not suggest persistence of plaintext key material. The app cannot display or log secret keys.

## 8. Responsive and accessibility acceptance

- Check desktop screenshots at 1440px, tablet at 768px, and mobile at 390px and 320px. Test 200% browser zoom. Navigation never overflows or hides core actions.
- Landing hero stacks cleanly and headline wraps. On 390px app, forms, code, addresses and evidence tables adapt to stacked labeled rows or locally scrollable technical content; no page-level horizontal scroll. Preserve copyable full values.
- 44x44px minimum touch targets, clear focus-visible rings, keyboard navigation, dialog focus trap/return, aria-current, semantic headings, live regions for transaction status, associated form labels/errors and accessible link names.
- Meets WCAG AA text and relevant graphical contrast, calculated for actual rendered colors. Main text >=16px, no crucial text below 12px.
- Limit motion to 150–250ms state transitions and purposeful reveals <=400ms, displacement <=16px, no bouncing, looping or scroll theatrics. Respect prefers-reduced-motion.
- Set screenshot/image dimensions explicitly, stable table/card height where useful, no font/image layout shifts. Self-host assets, reduce unnecessary bundle size and keep signing routes free of analytics/tracking.
- Actual 404 page with “Back to QShield” action; designed no-account, no transactions, unsupported address and RPC unavailable views; no blank errors.
- Use skeleton only for loading, not imitation transactions; factual empty state once loaded. Critical security and irreversible transfer information persists until resolved.

## 9. Frontend implementation / quality gates

1. Establish design tokens, local fonts, logo/favicon and reusable primitives before page-level styling. No generic shadcn template appearance; customize CSS variables and component geometry.
2. Implement header, footer, responsive app shell and all working route links. Use sensible active states. Link to real documentation.
3. Build the public landing page and one verified product preview. Work with SDK outputs and real deployment manifest, or visibly label illustrative content. Do not create mock crypto paths to accelerate presentation.
4. Wire inspector, migration, smart account, transition and evidence to tested SDK and contract flows. Preserve constraints and test-only claims from PRD. If a route cannot be implemented safely, implement a real read-only or CLI-backed flow with explicit instructions, not an inert button.
5. Run production build, lint, typecheck, automated UI smoke and keyboard flows. Test all nav links and button actions. Review 390px, 768px, 1440px screenshots. Verify real transaction links, address formatting, loading/errors, long strings and last-ledger display.
6. Use the supplied Unvibe audit principles: scan for gradients, default fonts, decorative eyebrows, middle-dot pills, thick side borders, unnecessary lines, fake logos, infinite animation, missing focus rings and fake placeholder data. Fix issues before submission.
7. Capture final landing, mobile workspace and Transition Lab screenshots; ensure the flagship on-chain demo is understandable with no explanation. Record a short real demo only after engineering acceptance gates pass.

**Never trade correctness for polish.** The app should feel finished, but the user must be able to distinguish actual results, simulations, illustrative workflow and unavailable functionality.

## 10. Coding agent brief

Implement this as the visual companion to the existing QShield PRD. Use the technical PRD's architecture, build schedule and contract constraints. Treat this document as the authoritative frontend design direction. Deliver a distinctive public landing page, complete responsive navigation, consistent typography, functional workspace and a polished Transition Lab. Start from the actual product task, not a default crypto dashboard. Review the supplied design kit's Unvibe examples and apply their anti-template principles; don't replicate the source examples.

Retain the working product and testnet implementation as the source of truth. Verify contrast, responsiveness, interaction states, genuine evidence, and navigation before saying the frontend is complete.
