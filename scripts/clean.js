// @ts-check
/** Empty _site before a full build, so pages that moved or were removed do not linger. */
import { rmSync } from 'node:fs';

rmSync('_site', { recursive: true, force: true });
