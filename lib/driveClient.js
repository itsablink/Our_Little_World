// Server-side Google Drive client using OAuth 2.0 (User Refresh Token).
// Never import this file in client components.
// Note: No delete operations are implemented by design (No Delete Policy).

import { google } from "googleapis";
import { Readable } from "stream";
import seedEvents from "../data/events.json";
import driveRoot from "../data/driveRoot.json";
import { extractDriveId } from "./yearParser.js";
import { listEvents } from "./db/eventService.js";

function getDriveConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN?.trim();
  const rootFolderId =
    process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim() || extractDriveId(driveRoot.photos) || extractDriveId(driveRoot.root);
  const lettersFolderId =
    process.env.GOOGLE_DRIVE_LETTERS_FOLDER_ID?.trim() || extractDriveId(driveRoot.letters);

  return { clientId, clientSecret, refreshToken, rootFolderId, lettersFolderId };
}

export function extractDriveErrorMessage(error) {
  const apiMsg =
    error?.response?.data?.error?.message ||
    error?.errors?.[0]?.message ||
    error?.message;
  return apiMsg || "Unknown Google Drive API error";
}

export function isDriveConfigured() {
  const { clientId, clientSecret, refreshToken } = getDriveConfig();
  return Boolean(clientId && clientSecret && refreshToken);
}

export function getOAuth2Client() {
  const { clientId, clientSecret, refreshToken } = getDriveConfig();
  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Google Drive OAuth 2.0 is not configured yet (missing GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, or GOOGLE_REFRESH_TOKEN)."
    );
  }
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

export function getDriveClient() {
  return google.drive({ version: "v3", auth: getOAuth2Client() });
}

export function getCategoryDriveFolderId(categoryId) {
  if (!categoryId) return null;
  const cat = seedEvents.find((c) => c.id === categoryId);
  if (cat && cat.driveUrl) {
    const id = extractDriveId(cat.driveUrl);
    if (id) return id;
  }
  return null;
}

export function getLettersFolderId() {
  return getDriveConfig().lettersFolderId;
}

export function getRootFolderId() {
  return getDriveConfig().rootFolderId;
}

/**
 * Validates that a target folderId belongs to our allowed Drive hierarchy
 * (root folder, letters folder, category folders, known DB event folders, or descendants of root/letters).
 */
export async function validateAllowedFolder(folderId) {
  if (!folderId) return false;
  const { rootFolderId, lettersFolderId } = getDriveConfig();
  const allowedSeeds = new Set([rootFolderId, lettersFolderId].filter(Boolean));

  for (const cat of seedEvents) {
    const cid = extractDriveId(cat.driveUrl);
    if (cid) allowedSeeds.add(cid);
  }

  if (allowedSeeds.has(folderId)) return true;

  try {
    const dbEvents = await listEvents();
    for (const ev of dbEvents) {
      if (ev.driveFolderId) allowedSeeds.add(ev.driveFolderId);
    }
    if (allowedSeeds.has(folderId)) return true;
  } catch {
    // Continue with Drive parent walk
  }

  if (!isDriveConfigured()) return false;

  const drive = getDriveClient();
  let currentId = folderId;
  for (let depth = 0; depth < 6; depth++) {
    try {
      const res = await drive.files.get({
        fileId: currentId,
        fields: "id, parents",
        supportsAllDrives: true
      });
      const parents = res.data.parents || [];
      if (parents.some((p) => allowedSeeds.has(p))) return true;
      if (parents.length === 0) return false;
      currentId = parents[0];
    } catch {
      return false;
    }
  }
  return false;
}

export async function listDriveFiles(folderId) {
  const drive = getDriveClient();
  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed = false`,
    fields: "files(id, name, mimeType, webViewLink, thumbnailLink, createdTime)",
    orderBy: "createdTime desc",
    pageSize: 100,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true
  });
  return (res.data.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
    viewUrl: `https://lh3.googleusercontent.com/d/${f.id}`,
    thumbnailLink: f.thumbnailLink || null,
    createdTime: f.createdTime
  }));
}

