import axios from 'axios'

// =============================================
// ReactForge – Sandbox API Layer
// =============================================

const BASE_URL = '/api';
const sandboxApi = axios.create()


// --- Sandbox ---

/**
 * Start a new sandbox container
 * @returns {{ sandboxId, agentUrl, previewUrl }}
 */
export async function startSandbox() {
  const res = await fetch(`${BASE_URL}/sandbox/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`Failed to start sandbox: ${res.statusText}`);
  return res.json();
}

// --- File Operations ---

/**
 * List all files in the sandbox container
 * @param {string} agentUrl - e.g. "abc123.agent.localhost"
 */
export async function listFiles(agentUrl) {



  const res = await sandboxApi.get(`http://${agentUrl}/list-files`);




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
  const res = await fetch(`http://${agentUrl}/read-files?files=${query}`);
  if (!res.ok) throw new Error(`Failed to read files: ${res.statusText}`);
  return res.json();
}

/**
 * Update existing files in sandbox
 * @param {string} agentUrl
 * @param {{ file: string, content: string }[]} files
 */
export async function updateFiles(agentUrl, files) {
  const res = await fetch(`http://${agentUrl}/update-files`, {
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
  const res = await fetch(`http://${agentUrl}/write-files`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  });
  if (!res.ok) throw new Error(`Failed to write files: ${res.statusText}`);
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
