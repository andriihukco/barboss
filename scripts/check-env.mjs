// Runs on Railway before a new version goes live. A missing or dangerous setting stops the deploy and the old version keeps running.
import { existsSync } from 'node:fs';

const env = process.env, staging = env.RAILWAY_ENVIRONMENT_NAME === 'staging', bad = [];
const need = (name, why) => { if (!env[name]) bad.push(`${name} is missing: ${why}`); };

need('DATABASE_URL', 'player data has nowhere to live');
need('ADMIN_PASSWORD', 'nobody can open /admin');
if (staging) {
  if (!/^[^:]+:.+$/.test(env.STAGING_AUTH ?? '')) bad.push('STAGING_AUTH must be user:password');
  for (const name of ['APP_ENV', 'VITE_APP_ENV']) if (env[name] !== 'staging') bad.push(`${name} must be "staging"`);
} else {
  // Staging mode hands out free play money and debug tools.
  for (const name of ['APP_ENV', 'VITE_APP_ENV']) if (env[name] === 'staging') bad.push(`${name} must not be "staging" in production`);
}

// Models are not in the public repository, so a build straight from GitHub has nobody and nothing to show.
if (!existsSync('dist/models.pack')) bad.push('dist/models.pack is missing: deploy with scripts/deploy.sh from a computer that has it');

if (bad.length) { console.error(`Deploy stopped (${env.RAILWAY_ENVIRONMENT_NAME ?? 'no environment'}):\n- ${bad.join('\n- ')}`); process.exit(1); }
console.log('Environment variables are in order');