export async function createDriveFolder({ name, parentFolderId }) {
  if (!parentFolderId || !String(parentFolderId).trim()) {
    throw new Error("A valid parentFolderId is required to create a Drive folder.");
  }
  const drive = getDriveClient();
  const res = await drive.files.create({
    requestBody: {
      name: String(name).trim(),
      mimeType: "application/vnd.google-apps.folder",
      parents: [String(parentFolderId).trim()]
    },
    fields: "id, name, parents, webViewLink",
    supportsAllDrives: true
  });
  return {
    id: res.data.id,
    name: res.data.name,
    parentId: res.data.parents?.[0] || String(parentFolderId).trim(),
    driveUrl: res.data.webViewLink || `https://drive.google.com/drive/folders/${res.data.id}`
  };
}

export async function renameDriveFolder({ driveFolderId, name }) {
  if (!driveFolderId || !String(driveFolderId).trim()) {
    throw new Error("A valid driveFolderId is required to rename a Drive folder.");
  }
  const drive = getDriveClient();
  const res = await drive.files.update({
    fileId: String(driveFolderId).trim(),
    requestBody: { name: String(name).trim() },
    fields: "id, name, webViewLink",
    supportsAllDrives: true
  });
  return {
    id: res.data.id,
    name: res.data.name,
    driveUrl: res.data.webViewLink || `https://drive.google.com/drive/folders/${res.data.id}`
  };
}

export async function trashDriveFolder(driveFolderId) {
  if (!driveFolderId || !String(driveFolderId).trim()) {
    return { trashed: false, notFound: true };
  }
  const drive = getDriveClient();
  try {
    await drive.files.update({
      fileId: String(driveFolderId).trim(),
      requestBody: { trashed: true },
      supportsAllDrives: true
    });
    return { trashed: true, notFound: false };
  } catch (error) {
    const status = error?.code || error?.response?.status;
    if (status === 404) {
      return { trashed: false, notFound: true };
    }
    throw error;
  }
}

export async function createResumableUploadSession({
  fileName,
  mimeType,
  fileSize,
  targetFolderId,
  origin
}) {
  if (!targetFolderId || !String(targetFolderId).trim()) {
    throw new Error("A valid targetFolderId is required.");
  }
  const oauth2Client = getOAuth2Client();
  const tokenRes = await oauth2Client.getAccessToken();
  const accessToken = tokenRes?.token;
  if (!accessToken) {
    throw new Error("Failed to obtain Google OAuth 2.0 access token.");
  }

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json; charset=UTF-8",
    "X-Upload-Content-Type": mimeType || "application/octet-stream"
  };
  if (fileSize && Number(fileSize) > 0) {
    headers["X-Upload-Content-Length"] = String(fileSize);
  }
  if (origin) {
    headers.Origin = origin;
  }

  const url =
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,mimeType,parents,webViewLink";

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: String(fileName).trim(),
      parents: [String(targetFolderId).trim()]
    })
  });

  if (!res.ok) {
    let errDetail = `Google Drive returned ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) errDetail = errJson.error.message;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(errDetail);
  }

  const sessionUrl = res.headers.get("location");
  if (!sessionUrl) {
    throw new Error("Google Drive did not return a resumable upload session URL.");
  }

  return {
    sessionUrl,
    targetFolderId: String(targetFolderId).trim()
  };
}

export async function uploadFileToDrive({ buffer, fileName, mimeType, targetFolderId }) {
  if (!targetFolderId || !String(targetFolderId).trim()) {
    throw new Error("A valid targetFolderId is required.");
  }
  const drive = getDriveClient();
  const res = await drive.files.create({
    requestBody: {
      name: fileName,
      parents: [String(targetFolderId).trim()]
    },
    media: {
      mimeType: mimeType || "application/octet-stream",
      body: Readable.from(buffer)
    },
    fields: "id, name, mimeType, parents, webViewLink",
    supportsAllDrives: true
  });

  const fileId = res.data.id;
  try {
    await drive.permissions.create({
      fileId,
      requestBody: { role: "reader", type: "anyone" },
      supportsAllDrives: true
    });
  } catch {
    // Ignore if domain restricts public sharing
  }

  return {
    id: fileId,
    name: res.data.name,
    mimeType: res.data.mimeType,
    parentId: res.data.parents?.[0] || String(targetFolderId).trim(),
    webViewLink: res.data.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
    viewUrl: `https://lh3.googleusercontent.com/d/${fileId}`
  };
}
