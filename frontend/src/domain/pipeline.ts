export type Deal = {
  id: string;
  name: string;
  organization_id: string | null;
  main_contact_id: string;
  stage: string;
  position: number;
  value_cents: number;
  probability: number;
  expected_close_date: string;
  actual_close_date: string | null;
};
export type Column = {
  stage: string;
  deals: Deal[];
  value_cents: number;
  expected_cents: number;
};
export type Board = {
  columns: Column[];
  open_value_cents: number;
  open_expected_cents: number;
};
const probability: Record<string, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
};
const closed = (stage: string) => stage === "Won" || stage === "Lost";
export const weightedCents = (value: number, percent: number) =>
  Math.floor((value * percent + 50) / 100);
export function previewMove(
  board: Board,
  id: string,
  stage: string,
  before: string | null,
  today: string,
): Board {
  const next = structuredClone(board);
  const source = next.columns.find((column) =>
    column.deals.some((deal) => deal.id === id),
  );
  const target = next.columns.find((column) => column.stage === stage);
  if (!source || !target || id === before) throw new Error("Invalid move");
  const deal = source.deals.find((item) => item.id === id)!;
  source.deals = source.deals.filter((item) => item.id !== id);
  const index =
    before === null
      ? target.deals.length
      : target.deals.findIndex((item) => item.id === before);
  if (index < 0) throw new Error("Invalid move target");
  if (source.stage !== stage) {
    deal.probability = probability[stage];
    deal.actual_close_date = !closed(stage)
      ? null
      : closed(source.stage)
        ? deal.actual_close_date
        : today;
    deal.stage = stage;
  }
  target.deals.splice(index, 0, deal);
  for (const column of next.columns) {
    column.deals.forEach((card, position) => {
      card.position = position;
    });
    column.value_cents = column.deals.reduce(
      (sum, card) => sum + card.value_cents,
      0,
    );
    column.expected_cents = column.deals.reduce(
      (sum, card) => sum + weightedCents(card.value_cents, card.probability),
      0,
    );
  }
  next.open_value_cents = next.columns
    .filter((column) => !closed(column.stage))
    .reduce((sum, column) => sum + column.value_cents, 0);
  next.open_expected_cents = next.columns
    .filter((column) => !closed(column.stage))
    .reduce((sum, column) => sum + column.expected_cents, 0);
  return next;
}
