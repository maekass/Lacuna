# Homepage and dossier design notes

These notes record the design decisions behind the homepage rework and the
planned dossier page. They come from outside reviewer feedback received in
December 2026. Read them before changing public pages, whether you are a person
or a coding agent.

## Who the homepage is for

The primary reader is an investor or corporate development analyst doing
diligence on a women's health company. Write the headline, the first screen, and
the first action for that reader. Other audiences are served inside the
workspaces.

## Copy rules

- Lead with a finding from the data. Do not open with a description of the
  method.
- State what the dataset is once, in plain words, with its date range and its
  count.
- Use one disclaimer per page.
- Show the sample size next to every average or comparison. Do not headline a
  comparison that rests on a handful of records.
- Do not write copy about the interface, such as instructions on how to read the
  page. If a page needs instructions, change the layout.
- Keep internal state off public pages. That includes build labels, pipeline
  status, configuration hints, and variable names.
- Delete any sentence that could appear unchanged on another product's site.
- Every count on a public page names the population it covers, and counts shown
  together describe the same population.
- A metric control's accessible name is "Why this number: " followed by the
  formatted value. When the control has a label, the name continues with ". "
  and that label. The evidence panel title stays the label.

## Layout rules

- Homepage order: headline, coverage line, dashboard, four research paths,
  recent verified transactions.
- The four research paths are Explore, Investigate, Analyze, and Validate. They
  link to the deals, research, intelligence, and methods routes. Consumer health
  and payer operations are secondary links.
- Icons come from `lucide-react`, which is already a dependency. Size them with
  Tailwind classes, not numeric props, because numeric values in JSX are counted
  by the provenance gate.
- Do not add another component library or design platform. The app already uses
  Tailwind, shadcn, Radix, and Lucide.

## Numbers and the provenance gate

The script `scripts/provenance-gate.ts` counts every numeric value rendered in
JSX under `src/components` and `src/app`, and compares the result with
`scripts/provenance-baseline.json`. Adding or removing a numeric value changes
the census and fails the check until the baseline is recorded again:

```sh
npm run gate:provenance -- --record
```

Review the baseline diff before committing it. Prefer wrapping real metrics in
the shared `Metric` component so the value carries its source.

## Testing

- CI runs the full Playwright suite in `e2e/` with `npm run test:e2e`.
- The same suite runs locally against a production build: `npm run build:ci`,
  then `npm run start:ci`, then `npm run test:e2e`.
- Workspace link names include their descriptions, so tests scope to the
  navigation landmark and match the start of the name. For example,
  `nav.getByRole("link", { name: /^Deals\b/ })`.

## Dossier page

The dossier is the hub of the product. One page per company should answer what
happened, what supports it, and what is still unknown, without sending the
reader to another workspace.

Section order: header, snapshot, timeline, transactions, clinical evidence,
investors and ownership, comparables, open questions, sources.

- Every figure and relationship links to the filing or record behind it.
- Label each item as evidence, interpretation, or uncertainty.
- Write empty fields as not disclosed or not in dataset. Never leave them blank
  or show zero.
- Every company, acquirer, investor, and trial name is a link.
- Layout reference: the detail page pattern documented by the `meta/astryx`
  design system. Use it as a reference only. Do not install it, because it is
  styled with StyleX and this app uses Tailwind.

## Agent design skills to evaluate

None of these are installed. They are candidates for improving agent-written
interface work, and none has been tested on this repository.

- `superdesigndev/superdesign-skill`: a design skill for coding agents.
- `oil-oil/oil-ui`: explores several directions and refines against screenshots.
- `Owl-Listener/designer-skills`: a collection covering research through
  delivery.

To try the first one:

```sh
npx skills add superdesigndev/superdesign-skill
```

Try one skill on the dossier page first. Keep it only if the result passes the
copy rules above.
