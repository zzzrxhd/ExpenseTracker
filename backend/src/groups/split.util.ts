export function splitEqually(total: number, userIds: number[]) {
  const base = Math.floor(total / userIds.length);
  let remainder = total - base * userIds.length;
  return userIds.map((userId) => ({
    userId,
    amount: base + (remainder-- > 0 ? 1 : 0),
  }));
}