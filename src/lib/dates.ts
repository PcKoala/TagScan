/** Groups items into Today / Yesterday / This week / Earlier, newest first, empty groups dropped. */
export function groupByRecency<T>(items: T[], getDate: (item: T) => string, now: Date = new Date()) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const DAY = 86_400_000;
  const groups: { title: string; items: T[] }[] = [
    { title: 'Today', items: [] },
    { title: 'Yesterday', items: [] },
    { title: 'This week', items: [] },
    { title: 'Earlier', items: [] },
  ];
  for (const item of items) {
    const t = Date.parse(getDate(item));
    const idx = t >= startOfToday ? 0 : t >= startOfToday - DAY ? 1 : t >= startOfToday - 6 * DAY ? 2 : 3;
    groups[idx].items.push(item);
  }
  return groups.filter((g) => g.items.length > 0);
}
