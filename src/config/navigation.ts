import { Bot, CreditCard, Gamepad2, Gem, House, LayoutGrid, Repeat, Sprout, Target, UserRound, Wallet } from "lucide-react";

export const primaryNav = [
  { href: "/", label: "Home", icon: House },
  { href: "/card", label: "Card", icon: CreditCard },
  { href: "/swap", label: "Swap", icon: Repeat },
  { href: "/earn", label: "Earn", icon: Sprout },
  { href: "/mini-apps", label: "Mini Apps", icon: LayoutGrid },
] as const;

export const secondaryNav = [
  { href: "/wallet", label: "Wallet", icon: Wallet },
  { href: "/games", label: "Games", icon: Gamepad2 },
  { href: "/missions", label: "Missions", icon: Target },
  { href: "/ai", label: "AI", icon: Bot },
  { href: "/nfts", label: "NFTs", icon: Gem },
  { href: "/profile", label: "Profile", icon: UserRound },
] as const;
