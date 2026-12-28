# Hub evaluation loop

Repeatable check for the homepage after a layout or catalog change. This is a
review loop, not a second design system.

## Surfaces

- File ledger is the default Home at `/`.
- Workspace desk is the same file at `/?view=desk`, with the destination rail
  beside it.
- Both layouts keep `HOME_H1` (`Women's Health M&A Intelligence`) and live
  census counts. Canvas mocks are not a source of numbers.

## Loop

1. Open `/` and `/?view=desk`. Confirm the H1, the coverage line, the medicine
   and biotech counts, and the recent verified transactions.
2. On the ledger, confirm Explore, Investigate, Analyze, and Validate, then the
   secondary Consumer health and Payer operations links.
3. On the desk, confirm each rail item is a link. Selecting a workspace must
   navigate. Home stays on `/?view=desk`.
4. Keep the header Workspaces menu, You are here, footer links, and the command
   palette. Do not add a second six-card directory.
5. Extend `dataset.verified.json` only after two opened public sources name the
   parties. AOA Dx Follow the Exits is a coverage frame, not a deal list.
6. Run `npm run validate:dataset` and `npm run compute:all` after any catalog
   edit. Re-check the homepage counts against the new census.

## Out of scope

Do not invent deals, prices, sector, headquarters, or founding years. Leave a
stored date unchanged when an opened page disagrees, unless the changelog
records a documented correction.
