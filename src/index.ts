#!/usr/bin/env node

/**
 * @fileoverview create-donotdev — One command to scaffold a DoNotDev project
 * @description Installs CLI globally (npm -g), scaffolds project, installs deps, prints next steps.
 * On permission failure, exits with platform-specific fix instructions + `dndev init` command.
 *
 * Usage: bunx create-donotdev [project-name]
 *        npx create-donotdev [project-name]
 *
 * @version 0.1.0
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 * @reminder Run `dn bundle --package create-donotdev` before publishing to keep dist/ in sync.
 */

import { execSync } from 'node:child_process';
import { join } from 'node:path';

import * as clack from '@clack/prompts';

/** Letters, numbers, dashes, underscores: no path, no shell character. */
const PROJECT_NAME_REGEX = /^[a-zA-Z0-9_-]+$/;
const PROJECT_NAME_RULE = 'Use only letters, numbers, dashes, underscores';

/** npm's output of a failed command (`execSync` with piped output). */
function commandOutput(error: unknown): string {
  return error instanceof Error && 'stderr' in error
    ? String(error.stderr).trim()
    : String(error);
}

/** How to install the CLI by hand when npm may not write its global folder. */
function permissionHelp(name: string): string {
  if (process.platform === 'win32') {
    return (
      'Permission issue. Run this terminal as Administrator and try again.\n\n' +
      'Or install manually:\n' +
      '  npm i -g @donotdev/cli@latest\n' +
      `  dndev init ${name}`
    );
  }
  const shell = process.env.SHELL?.includes('zsh') ? 'zshrc' : 'bashrc';
  return (
    'Permission issue. Pick one:\n\n' +
    '  Option A — quick:\n' +
    '    sudo npm i -g @donotdev/cli@latest\n' +
    `    dndev init ${name}\n\n` +
    '  Option B — fix once, no sudo ever again:\n' +
    '    mkdir -p ~/.npm-global\n' +
    '    npm config set prefix ~/.npm-global\n' +
    `    echo 'export PATH="$HOME/.npm-global/bin:$PATH"' >> ~/.${shell}\n` +
    `    source ~/.${shell}\n` +
    '    npm i -g @donotdev/cli@latest\n' +
    `    dndev init ${name}`
  );
}

/** The project name: the command's argument, else asked. */
async function readProjectName(): Promise<string> {
  const argument = process.argv[2];
  if (argument) {
    if (PROJECT_NAME_REGEX.test(argument)) return argument;
    clack.log.error(
      `Invalid project name "${argument}". ${PROJECT_NAME_RULE}.`
    );
    process.exit(1);
  }

  const answer = await clack.text({
    message: 'Project name?',
    placeholder: 'my-app',
    validate: (value) => {
      const name = value?.trim();
      if (!name) return 'Project name is required';
      return PROJECT_NAME_REGEX.test(name) ? undefined : PROJECT_NAME_RULE;
    },
  });
  if (clack.isCancel(answer)) {
    clack.outro('Cancelled.');
    process.exit(0);
  }
  return answer.trim();
}

clack.intro('DoNotDev — Create a new project');

const projectName = await readProjectName();

const installSpinner = clack.spinner();
installSpinner.start('Installing @donotdev/cli globally...');

try {
  execSync('npm i -g @donotdev/cli@latest', { stdio: 'pipe' });
  installSpinner.stop('CLI installed globally (dndev)');
} catch (error) {
  installSpinner.stop('Global install failed');
  const output = commandOutput(error);
  clack.log.error(
    /\b(EACCES|EPERM)\b/.test(output)
      ? permissionHelp(projectName)
      : `npm could not install @donotdev/cli:\n\n${output}\n\nFix it, then run this command again.`
  );
  process.exit(1);
}

clack.log.info(`Scaffolding "${projectName}"...`);

try {
  execSync(`dndev init ${projectName}`, { stdio: 'inherit' });
} catch {
  clack.log.error('Scaffolding failed. Check the output above.');
  process.exit(1);
}

const projectDir = join(process.cwd(), projectName);
clack.log.step('Installing dependencies...');

try {
  execSync('bun install', { stdio: 'inherit', cwd: projectDir });
  clack.log.success('Dependencies installed');
} catch {
  clack.log.warn(
    `Dependencies failed to install. Run manually:\n  cd ${projectName} && bun install`
  );
}

clack.note(
  `cd ${projectName}\n` +
    `Open your IDE and tell your AI agent:\n\n` +
    `  "Read AGENTS.md and build my app"\n\n` +
    `Cursor: enable MCP in Settings > Tools & MCP > toggle "donotdev" ON\n` +
    `Claude Code / Windsurf: MCP auto-connects\n\n` +
    `Dev server: dndev dev`,
  'Next Steps'
);

clack.outro('Happy building!');
