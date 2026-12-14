// Shared by the login buttons and the lazily loaded social wallet.
export const SOCIAL_WALLET_NAME = "Google, email or X";
export const SOCIAL_METHODS = [
  { id: "google", label: "Continue with Google" },
  { id: "email", label: "Continue with Email" },
  { id: "twitter", label: "Continue with X (Twitter)" },
] as const;

export type SocialMethod = (typeof SOCIAL_METHODS)[number]["id"];

let chosen: SocialMethod | null = null;
export const chooseSocialMethod = (method: SocialMethod) => { chosen = method; };
export const chosenSocialMethods = (): SocialMethod[] => (chosen ? [chosen] : SOCIAL_METHODS.map((m) => m.id));
