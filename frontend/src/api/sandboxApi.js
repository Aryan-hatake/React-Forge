import axios from 'axios'

// =============================================
// ReactForge – Sandbox API Layer
// =============================================

const BASE_URL = 'https://api.react-forge.me/api';
const sandboxApi = axios.create()


// --- Auth ---

/**
 * Get the currently authenticated user (validates JWT cookie).
 * Returns null if not logged in (401).
 */
export async function getAuthUser() {
  try {
    const res = await fetch(`${BASE_URL}/auth/me`, { credentials: 'include' });
    if (!res.ok) return null;
    return res.json(); // { userId, email, name, ... }
  } catch {
    return null;
  }
}

// --- Projects ---

/**
 * Fetch all projects for the logged-in user
 * @returns {{ projects: Array }}
 */
export async function getProjects() {
  const res = await fetch(`${BASE_URL}/sandbox/getProjects`, {
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Failed to fetch projects: ${res.statusText}`);
  return res.json(); // { message, projects: [...] }
}

// --- Sandbox ---

/**
 * Start a sandbox.
 * - New project:      pass projectTitle, leave projectId as null
 * - Existing project: pass both projectTitle and projectId
 *
 * @param {string}      projectTitle
 * @param {string|null} projectId    null → create new project first
 * @returns {{ sandboxId, agentUrl, previewUrl }}
 */
export async function startSandbox(projectTitle, projectId = null) {
  const params = new URLSearchParams({ projectTitle });
  if (projectId) params.append('projectId', projectId);

  const res = await fetch(`${BASE_URL}/sandbox/start?${params.toString()}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`Failed to start sandbox: ${res.statusText}`);
  return res.json();
}

/**
 * Verify a sandbox URL on page reload.
 * Calls GET /api/:userId/:projectTitle/:sandboxId on the main server.
 * Returns { createNewSandBox: bool, agentUrl?, previewUrl?, project? }
 *
 * @param {string} userId
 * @param {string} projectTitle  — raw (not slugified), as stored in the URL param
 * @param {string} sandboxId
 */
export async function verifySandboxUrl(userId, projectTitle, sandboxId) {
  const res = await fetch(
    `${BASE_URL}/sandbox/${encodeURIComponent(userId)}/${encodeURIComponent(projectTitle)}/${encodeURIComponent(sandboxId)}`,
    { credentials: 'include' }
  );
  // 401 / 404 → treat as "must create new sandbox"
  if (res.status === 401 || res.status === 404) {
    return { createNewSandBox: true };
  }
  if (!res.ok) throw new Error(`Sandbox verify failed: ${res.statusText}`);
  return res.json(); // { createNewSandBox, agentUrl?, previewUrl?, project? }
}



// --- File Operations ---

/**
 * List all files in the sandbox container
 * @param {string} agentUrl - e.g. "abc123.agent.react-forge.me"
 */
export async function listFiles(agentUrl) {



  const res = await sandboxApi.get(`https://${agentUrl}/list-files`);




  // if (!res.ok) {
  //   console.log(res)
  //    const err =  new Error(`Failed to list files: ${res.statusText}`)
  //    err.status = res.status;
  //    throw err;
  // };
  return res.data;

}

sandboxApi.interceptors.response.use(
  (data) => {

    return data;
  },
  async (error) => {
    const originalReq = error.config;

    if ((error.code === 'ERR_NETWORK' && originalReq.retry < 4) || !originalReq.retry) {

      let initialRetry = false;
      if (!originalReq.retry) {
        originalReq.retry = 1;
        initialRetry = true;

      }
      if (!initialRetry) {
        originalReq.retry += 1
      }
      try {

        await new Promise(res => setTimeout(res, 10000));
        const res = await sandboxApi(originalReq)

        if(res.data){
            res.data.isPodActive = true 
        }
        return res
      }
      catch (err) {
        console.log("err caught in retry :", err)
        return Promise.reject(error);
      }
    }

  }
)

/**
 * Read file contents from sandbox
 * @param {string} agentUrl
 * @param {string[]} files - array of file paths e.g. ["src/App.jsx", "dockerfile"]
 */
export async function readFiles(agentUrl, files) {
  const query = files.map(f => encodeURIComponent(f)).join(',');
  const res = await fetch(`https://${agentUrl}/read-files?files=${query}`);
  if (!res.ok) throw new Error(`Failed to read files: ${res.statusText}`);
  return res.json();
}

/**
 * Update existing files in sandbox
 * @param {string} agentUrl
 * @param {{ file: string, content: string }[]} files
 */
export async function updateFiles(agentUrl, files) {
  const res = await fetch(`https://${agentUrl}/update-files`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  });
  if (!res.ok) throw new Error(`Failed to update files: ${res.statusText}`);
  return res.json();
}

/**
 * Write (create) new files in sandbox
 * @param {string} agentUrl
 * @param {{ file: string, content: string }[]} files
 */
export async function writeFiles(agentUrl, files) {
  const res = await fetch(`https://${agentUrl}/write-files`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  });
  if (!res.ok) throw new Error(`Failed to write files: ${res.statusText}`);
  return res.json();
}

/**
 * Delete files from sandbox
 * @param {string} agentUrl
 * @param {{ file: string }[]} files - array of objects with file paths to delete
 */
export async function deleteFiles(agentUrl, files) {
  const res = await fetch(`https://${agentUrl}/delete-files`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  });
  if (!res.ok) throw new Error(`Failed to delete files: ${res.statusText}`);
  return res.json();
}

// --- AI Assistant ---

/**
 * Invoke AI assistant (SSE stream)
 * @param {string} messages - user prompt
 * @param {string} projectId - sandboxId
 * @param {(data: string) => void} onChunk - callback for each SSE chunk
 * @param {() => void} onDone - callback when stream ends
 * @returns {AbortController} - call .abort() to cancel
 */
export function invokeAI(messages, projectId, onChunk, onDone) {
  const controller = new AbortController();

  fetch(`${BASE_URL}/ai/invoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, projectId }),
    signal: controller.signal,
  }).then(async res => {
    if (!res.ok) throw new Error(`AI invoke failed: ${res.statusText}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      // Parse SSE lines
      const lines = chunk.split('\n');
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          onChunk(line.slice(6));
        } else if (line.trim() && !line.startsWith(':')) {
          onChunk(line);
        }
      }
    }
    onDone?.();
  }).catch(err => {
    if (err.name !== 'AbortError') {
      console.error('AI SSE error:', err);
      onDone?.();
    }
  });

  return controller;
}
