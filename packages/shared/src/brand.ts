import brandJson from './brand.json';

/** The app's identity. Change it with `pnpm rebrand <slug> "<Name>"`, not by hand. */
export const brand = {
  ...brandJson,
  sessionCookie: `${brandJson.slug}_session`,
  /** Address on the app's demo domain, used for seeded accounts. */
  demoEmail: (local: string) => `${local}@${brandJson.slug}.dev`,
} as const;
