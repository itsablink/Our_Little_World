// Utilities for parsing years from Drive folder names and normalizing Drive URLs.

export function extractYearFromName(folderName) {
  if (!folderName) return null;
  const match = String(folderName).match(/\(((?:19|20)\d{2})\)/);
  return match ? Number(match[1]) : null;
}

export function formatFolderNameWithYear(name, year) {
  const trimmed = String(name || "").trim();
  if (!year) return trimmed;
  const suffix = `(${year})`;
  if (trimmed.endsWith(suffix)) return trimmed;
  return `${trimmed} ${suffix}`;
}

export function extractDriveId(url) {
  if (!url) return null;
  const str = String(url).trim();
  const folderMatch = str.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) return folderMatch[1];
  const fileMatch = str.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) return fileMatch[1];
  const idParamMatch = str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch) return idParamMatch[1];
  return null;
}

export function toDriveDirectImageUrl(url) {
  if (!url) return "";
  const str = String(url).trim();
  if (str.startsWith("https://lh3.googleusercontent.com/")) return str;
  const fileMatch = str.match(/\/d\/([^/?]+)/);
  if (fileMatch && fileMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${fileMatch[1]}`;
  }
  const idParamMatch = str.match(/[?&]id=([^&]+)/);
  if (idParamMatch && idParamMatch[1] && str.includes("drive.google.com")) {
    return `https://lh3.googleusercontent.com/d/${idParamMatch[1]}`;
  }
  return str;
}
