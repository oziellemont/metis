# mêtis align · Language guidelines (Spanish and English)

These guidelines are mandatory for every new page, component, email, report, and platform feature in mêtis align. Use them together with the official glossary in `docs/align/METIS_ALIGN_TERMINOLOGY.md`.

**The standard:** a CEO, COO, or head of strategy in the United States should be able to read any mêtis align page without sensing that it was translated from Spanish. Both language versions are written as originals. Neither one is a copy of the other.

## 1. Verbal personality

mêtis align sounds professional, intelligent, sophisticated, human, direct, executive, results-oriented, international, and confident without being arrogant.

In practice:

- Write the way a senior partner talks to a CEO: short, specific, and free of filler.
- Make one idea per sentence, and lead with the verb.
- Prefer concrete nouns (KPIs, scorecards, performance reviews) to abstractions such as solutions or synergies.
- Earn credibility with precision rather than adjectives. Avoid "world-class", "cutting-edge", "unlock", "leverage", "empower", "seamless", "revolutionary", "best-in-class", and "game-changer".
- Never promise outcomes or features the platform does not deliver.

Editorial quality references (for tone, not for copying): McKinsey, Bain & Company, BCG, Strategy&, Cascade, WorkBoard, Quantive, and Asana.

## 2. English writing standards

- **Spelling.** Use American English: organization, prioritize, program.
- **Serial comma.** Always use it: "objectives, KPIs, and scorecards".
- **Apostrophes and quotes.** Use the typographic apostrophe (’) in visible copy: don’t, we’ll, company’s.
- **Contractions.** They are welcome in conversational copy (forms, confirmations, CTAs). Avoid them in methodology descriptions and legal text.
- **Address and voice.** Address the reader as "you" and the firm as "we". Use the active voice.
- **"Company" vs. "organization".** Use "organization" when talking about the whole system of people and structure. Use "company" or "business" when talking commercially.
- **Numbers.** Spell out zero to nine in prose. Use numerals for data, prices, durations in UI ("6 minutes", "12 weeks"), and anything followed by a unit. Use thousands separators in English (1,500).
- **Ranges.** Use an en dash with no spaces: 5–10 years, weeks 3–6.
- **Dates.** Format with `Intl.DateTimeFormat("en-US")`, for example "December 14, 2026". Never hard-code Spanish month names.
- **Currency.** Prices stay in Mexican pesos and are labeled MXN in both languages. Never convert them.

## 3. Interface conventions

- **Capitalization.** Use sentence case for buttons, menus, labels, headings, and tabs: "Request a proposal", "View pricing", "Client login".
- **Title case exceptions.** Use title case only for proper names and official program or module names: mêtis Alignment Index, mêtis Alignment Assessment, Strategic Architecture, mêtis Academy, Founding Clients, Growth Sprints. The practice area names (Strategy, Strategic Alignment, Growth) are always capitalized.
- **Primary CTAs.** Use these exact strings: "Request a proposal", "Request a demo", "View pricing", "Start the assessment", "Measure your alignment", "Explore the platform", "Explore our solutions".
- **Navigation.** Home · Solutions · Platform · Alignment Index · Contact · Client login.
- **Errors.** Say what happened and what to do, politely and without blame: "Please enter a valid email."
- **Success messages.** Confirm, then set the expectation: "Your message has been received. We’ll respond within two business days."
- **Placeholders.** Use realistic examples, never instructions that disappear when the user starts typing.
- **Accessibility.** Every `aria-label`, `alt`, and visually hidden label exists in both languages. Alt text describes the image; it does not repeat the heading.
- **Metadata.** Every English page sets its own title, description, keywords, Open Graph, and Twitter fields (use `metaEn()` in `components/site/sitio/idioma.ts`). Never let the Spanish root metadata leak into an English page.

## 4. Spanish writing standards

- Use Mexican business Spanish. Address the reader as "tú" on the public site.
- Keep the Spanish copy natural. Never "translate back" from English.
- Use sentence case, as in English.

## 5. Internationalization rules (public site)

- **Architecture.** Each page is a single component in `components/site/sitio/paginas/*.tsx`. It receives an `idioma: "es" | "en"` prop and reads its copy from a `T[idioma]` object with identical keys in both languages. Route files under `src/app/` and `src/app/en/` are thin wrappers.
- **Shared content.** Navigation, practice areas, approach, challenges, modules, and contact topics live in `components/site/sitio/contenido.ts` as `CONTENIDO.es` and `CONTENIDO.en`, with the same structure.
- **Routes.** Defined only in `components/site/sitio/idioma.ts` (`RUTAS`). The language switch maps every page to its equivalent and preserves `?interes=`.
- **Alignment Index.** Scoring always uses `lib/indice/questions.ts`. English text lives in `lib/indice/questions.en.ts`, keyed by the same ids. Never duplicate scoring logic per language.
- **Locale formatting.** Format dates and numbers with `toLocaleString("en-US" | "es-MX")`.
- **Stored values.** Form values stay in Spanish (sizes, industries, topics), so data and internal emails stay consistent. Only the visible labels change.
- **Internal emails.** Messages that go to the mêtis team stay in Spanish and mark the visitor’s language. Emails sent to visitors must be written in the visitor’s language.
- **Tests.** `src/lib/contacto.test.ts` checks that both languages have the same structure, that every English route exists, and that internal jargon does not appear. Extend it whenever you add a page.

## 6. Standard for new development

The English version is part of the definition of done. It is not a follow-up task. A pull request that adds or changes visible text in mêtis align must:

1. Add the string in Spanish and English, with the same key.
2. Use terminology from the glossary.
3. Set English metadata for any new public page.
4. Keep both language versions within the same layout. Adjust line breaks or container widths only if strictly necessary.
5. Pass the editorial checklist below.

## 7. Editorial quality checklist

- [ ] Reads as original English. A US executive would not suspect a translation.
- [ ] Glossary terms are used correctly and consistently.
- [ ] The function determines the term: progress review, performance review, or strategy review.
- [ ] No literal translations from the "avoid" list.
- [ ] American spelling, serial comma, typographic apostrophes.
- [ ] Sentence case in UI; title case only for proper names.
- [ ] No promises of features or outcomes that do not exist.
- [ ] Prices, plans, and conditions are identical to the Spanish version.
- [ ] Metadata, Open Graph, alt text, and ARIA labels are in English.
- [ ] Checked at 1440, 768, and 390 px wide, with no overflow or awkward wrapping.
- [ ] The Spanish version is unchanged (or the change is intentional and reviewed).

## 8. Brand line (approved)

"Strategy by design. Alignment by people. Growth by execution." is the approved English positioning line. On the site it appears in the footer of both the English and the Spanish versions, always in English, as the brand signature (the footer no longer carries a firm description). Do not use it in heroes, where it would compete with the approved headlines, and do not translate it into Spanish. It may also be used in proposals, presentations, and email signatures in English.
