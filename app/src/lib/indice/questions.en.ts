/**
 * mêtis Alignment Index in English. Same questions, dimensions and levels as questions.ts
 * (scoring is always calculated with questions.ts; this file holds text only).
 * Terminology follows docs/align/METIS_ALIGN_TERMINOLOGY.md.
 */
import type { Dimension, Question, Level } from "./questions";

export const DIMENSIONS_EN: Record<number, Pick<Dimension, "name" | "short" | "question">> = {
  1: { name: "Strategic clarity", short: "Clarity", question: "Does everyone understand where the organization is headed?" },
  2: { name: "Strategy cascading and accountability", short: "Cascading", question: "Does every person know what they drive and how it is measured?" },
  3: { name: "Single source of truth", short: "Data", question: "Is the same KPI reported the same way across the organization?" },
  4: { name: "Management cadence", short: "Cadence", question: "Do your meetings drive decisions or simply debate the numbers?" },
  5: { name: "Performance and accountability", short: "Accountability", question: "Is incentive compensation tied to the strategy?" },
};

export const QUESTIONS_EN: Record<number, Pick<Question, "text" | "options">> = {
  1: { text: "Does the organization have a long-term strategic ambition (an ambitious 5–10 year goal) that is written down, measurable, and time-bound?", options: ["It doesn’t exist", "There is a general vision, but no metrics", "There is a goal, but only leadership knows it", "There is a measurable goal shared with managers", "The entire organization knows it and can state it"] },
  2: { text: "Is that ambition broken down into 3 to 5 business-specific strategic priorities, each with its own KPIs and projects?", options: ["No", "Informally", "They exist in an annual presentation", "They exist, and each department knows which one it owns", "Each department has its priorities, with an owner and regular reviews"] },
  3: { text: "When a strategic priority changes, do you know which KPIs, projects, and people are affected?", options: ["No", "We find out by asking around", "We work it out manually", "There is a partial map", "There is a connected, up-to-date map"] },
  4: { text: "Does annual planning connect budget, targets, and projects in a single process?", options: ["Each is handled separately", "A budget without operating targets", "Targets without a linked budget", "Connected, but with manual effort", "A single, integrated process"] },
  5: { text: "Does every manager and key team member have a defined set of KPIs and projects they are accountable for?", options: ["No", "Only executive leadership", "Only managers", "Managers and middle management", "Every person responsible for a result"] },
  6: { text: "Do KPIs have tiered targets (threshold, target, stretch) set before the period begins?", options: ["There are no targets", "A single target, set late", "A single target, set on time", "Tiered targets for some KPIs", "Three tiers for every KPI"] },
  7: { text: "Is the scope of each KPI defined (national, regional, plant, business unit), along with who owns each scope?", options: ["No", "Implicitly", "Documented in some cases", "Documented in most cases", "Each scope has its own owner and target"] },
  8: { text: "Do each person’s KPIs carry an agreed weighting approved by their line manager?", options: ["No", "Informally", "Yes, but it isn’t reviewed", "Yes, approved annually", "Yes, approved and adjustable each period"] },
  9: { text: "Does each KPI have a single definition (formula, unit, data source) used across the entire organization?", options: ["No", "Each department defines its own", "There is an incomplete glossary", "A formal catalog covers most KPIs", "A single, mandatory KPI catalog"] },
  10: { text: "Is each KPI entered only once, or re-entered by every department that uses it?", options: ["Every department enters it", "It is copied between departments", "There is one source, but it is re-entered", "Entered once and distributed manually", "Entered once and updated automatically everywhere"] },
  11: { text: "Is there a clear owner responsible for entering each KPI, and is the reporting deadline consistently met?", options: ["No", "Informal owner, late reporting", "Clear owner, inconsistent reporting", "On-time reporting for most KPIs", "On-time reporting, actively monitored"] },
  12: { text: "Are results consolidated without manually building spreadsheets or presentations every month?", options: ["Entirely manual", "Mostly manual", "Half manual, half automated", "Mostly automated", "Fully automated consolidation"] },
  13: { text: "Do you hold weekly and monthly performance reviews with a fixed agenda and consistent attendance?", options: ["No", "Occasionally", "Monthly, but irregular", "Monthly and consistent", "Weekly and monthly, consistently"] },
  14: { text: "Do teams come to reviews with the data already in hand, or is the meeting spent compiling and debating the numbers?", options: ["The numbers are compiled during the meeting", "The numbers are debated", "Part debate, part decisions", "Decisions based on validated data", "Pre-reads in advance and a decision-focused meeting"] },
  15: { text: "Does every review end with action items that have an owner and a due date, followed up at the next meeting?", options: ["No", "They are recorded, then forgotten", "They are recorded and sometimes followed up", "They are always followed up", "They are followed up and escalated if missed twice"] },
  16: { text: "Do decisions made at the management level flow up to executive leadership through connected reviews?", options: ["No", "Informally", "By email", "At the next level’s review", "Through a formal, documented process"] },
  17: { text: "Is individual performance evaluated based on the achievement of agreed targets?", options: ["Based on perception", "Mostly perception", "A mix of both", "Mostly target achievement", "Weighted achievement of approved targets"] },
  18: { text: "Is the bonus or incentive compensation calculated from weighted scorecard results?", options: ["There is no incentive compensation", "Discretionary incentive compensation", "Incentive compensation with unclear criteria", "Tied to departmental targets", "Tied to the individual scorecard"] },
  19: { text: "Can team members see how they are tracking against their targets at any time?", options: ["No", "At year-end", "Quarterly", "Monthly", "In real time"] },
  20: { text: "Is there visible recognition for people who reach stretch targets or deliver on their commitments?", options: ["No", "Informally", "Occasionally", "Regularly", "Systematically"] },
  21: { text: "Does every manager hold regular 1:1 conversations with each team member to review progress, obstacles, and development?", options: ["No", "Only when something goes wrong", "Some managers, irregularly", "Most managers, on a fixed schedule", "Every manager, on a fixed schedule with written agreements"] },
};

