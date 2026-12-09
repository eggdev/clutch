import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockTwoFactorSetupMeta = {
  component: 'BlockTwoFactorSetup',
  whenNotToUse: [],
  aliases: ['2FA setup', 'authenticator setup', 'MFA enrolment', 'backup codes'],
  example:
    "BlockTwoFactorSetup(h, { key: 'two-factor-setup', secret: model.secret, qr: model.qr, backupCodes: model.backupCodes, codesHeading: 'Fernhill backup codes', codesFileName: 'fernhill-backup-codes.txt', codeStatus: model.codeStatus, codeError: model.codeError, enabled: model.enabled, verifyPending: model.verifying, enablePending: model.enabling, onVerify: (code) => Message.Verify({ code }), onCodeChange: (code) => Message.CodeChange({ code }), onEnable: () => Message.Enable() })",
} satisfies ComponentMeta;
