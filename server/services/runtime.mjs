// Demo mode: demo accounts, one-click social login and demo payments are only available when explicitly enabled
// (FITMATE_DEMO_MODE=1) or when running outside production/Vercel (local development & tests).
const isProductionRuntime = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
export const DEMO_MODE = process.env.FITMATE_DEMO_MODE === '1' ||
  (process.env.FITMATE_DEMO_MODE !== '0' && !isProductionRuntime);
