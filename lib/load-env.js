// @ts-check
/** Loads .env (if present) into process.env. Values already set in the environment win. */
import { existsSync } from 'node:fs';
import path from 'node:path';

const file = path.resolve(import.meta.dirname, '..', '.env');
if (existsSync(file) && process.env.NO_DOTENV !== 'true') process.loadEnvFile(file);
