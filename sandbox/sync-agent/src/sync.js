import 'dotenv/config';
import {
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import s3Client from './config/s3.js';
import chokidar from 'chokidar';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';

// ─── Config ─────────────────────────────────────────────────────────────────
const LOCAL_DIR  = process.env.LOCAL_DIR  || '/workspace';
const PROJECT_ID = process.env.PROJECT_ID;
const BUCKET     = process.env.AWS_S3_BUCKET;

if (!PROJECT_ID) {
  console.error('[sync-agent] ❌  PROJECT_ID env var is required');
  process.exit(1);
}
if (!BUCKET) {
  console.error('[sync-agent] ❌  AWS_S3_BUCKET env var is required');
  process.exit(1);
}

// Each project gets its own top-level "folder" in S3.
// S3 doesn't have real folders — a "folder" is just a common key prefix.
//
// Example: PROJECT_ID = "abc123"
//   s3Prefix = "abc123/"
//   A file  /workspace/src/index.js  gets the S3 key  "abc123/src/index.js"
//
// This means inside the bucket you see:
//   abc123/           ← project abc123's folder
//     src/index.js
//     package.json
//   xyz789/           ← a completely separate project's folder
//     src/App.jsx
const s3Prefix = `${PROJECT_ID}/`;  // ← no "projects/" wrapper

// Directories and file patterns that must NEVER be uploaded to S3
const IGNORED_DIRS  = new Set(['node_modules', '.git', 'dist', '.next', 'build']);
const IGNORED_FILES = new Set(['.env', '.env.local', '.env.production', '.DS_Store']);

// ─── Key conversion helpers ──────────────────────────────────────────────────

/**
 * toS3Key — converts a LOCAL relative path → an S3 object key.
 *
 * Why do we need this?
 *   S3 is a flat key-value store, not a real file system.
 *   We simulate a folder structure by embedding the project ID at the front
 *   of every key, so all files of this project live under one prefix.
 *
 * Example:
 *   relPath  = "src/components/App.jsx"
 *   s3Prefix = "abc123/"
 *   returns    "abc123/src/components/App.jsx"   ← this is the S3 key
 *
 * The replace(/\\/g, '/') is only relevant on Windows where path.relative()
 * uses back-slashes. S3 keys always use forward-slashes.
 */
function toS3Key(relPath) {
  return s3Prefix + relPath.replace(/\\/g, '/');
}

/**
 * toRelPath — the exact reverse of toS3Key.
 *   Takes an S3 key and strips the project prefix, giving back
 *   the relative path we can use to write the file locally.
 *
 * Example:
 *   s3Key    = "abc123/src/components/App.jsx"
 *   s3Prefix = "abc123/"
 *   slice strips "abc123/" → returns "src/components/App.jsx"
 *
 * This relative path is then joined with LOCAL_DIR to get the
 * absolute path where the file should be written on disk.
 */
function toRelPath(s3Key) {
  return s3Key.slice(s3Prefix.length);
}

// ─── Upload/download guards ──────────────────────────────────────────────────

/**
 * Returns true if this relative path should be skipped (never uploaded).
 * Checks both the path segments (for ignored dirs) and the filename.
 */
function shouldIgnore(relPath) {
  const parts = relPath.replace(/\\/g, '/').split('/');

  // e.g. "node_modules/lodash/index.js" → parts[0] = "node_modules"  ← blocked
  // e.g. "src/node_modules/..."         → parts[1] = "node_modules"  ← also blocked
  for (const segment of parts) {
    if (IGNORED_DIRS.has(segment)) return true;
    if (segment.startsWith('.')) return true; // hidden files/dirs
  }

  // block specific filenames regardless of location
  const filename = parts[parts.length - 1];
  if (IGNORED_FILES.has(filename)) return true;

  return false;
}

// ─── S3 helpers ──────────────────────────────────────────────────────────────

/**
 * listS3Objects — returns an array of ALL objects whose key starts with s3Prefix.
 *
 * Why the do-while loop + continuationToken?
 *   S3's ListObjectsV2 returns at most 1 000 objects per API call.
 *   When there are more, the response includes IsTruncated=true and a
 *   NextContinuationToken string.  Passing that token in the NEXT call tells
 *   S3 "give me the next batch starting from where you left off".
 *   We keep looping until IsTruncated is false (no token → we got everything).
 *
 * Returns: [{ Key, ETag, Size, LastModified }, ...]
 *   Key          → the full S3 key,  e.g. "abc123/src/index.js"
 *   ETag         → MD5 hash of the object content (used for dedup if needed)
 *   Size         → file size in bytes
 *   LastModified → Date object of last write
 */
async function listS3Objects() {
  const objects = [];
  let continuationToken;   // starts as undefined = "first page"

  do {
    const res = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: BUCKET,
        Prefix: s3Prefix,                     // only this project's keys
        ContinuationToken: continuationToken,  // undefined on first call = first page
      })
    );

    if (res.Contents) {
      objects.push(...res.Contents);
    }

    // If S3 says there are more results, grab the cursor for the next page.
    // If IsTruncated is false, set to undefined so the loop exits.
    continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;

  } while (continuationToken);  // exits when we've fetched the last page

  return objects;
}

