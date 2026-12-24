export const TYPES = ['apartment','villa','townhouse','penthouse','land','office','retail','warehouse'] as const;
export const TENURES = ['foreign_freehold','usufruct','uae_gcc','confirm'] as const;
export type Params = Record<string, string | undefined>;
