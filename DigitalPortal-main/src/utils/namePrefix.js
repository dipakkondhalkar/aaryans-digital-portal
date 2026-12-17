export const NAME_PREFIXES = ["Mr.", "Mrs.", "Ms.", "Dr.", "Prof."];

export function formatFullNameWithPrefix(prefix, rawName) {
  const cleanName = String(rawName || "").trim();
  const cleanPrefix = String(prefix || "").trim();
  if (!cleanName) return "";
  if (!cleanPrefix) return cleanName;

  // Avoid doubling the prefix if the user typed e.g. "Dr. Sharma" while "Dr." is selected
  const escaped = cleanPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const startsWithPrefix = new RegExp(`^${escaped}\\s+`, "i").test(cleanName);
  return startsWithPrefix ? cleanName : `${cleanPrefix} ${cleanName}`;
}
