#!/usr/bin/env node
import './env.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const suiteRoot = path.resolve(__dirname, '..', '..');

export function loadConfig() {
  const base = JSON.parse(fs.readFileSync(path.join(suiteRoot, 'pipeline.config.json'), 'utf8'));
  const localPath = path.join(suiteRoot, 'workspace.local.json');
  const local = fs.existsSync(localPath) ? JSON.parse(fs.readFileSync(localPath, 'utf8')) : {};

  const workspaceRoot = local.workspaceRoot
    ? path.resolve(suiteRoot, local.workspaceRoot)
    : path.resolve(suiteRoot, '..');

  const workspacePaths = {
    ...base.defaultWorkspacePaths,
    ...(local.workspacePaths || {}),
  };

  return {
    ...base,
    suiteRoot,
    workspaceRoot,
    workspacePaths,
    platforms: local.platforms || [],
  };
}