export const LEVELS_EN: Record<number, Pick<Level, "name" | "reading" | "recommendation" | "phase">> = {
  75: { name: "Aligned and in rhythm", reading: "You have a living management system. The opportunity now is to automate and scale without losing momentum.", recommendation: "The mêtis platform to eliminate manual work, and a fractional strategy advisor if you are growing rapidly.", phase: "Evolve" },
  55: { name: "Aligned, but effort-intensive", reading: "Performance is measured, but it takes significant manual work and consequences are unclear. Execution depends on individuals rather than on a system.", recommendation: "The mêtis platform combined with 90-day Growth Sprints to establish a consistent management cadence.", phase: "Align + Execute" },
  30: { name: "Building the foundation", reading: "There are objectives and some KPIs, but no strategy cascading, no data ownership, and no management cadence. Each department measures performance on its own.", recommendation: "A mêtis Alignment Assessment and Strategic Architecture to design a complete strategy cascade.", phase: "Discover + Design" },
  0: { name: "Disconnected", reading: "The strategy lives in leadership’s heads. Operations run on their own, and performance is assessed by perception rather than data.", recommendation: "A mêtis Alignment Assessment and Strategic Architecture.", phase: "Discover + Design" },
};

export const GAP_ADVICE_EN: Record<number, [string, string]> = {
  1: ["Define a strategic ambition: an ambitious, measurable 5–10 year goal, and share it with every manager.", "Break it down into 3 to 5 strategic priorities specific to your business (the capabilities you must master to get there). For each one, define its KPIs and one or two projects, each with a single owner."],
  2: ["Give every manager a focused scorecard (5–8 items) with weightings that add up to 100%.", "Set three target tiers (threshold, target, and stretch) before the period begins."],
  3: ["Create a single KPI catalog with formula, unit, and direction, and do not allow parallel definitions.", "Assign one data owner per KPI and scope. Everyone else links to that source and never re-enters the data."],
  4: ["Establish a 45-minute weekly progress review and a monthly performance review, each with a fixed agenda.", "End every review with action items that have an owner and a due date, and follow up on them at the start of the next one."],
  5: ["Base performance evaluations on weighted achievement of the approved scorecard.", "Link incentive compensation to that same result, so compensation is finally tied to the strategy."],
};

/** Visible labels; the stored value is still the one in SIZES. */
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
