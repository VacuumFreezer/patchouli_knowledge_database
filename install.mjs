#!/usr/bin/env node
import { main, reportFailure } from './scripts/sync-install.mjs';

main().catch(reportFailure);
