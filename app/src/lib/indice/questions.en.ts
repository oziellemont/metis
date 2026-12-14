/**
 * Índice de Alineación en inglés. Mismas preguntas, dimensiones y niveles que questions.ts
 * (la calificación siempre se calcula con questions.ts; aquí sólo vive el texto).
 */
import type { Dimension, Question, Level } from "./questions";

export const DIMENSIONS_EN: Record<number, Pick<Dimension, "name" | "short" | "question">> = {
  1: { name: "Strategic clarity", short: "Clarity", question: "Does everyone know where the company is going?" },
  2: { name: "Cascade and accountability", short: "Cascade", question: "Does every person know what they move and how it is measured?" },
  3: { name: "One number, one source", short: "Single source", question: "Is the same KPI reported the same way across the company?" },
  4: { name: "Management rhythm", short: "Rhythm", question: "Do meetings make decisions or argue about the numbers?" },
  5: { name: "Performance and consequences", short: "Consequences", question: "Is the bonus connected to the strategy?" },
};

export const QUESTIONS_EN: Record<number, Pick<Question, "text" | "options">> = {
  1: { text: "Does the company have a big, ambitious 5–10 year goal that is written down, measurable and dated?", options: ["It doesn’t exist", "There is a general vision with no metrics", "There is a goal, but only leadership knows it", "There is a measurable goal shared with managers", "The whole organization knows it and can quote it"] },
  2: { text: "Is that big goal translated into 3 to 5 strategic lines of action specific to the business, each with its own KPIs and projects?", options: ["No", "Informally", "They exist in an annual presentation", "They exist and each area knows which one is theirs", "Each area has its lines of action with an owner and regular reviews"] },
  3: { text: "When a strategic priority changes, do you know which KPIs, projects and people are affected?", options: ["No", "We find out by asking around", "We work it out manually", "There is a partial map", "There is a connected, up-to-date map"] },
  4: { text: "Does annual planning connect budget, goals and projects in a single exercise?", options: ["Each one on its own", "Budget without operating goals", "Goals without a linked budget", "Connected with manual effort", "A single integrated process"] },
  5: { text: "Does every manager and key employee have an explicit set of KPIs and projects they are accountable for?", options: ["No", "Only leadership", "Only managers", "Managers and middle management", "Every employee responsible for a result"] },
  6: { text: "Do KPIs have tiered targets (minimum, target, outstanding) defined before the period starts?", options: ["There are no targets", "A single target, set late", "A single target, set on time", "Several tiers for some KPIs", "Three tiers for every KPI"] },
  7: { text: "Is the scope of each KPI defined (national, region, plant, unit), along with who owns each scope?", options: ["No", "Implicitly", "Documented in some cases", "Documented in most cases", "Each scope has its own owner and target"] },
  8: { text: "Do each person’s KPIs have an agreed relative weight approved by their manager?", options: ["No", "Informally", "Yes, but it isn’t reviewed", "Yes, approved annually", "Yes, approved and adjustable each period"] },
  9: { text: "Does each KPI have a single definition (formula, unit, source) used across the whole company?", options: ["No", "Each area defines its own", "There is an incomplete glossary", "A formal catalog for most of them", "A single, mandatory catalog"] },
  10: { text: "Is the same KPI entered only once, or re-entered by every area that uses it?", options: ["Everyone enters it", "It is copied between areas", "There is one source, but it is re-entered", "Entered once, distributed manually", "Entered once, propagated automatically"] },
  11: { text: "Is there a clear person responsible for loading each KPI, and a closing date that is met?", options: ["No", "Informal owner, late close", "Clear owner, irregular close", "On-time close for most", "On-time close, monitored"] },
  12: { text: "Are results consolidated without building spreadsheets or presentations by hand every month?", options: ["All manual", "Mostly manual", "Half and half", "Mostly automatic", "Automatic consolidation"] },
  13: { text: "Are there weekly and monthly results sessions with a fixed agenda and consistent attendance?", options: ["No", "Occasional", "Monthly, irregular", "Monthly, consistent", "Weekly and monthly, consistent"] },
  14: { text: "Are sessions prepared with information already loaded, or spent building and arguing about the numbers?", options: ["The numbers are built in the session", "The numbers are debated", "Part numbers, part decisions", "Decisions on already validated data", "Pre-reading beforehand and a decision session"] },
  15: { text: "Does every session end with commitments that have an owner and a date, reviewed at the next one?", options: ["No", "They are noted and lost", "They are noted and sometimes reviewed", "They are always reviewed", "They are reviewed and escalated if missed twice"] },
  16: { text: "Do decisions made at the management level flow up to the leadership level (cascading sessions)?", options: ["No", "Informally", "By email", "In the next level’s session", "Formal, documented cascade"] },
  17: { text: "Is individual performance evaluated on the achievement of agreed goals?", options: ["By perception", "Mostly perception", "A mix", "Mostly goals", "Weighted achievement of approved goals"] },
  18: { text: "Is the bonus or variable pay calculated from weighted scorecard achievement?", options: ["There is no variable pay", "Discretionary variable pay", "Variable pay with unclear criteria", "Variable pay tied to area goals", "Variable pay tied to the individual scorecard"] },
  19: { text: "Can employees see at any time how they are tracking against their goals?", options: ["No", "At year end", "Quarterly", "Monthly", "In real time"] },
  20: { text: "Is there visible recognition for people who reach outstanding or close their commitments?", options: ["No", "Informally", "Occasionally", "Regularly", "Systematically"] },
};

