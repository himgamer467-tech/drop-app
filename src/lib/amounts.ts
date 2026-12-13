/** Converts a typed decimal such as "1.5" to base units without floating point. */
export function parseAmount(input: string, decimals: number): bigint | null {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(input.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const fraction = match[2] ?? "";
  if (fraction.length > decimals) return null;
  return BigInt((match[1] || "0") + fraction.padEnd(decimals, "0"));
}

export function formatAmount(value: bigint | string, decimals: number): string {
  let v = BigInt(value);
  const sign = v < 0n ? "-" : "";
  if (v < 0n) v = -v;
  const s = v.toString().padStart(decimals + 1, "0");
  const fraction = s.slice(s.length - decimals).replace(/0+$/, "");
  return sign + s.slice(0, s.length - decimals || undefined) + (decimals && fraction ? `.${fraction}` : "");
}
