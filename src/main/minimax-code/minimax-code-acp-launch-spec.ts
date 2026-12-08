import { join } from 'node:path'
import type { AcpLaunchSpec } from '../acp/launch/acp-launch-contract'
import { directoryAccountBinding } from '../acp/launch/acp-account-binding'
import { deliverAppendSystemPromptFileInstructions } from '../acp/launch/acp-instructions'
import { resumeInvocationFromOptions } from '../native-chat/conversation-adoption/structured-agent-cli-conversations'
import { agentSessionSetupFor } from '../../shared/agent-session/lifecycle/launch/agent-session-setup-commands'

function defaultMiniMaxHome(home: string, env: NodeJS.ProcessEnv): string {
  const legacyOverride = env.MAVIS_DATA_DIR?.trim()
  if (legacyOverride) {
    return legacyOverride
  }
  const profile = env.MINIMAX_PROFILE
  if (!profile || profile === 'default') {
    return join(home, '.minimax')
  }
  if (
    !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(profile) ||
    profile.includes('..') ||
    profile.endsWith('.') ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(profile)
  ) {
    throw new Error('Invalid MiniMax Code profile name in MINIMAX_PROFILE')
  }
  return join(home, `.minimax-${profile}`)
}

export const MINIMAX_CODE_LAUNCH_SPEC: AcpLaunchSpec = {
  agent: 'minimax-code',
  command: 'mcode',
  args: () => ['acp'],
  // Terminal arguments such as --model and --session do not apply to the ACP server.
  userLaunchArgs: () => [],
  env: {},
  dialect: {
    permissionConfig: { category: '_permission', defaultId: 'permissionMode' },
    probesModelEfforts: true
  },
  loginCommand: agentSessionSetupFor('minimax-code')?.loginCommand ?? [],
  account: directoryAccountBinding('MINIMAX_DATA_DIR', defaultMiniMaxHome),
  installDirectories: ({ env, homePath }) => {
    const root = env.MCODE_INSTALL_DIR?.trim() || join(homePath, '.minimax-code')
    return [process.platform === 'win32' ? root : join(root, 'bin')]
  },
  // This release adds the ACP session model catalog and process-scoped permissions.
  minimumVersions: ['0.8.5'],
  permissionModeConfig: {
    values: { ask: 'default', auto: 'auto', 'full-access': 'bypassPermissions' },
    reopenReportsEnforcedMode: true
  },
  modelDiscovery: {
    kind: 'session',
    reservesUntilPrompt: true,
    inPrivateFolder: true,
    listsOnDemand: true,
    listingNamesConfiguredModel: true
  },
  modelConfigFiles: ({ env, homePath }) => [
    join(env.MINIMAX_DATA_DIR || defaultMiniMaxHome(homePath, env), 'config.yaml')
  ],
  instructions: deliverAppendSystemPromptFileInstructions,
  resumePreference: 'resume',
  transcriptImport: null,
  sessionHistory: {
    rowAgents: [],
    resumeAgents: ['minimax-code'],
    rowSessionId: (link) => link.handle.nativeId,
    parseResumeArgs: (args) =>
      resumeInvocationFromOptions(args, {
        targetless: ['-c', '--continue'],
        markers: ['--session']
      })
  }
}
