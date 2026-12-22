import type { DesignContextPack } from '@/design-context';

/** Renders a compiled design context pack as compact Markdown for agent context. */
export function formatDesignContext(pack: DesignContextPack): string {
  const lines = [
    `# Design context · task=${pack.task} · platform=${pack.platform}${pack.surface ? ` · surface=${pack.surface}` : ''}`,
  ];
  if (pack.genome) {
    lines.push('', '## Product genome', pack.genome.visualThesis);
    for (const moment of pack.genome.signatureMoments) {
      lines.push(`- Signature: ${moment}`);
    }
    for (const idiom of pack.genome.platformIdioms) {
      lines.push(`- ${idiom}`);
    }
  }
  if (pack.archetype) {
    lines.push(
      '',
      `## Archetype · \`${pack.archetype.id}\` (chrome budget: ${pack.archetype.chromeBudget})`,
      `- Leads: ${pack.archetype.whatLeads}`,
      `- Direct manipulation: ${pack.archetype.directManipulation}`,
      `- Delete: ${pack.archetype.deleteChrome}`,
      `- Return: ${pack.archetype.returnContinuity}`,
    );
  }
  if (pack.presentations.length > 0) {
    lines.push('', '## Domain presentations');
    for (const item of pack.presentations) {
      lines.push(
        `- ${item.record} (\`${item.file}\`): archetype=\`${item.archetype}\`, lead=[${item.lead.join(', ')}], delete=[${item.chromeDeleted.join(', ')}]${item.specimen ? `, specimen=\`${item.specimen}\`` : ''}`,
      );
    }
  }
  if (pack.taste.length > 0) {
    lines.push('', `## Taste ledger (${pack.taste.length} active)`);
    for (const entry of pack.taste) {
      lines.push(`- ${entry.id} ${entry.title}: ${entry.principle}`);
    }
  }
  if (pack.specimens.length > 0) {
    lines.push('', `## Feel specimens (${pack.specimens.length})`);
    for (const specimen of pack.specimens) {
      lines.push(
        `- \`${specimen.id}\`: spring=\`${specimen.spring}\`${specimen.returnSpring ? `, return=\`${specimen.returnSpring}\`` : ''}, haptics=[${specimen.haptics.join(', ')}], interruptible=${specimen.interruptible}`,
      );
    }
  }
  if (pack.invariants.length > 0) {
    lines.push('', '## Hard invariants', ...pack.invariants.map((item) => `- ${item}`));
  }
  lines.push('', '## Checklist', ...pack.checklist.map((item) => `- ${item}`));
  if (pack.gaps.length > 0) {
    lines.push('', '## Gaps', ...pack.gaps.map((gap) => `- ${gap}`));
  }
  return lines.join('\n');
}