export const LEVELS_EN: Record<number, Pick<Level, "name" | "reading" | "recommendation">> = {
  75: { name: "Aligned and in rhythm", reading: "You have a living system. The opportunity is to automate and scale without losing the rhythm.", recommendation: "The mêtis platform to remove manual work; a Fractional Strategist if you are growing very fast." },
  55: { name: "Aligned with effort", reading: "Things are measured, but with a lot of manual work and no clear consequences. The strategy depends on people, not on a system.", recommendation: "The mêtis platform plus 90-day Growth Sprints to install the management rhythm." },
  30: { name: "Under construction", reading: "There are objectives and some KPIs, but no cascade, no data owners and no rhythm. Each area measures on its own.", recommendation: "An Alignment Assessment plus Strategic Architecture to design the complete cascade." },
  0: { name: "Disconnected", reading: "The strategy lives in leadership’s heads. Operations run on their own and performance is judged by perception.", recommendation: "An Alignment Assessment plus Strategic Architecture." },
};

export const GAP_ADVICE_EN: Record<number, [string, string]> = {
  1: ["Define a big goal: ambitious and measurable over 5–10 years, and share it with every manager.", "Break it down into 3 to 5 lines of action specific to your business (what you absolutely must master to get there); for each one define its KPIs and 1 or 2 projects, each with a single owner."],
  2: ["Give every manager a short scorecard (5–8 items) with weights that add up to 100%.", "Set three target tiers (minimum, target, outstanding) before the period starts."],
  3: ["Create a single KPI catalog with formula, unit and direction; don’t allow parallel definitions.", "Name one data owner per KPI and scope; everyone else links to it and never re-enters it."],
  4: ["Install a 45-minute weekly session and a monthly one after the close, with a fixed agenda.", "End every session with commitments that have an owner and a date, and review them when the next one opens."],
  5: ["Tie performance evaluation to the weighted achievement of the approved scorecard.", "Connect variable pay to that same figure, so compensation is finally linked to the strategy."],
};

/** Etiquetas visibles; el valor guardado sigue siendo el de SIZES. */
export const SIZES_EN: Record<string, string> = { "15-60": "15–60", "61-300": "61–300", "301-1500": "301–1,500", "1500+": "1,500+" };

export const INDUSTRIES_EN: Record<string, string> = {
  Manufactura: "Manufacturing",
  "Distribución y logística": "Distribution and logistics",
  Retail: "Retail",
  "Servicios profesionales": "Professional services",
  "Salud privada": "Private healthcare",
  Construcción: "Construction",
  Agroindustria: "Agribusiness",
  Tecnología: "Technology",
  Otra: "Other",
};
