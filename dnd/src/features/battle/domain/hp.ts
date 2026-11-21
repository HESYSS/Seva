export function rollHp(input: string, random: () => number = Math.random): number {
  const text = input.trim().toLowerCase().replace(/к/g, "d").replace(/\s+/g, "");
  if (/^\d+$/.test(text)) return Number(text);
  const match = /^(\d+)d(\d+)([+-]\d+)?$/.exec(text);
  if (!match) throw new Error("Неверный формат HP");
  const count = Number(match[1]), sides = Number(match[2]), modifier = Number(match[3] ?? 0);
  if (count < 1 || count > 100 || sides < 1 || sides > 1000) throw new Error("HP вне диапазона");
  let total = modifier;
  for (let i = 0; i < count; i++) total += Math.floor(random() * sides) + 1;
  return Math.max(0, total);
}
export function applyDamage(hp: number, amount: number): number {
  if (!Number.isInteger(amount) || amount < 0) throw new Error("Неверный урон");
  return Math.max(0, hp - amount);
}
export function applyHealing(hp: number, maxHp: number, amount: number): number {
  if (!Number.isInteger(amount) || amount < 0) throw new Error("Неверное лечение");
  return Math.min(maxHp, hp + amount);
}
