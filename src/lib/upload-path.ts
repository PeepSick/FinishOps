/**
 * Browser folder upload (webkitdirectory) sends each file as
 * "<selected-folder>/<inner-path>". Since the top folder name is already used
 * as the workspace directory (base), this prefix is dropped from the path so
 * files are not nested under base/<top>/....
 *
 * The rule applies only for a safe top name and an exact match; the actual
 * security check is done by the caller (`safeUploadDestination`).
 */
export function stripUploadTopFolder(rel: string, top: string | null): string {
  if (!top) return rel;
  const slash = rel.search(/[\\/]/);
  if (slash <= 0) return rel;
  const first = rel.slice(0, slash);
  // Windows paths may be case-insensitive; comparison is platform-specific
  // so the same folder is not accidentally nested.
  const same =
    process.platform === "win32"
      ? first.toLowerCase() === top.toLowerCase()
      : first === top;
  if (!same) return rel;
  return rel.slice(slash + 1);
}
