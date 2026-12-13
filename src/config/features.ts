export type Feature = { title: string; status: string; summary: string; planned: string[] };

export const features = {
  card: { title: "Card", status: "Coming soon", summary: "Drop App does not issue a payment card. This stays off until a real card provider is integrated.",
    planned: ["Application status", "Card transaction history", "Spending overview and notifications"] },
  earn: { title: "Earn", status: "No provider yet", summary: "No DeFi protocol is integrated, so there are no vaults, positions or yields to show.",
    planned: ["Vaults from a verified Sui protocol, with risk disclosures", "Timestamped APY from the protocol itself", "Deposit and withdrawal history"] },
} satisfies Record<string, Feature>;
