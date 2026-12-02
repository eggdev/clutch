/** A slug names one task checkout: lower case letters, digits and dashes. */
const slugPattern = /^[a-z0-9][a-z0-9-]*$/u;
const issuePattern = /^[A-Z][A-Z0-9]*-\d{3}[a-z]?$/u;

/** Throws unless `slug` can name a folder and a branch. */
export function checkSlug(slug: string | undefined): string {
  if (!slug || !slugPattern.test(slug)) {
    throw new Error(
      'Give a slug of lower case letters, digits and dashes, such as cart-total: clutch worktree new <slug>.',
    );
  }
  return slug;
}

/** The branch for a task: `<namespace>/<issue>-<slug>` with an issue, or `<namespace>/<slug>`. */
export function branchName(slug: string, issue?: string, namespace = 'clutch'): string {
  if (issue === undefined) {
    return `${namespace}/${slug}`;
  }
  if (!issuePattern.test(issue)) {
    throw new Error(`--issue takes an id such as CL-201, not ${issue}.`);
  }
  return `${namespace}/${issue.toLowerCase()}-${slug}`;
}

/** The issue that a branch name links to, such as CL-201 for `clutch/cl-201-worktree` or SHOP-201 for `shop/shop-201-cart`, or null. */
export function issueOf(branch: string | null): string | null {
  const match = branch
    ? /^[a-z0-9._-]+\/([a-z][a-z0-9]*)-(\d{3}[a-z]?)(?:-|$)/iu.exec(branch)
    : null;
  if (!match?.[1] || !match[2]) {
    return null;
  }
  return `${match[1].toUpperCase()}-${match[2].toLowerCase()}`;
}
