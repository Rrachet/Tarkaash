import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  ...coreWebVitals,
  ...typescript,
  { ignores: [".next/**", ".netlify/**", "node_modules/**", "supabase/functions/**", "lib/types/database.ts", "next-env.d.ts"] },
];

export default config;
