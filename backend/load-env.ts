/**
 * Loads `.env.local` (the same file the website and worker read) before any
 * module that reads the environment at import time. main.ts imports this FIRST,
 * so the variables are in place by the time `@/lib/env` is evaluated.
 */
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