/** Upload a single local file to S3 (skips ignored paths) */
async function uploadFile(relPath) {
  if (shouldIgnore(relPath)) {
    console.log(`[sync-agent] ⏭  skipped  ${relPath}  (ignored)`);
    return;
  }

  const fullPath = path.join(LOCAL_DIR, relPath);
  const key      = toS3Key(relPath);  // e.g. "abc123/src/index.js"

  try {
    const body = fs.readFileSync(fullPath);
    await s3Client.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body }));
    console.log(`[sync-agent] ⬆  uploaded  ${relPath}  →  s3://${BUCKET}/${key}`);
  } catch (err) {
    console.error(`[sync-agent] ❌  upload failed for ${relPath}:`, err.message);
  }
}

/** Download a single S3 object and write it to the local workspace */
async function downloadFile(s3Key) {
  // Strip the prefix to get the local relative path
  const relPath  = toRelPath(s3Key);   // "abc123/src/index.js" → "src/index.js"
  const fullPath = path.join(LOCAL_DIR, relPath);
  const dir      = path.dirname(fullPath);

  try {
    fs.mkdirSync(dir, { recursive: true });  // create parent dirs if missing
    const res = await s3Client.send(new GetObjectCommand({ Bucket: BUCKET, Key: s3Key }));
    // res.Body is a Node.js Readable stream — pipe it straight to disk
    await pipeline(res.Body, fs.createWriteStream(fullPath));
    console.log(`[sync-agent] ⬇  downloaded  s3://${BUCKET}/${s3Key}  →  ${relPath}`);
  } catch (err) {
    console.error(`[sync-agent] ❌  download failed for ${s3Key}:`, err.message);
  }
}

/**
 * deleteS3File — removes a key from S3.
 *
 * WHEN is this actually called?
 *   Only from the chokidar 'unlink' event, which fires when a file is
 *   DELETED from the local /workspace directory.
 *   It is NEVER called during bootstrap or on file additions/changes.
 *
 * Flow:
 *   User deletes /workspace/src/utils.js
 *     → chokidar fires 'unlink' with filePath = "/workspace/src/utils.js"
 *     → we compute relPath = "src/utils.js"
 *     → we compute s3Key   = "abc123/src/utils.js"
 *     → deleteS3File("abc123/src/utils.js") removes it from the bucket
 */
async function deleteS3File(s3Key) {
  try {
    await s3Client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: s3Key }));
    console.log(`[sync-agent] 🗑  deleted  s3://${BUCKET}/${s3Key}`);
  } catch (err) {
    console.error(`[sync-agent] ❌  delete failed for ${s3Key}:`, err.message);
  }
}

