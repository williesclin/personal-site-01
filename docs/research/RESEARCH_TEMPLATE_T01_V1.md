# Research Brief / Investment Decision Dashboard

- Template ID: `T01`
- Version: `1.0.0-candidate`
- Iteration date: 2026-12-06 (Asia/Taipei)
- Status: candidate only; not a public article and not a member entitlement

## Why this layout exists

The prior report layout is readable but largely linear. T01 makes the evidence hierarchy visible before interpretation: research question, dated evidence, comparable benchmark, conditions that support or weaken the thesis, and the next verification event. It does not turn a report into a buy or sell instruction.

## Public Research Brief

```text
[Title + research question]       [as-of date / version]
[One-paragraph decision summary]  [scope and data limits]
[Key metric] [comparison] [concentration / risk]
[Primary chart]                   [accessible data table]
[What changed]                    [why it matters]
[supporting evidence]             [counter-evidence]
[conditions / invalidation]       [next check]
[primary sources + methodology + disclosure]
```

Required inputs:

- `research_question`, `summary`, `market`, `instrument_ids`
- `data_as_of`, `published_at`, `updated_at`, `version`
- `actual_metrics[]`, each with unit, period, source ID and status (`actual`, `estimate`, `scenario`)
- `benchmark`, including identical date, currency and calculation basis or an explicit non-comparability warning
- `supporting_evidence[]`, `counter_evidence[]`, `risk_conditions[]`, `invalidation_conditions[]`
- `next_check` with a dated event or observable trigger
- chart data plus table alternative, chart interpretation and per-locale alt text

No-data state: show “No comparable observation for this period” and preserve the requested date and source. Never substitute zero. A missing current price removes price-based entry ranges but does not remove the dated research.

## Member Investment Decision Dashboard

The member view reuses the public evidence blocks and may add, only inside the existing authorized member route:

- model name, formula, parameters, data cutoff and reproducibility note;
- base, upside and downside scenarios with sensitivity table;
- alternative benchmark and stress case;
- thesis status, update trigger and prior-version change log;
- account-private overlays only when the existing server-authorized contract supplies them.

The member layer must not infer access from client state, local storage, profile metadata or a role label. The public sample and repository fixtures contain no private holdings, costs or thresholds.

## Visual components

1. `Evidence strip`: three dated metrics; actual, estimate and scenario use labels and shapes, not color alone.
2. `Comparison bridge`: reconciles the main metric with its benchmark; hides when bases do not match.
3. `Scenario matrix`: three scenarios × two drivers, with table fallback.
4. `Risk and trigger rail`: support, counter-evidence, invalidation and next check in reading order.
5. `Version history`: member-only metadata; never exposes account activity.

## Responsive and accessibility acceptance

- 1440px: evidence strip and primary chart may use two columns; reading order remains semantic.
- 390px: every block becomes one column; tables scroll inside their own labelled region; no page-level horizontal overflow.
- Minimum body contrast 4.5:1; focus visible; chart meaning does not rely on red/green.
- Every chart has title, question, unit/currency, data cutoff, source, interpretation, alt text and a data table.
- Five-language strings are independent fields. Missing translations are not rendered as empty pages or broken hreflang targets.
- Existing canonical URL, Article/NewsArticle rules and previous templates remain reversible; T01 is opt-in by report metadata.

## Release gates

- [ ] public sample integrated into a real catalog route;
- [ ] authorized member sample integrated without private data;
- [ ] 1440px and 390px screenshot review in all five locales;
- [ ] keyboard, overflow, table and chart fallback tests;
- [ ] canonical, hreflang, sitemap and structured-data readback;
- [ ] build/test and production URL readback;
- [ ] formal editorial/member receipt where the current contract requires one.

Until every applicable gate passes, this version remains a candidate in PR #119 and can be reverted by removing the two T01 documentation files and S01 assets.
