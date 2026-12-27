import { addDays, dayLabel, maxDate, shortLabel, startOfWeek, type ISODate } from './dates.ts';
import type { BoardConfig } from './boardConfig.ts';

export type RowKind = 'none' | 'now' | 'week' | 'later';

export type RowDef = {
  id: string;
  kind: RowKind;
  label: string;
  detail: string;
  /** Inclusive due-date range; open-ended when missing. */
  from?: ISODate;
  to?: ISODate;
  /** Due date a card gets when dropped into this row from another row; null removes it. */
  dropDate: ISODate | null;
};

/** Last day of Due now: today + n days, or the last day of the n-th week counting this one. */
export function dueNowEnd(config: BoardConfig, today: ISODate): ISODate {
  return config.dueNowUnit === 'weeks'
    ? addDays(startOfWeek(today, config.weekStart), config.dueNow * 7 - 1)
    : addDays(today, config.dueNow);
}

type DatedCard = { dueDate?: ISODate };

/** With empty weeks hidden, jump directly to weeks with cards, even across years. */
function weekStarts(config: BoardConfig, today: ISODate, firstDay: ISODate, cards?: readonly DatedCard[]): ISODate[] {
  const { weekStart, weekHorizon } = config;
  if (!weekHorizon) return [];
  const first = startOfWeek(firstDay, weekStart);
  if (!cards) return Array.from({ length: weekHorizon }, (_, i) => addDays(first, i * 7));

  const dates = new Set<ISODate>();
  for (const { dueDate } of cards) if (dueDate && dueDate >= firstDay) dates.add(dueDate);
  const weeks = new Set(Array.from(dates, (date) => startOfWeek(date, weekStart)));
  const starts = [...weeks].sort().slice(0, weekHorizon);
  // Keep the remaining days of this week without spending a populated week on an empty row.
  if (first === startOfWeek(today, weekStart) && !weeks.has(first)) starts.unshift(first);
  return starts;
}

/** Pass the cards after filtering to count populated weeks instead of consecutive weeks. */
export function computeRows(config: BoardConfig, today: ISODate, cards?: readonly DatedCard[]): RowDef[] {
  const nowEnd = dueNowEnd(config, today);
  const firstDay = addDays(nowEnd, 1);
  const rows: RowDef[] = [
    { id: 'none', kind: 'none', label: 'No due date', detail: '', dropDate: null },
    {
      id: 'now',
      kind: 'now',
      label: 'Due now',
      detail: nowEnd === today ? 'today' : `through ${dayLabel(nowEnd)}`,
      to: nowEnd,
      dropDate: nowEnd,
    },
  ];

  const label = (date: ISODate) => shortLabel(date, cards ? today : undefined);
  let laterFrom = firstDay;
  for (const start of weekStarts(config, today, firstDay, cards)) {
    const from = maxDate(start, firstDay);
    const to = addDays(start, 6);
    rows.push({
      id: `week-${start}`,
      kind: 'week',
      // A week cut down to its last day is named by that day, not as a range from it to itself.
      label: from === start ? `Week of ${label(start)}` : from === to ? dayLabel(from) : `${label(from)} – ${label(to)}`,
      detail: from === start ? '' : 'Partial week',
      from,
      to,
      dropDate: from,
    });
    laterFrom = addDays(to, 1);
  }

  rows.push({
    id: 'later',
    kind: 'later',
    label: 'Later',
    detail: `from ${label(laterFrom)}`,
    from: laterFrom,
    dropDate: laterFrom,
  });
  return rows;
}

/** A new task or a subtask can have a date in a week currently hidden between rows. */
export function rowForDue(rows: RowDef[], due: ISODate | undefined): RowDef | undefined {
  return due
    ? rows.find((r) => r.kind !== 'none' && (!r.from || due >= r.from) && (!r.to || due <= r.to))
    : rows.find((r) => r.kind === 'none');
}
