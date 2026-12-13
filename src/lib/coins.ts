import { normalizeStructTag } from "@mysten/sui/utils";

const SUI = normalizeStructTag("0x2::sui::SUI");

/** Only the framework coin is SUI. Any package can declare its own `sui::SUI` or reuse the symbol. */
export const isNativeSui = (coinType: string) => normalizeStructTag(coinType) === SUI;

/** Non-native coins always show their package, so a copied symbol cannot pass as the real one. */
export function coinLabel(coinType: string, symbol: string): string {
  if (isNativeSui(coinType)) return "SUI";
  const pkg = normalizeStructTag(coinType).split("::")[0];
  return `${symbol.slice(0, 12)} (${pkg.slice(0, 6)}…${pkg.slice(-4)})`;
}
