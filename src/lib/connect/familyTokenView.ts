// #361 step 24 (mock-up screen 7): what the Family tab says about a token balance. Client-safe, pure.
// "≈ N min" per kind of call = the older rupee balance (used first) + the tokens, each at its own rate.
export type FamilyMode = "chat" | "audio" | "video";

export function familyApproxMinutes(a: { tokens: number; ratePerMin: number; balancePaise: number; pricePaisePerMin: number }): number {
  const fromRupees = a.pricePaisePerMin > 0 ? Math.floor(Math.max(0, a.balancePaise) / a.pricePaisePerMin) : 0;
  const fromTokens = a.ratePerMin > 0 ? Math.floor(Math.max(0, a.tokens) / a.ratePerMin) : 0;
  return fromRupees + fromTokens;
}

export function familyBalanceLine(tokens: number, balancePaise: number): string {
  const older = balancePaise > 0 ? ` (+ ₹${(balancePaise / 100).toFixed(2).replace(/\.00$/, "")} older balance, used first)` : "";
  return `Family balance: ${tokens.toLocaleString("en-IN")} tokens${older}`;
}