// ─── Utility: collect all uploadable local files recursively ─────────────────

function getAllLocalFiles(dir, base = dir) {
  const results = [];

  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results; // dir doesn't exist yet
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath  = path.relative(base, fullPath);

    if (shouldIgnore(relPath)) continue; // skip node_modules, .env, etc.

    if (entry.isDirectory()) {
      results.push(...getAllLocalFiles(fullPath, base));
    } else {
      results.push(relPath);
    }
  }

  return results;
}

// ─── Bootstrap: decide sync direction on startup ─────────────────────────────

async function bootstrap() {
  console.log('[sync-agent] 🚀  Starting — checking S3 for existing project files …');
  console.log(`[sync-agent] 📦  S3 prefix: s3://${BUCKET}/${s3Prefix}`);

  const s3Objects = await listS3Objects();

  if (s3Objects.length === 0) {
    // ── S3 is empty → push all local files up to S3 ──
    console.log('[sync-agent] ℹ️  S3 is empty — uploading local workspace to S3 …');
    fs.mkdirSync(LOCAL_DIR, { recursive: true });

    const localFiles = getAllLocalFiles(LOCAL_DIR);
    if (localFiles.length === 0) {
      console.log('[sync-agent] ⚠️  Local workspace is also empty. Nothing to upload.');
    }
    for (const relPath of localFiles) {
      await uploadFile(relPath);
    }
    console.log(`[sync-agent] ✅  Bootstrap upload done (${localFiles.length} file(s))`);

  } else {
    // ── S3 has files → pull them into local dir, replacing local files ──
    console.log(`[sync-agent] ℹ️  Found ${s3Objects.length} file(s) in S3 — pulling to local workspace …`);
    for (const obj of s3Objects) {
      await downloadFile(obj.Key);
    }
    console.log('[sync-agent] ✅  Bootstrap download done');
  }
}

// ─── Chokidar watcher: push every file change to S3 in real-time ─────────────

function startWatcher() {
  console.log(`[sync-agent] 👀  Watching  ${LOCAL_DIR}  for changes …`);

  chokidar
    .watch(LOCAL_DIR, {
      // Ignore: dotfiles, node_modules, dist, .env files
      ignored: (filePath) => {
        const rel = path.relative(LOCAL_DIR, filePath);
        return rel !== '' && shouldIgnore(rel);
      },
      persistent: true,
      ignoreInitial: true,        // bootstrap already handled the initial state
      depth: null,                // recurse into all sub-directories
      awaitWriteFinish: {         // wait for writes to settle before firing
        stabilityThreshold: 300,  // ms of silence after last write event
        pollInterval: 100,
      },
    })
    // 'add'    → a new file appeared in /workspace
    .on('add', (filePath) => {
      const relPath = path.relative(LOCAL_DIR, filePath);
      console.log(`[sync-agent] 📄  add     ${relPath}`);
      uploadFile(relPath);
    })
    // 'change' → an existing file's content changed
    .on('change', (filePath) => {
      const relPath = path.relative(LOCAL_DIR, filePath);
      console.log(`[sync-agent] ✏️   change  ${relPath}`);
      uploadFile(relPath);
    })
    // 'unlink' → a file was DELETED from /workspace
    //            THIS is the only place deleteS3File is ever called
    .on('unlink', (filePath) => {
      const relPath = path.relative(LOCAL_DIR, filePath);
      const s3Key   = toS3Key(relPath);
      console.log(`[sync-agent] 🗑   unlink  ${relPath}  →  deleting s3://${BUCKET}/${s3Key}`);
      deleteS3File(s3Key);
    })
    .on('error', (err) => {
      console.error('[sync-agent] ❌  watcher error:', err);
    });
}

// ─── Entry point ─────────────────────────────────────────────────────────────

async function main() {
  await bootstrap();
  startWatcher();
}

main().catch((err) => {
  console.error('[sync-agent] 💥  Fatal error:', err);
  process.exit(1);
});