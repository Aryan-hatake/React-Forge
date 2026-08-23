import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { invokeAI } from '../api/sandboxApi';

// ── Thunks ─────────────────────────────────────────────────────────────────

/**
 * Send a message to the AI assistant and stream the response.
 * Dispatches incremental updates as each SSE chunk arrives.
 */
export const sendMessageThunk = createAsyncThunk(
  'ai/sendMessage',
  async ({ prompt, sandboxId }, { dispatch, getState, rejectWithValue }) => {
    const { isStreaming } = getState().ai;
    if (!prompt.trim() || !sandboxId || isStreaming) return;

    const userMsgId = Date.now().toString();
    const aiMsgId = (Date.now() + 1).toString();

    dispatch(addUserMessage({ id: userMsgId, content: prompt }));
    dispatch(beginStreaming(aiMsgId));

    return new Promise((resolve) => {
      let filesWereUpdated = false;

      const controller = invokeAI(
        prompt,
        sandboxId,
        (chunk) => {
          const text = chunk.trim();
          if (!text) return;

          dispatch(appendStreamLog({ text, time: new Date().toISOString() }));

          if (text.includes('files updated:') || text.includes('updating file')) {
            filesWereUpdated = true;
          }

          dispatch(appendChunk({ aiMsgId, text }));
        },
        () => {
          dispatch(finishStreaming(aiMsgId));
          resolve({ filesWereUpdated });
        }
      );

      // Store the abort controller in a ref-like way via a callback
      dispatch(setAbortRef(controller));
    });
  }
);

// ── Slice ──────────────────────────────────────────────────────────────────

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content:
    "Hello! I'm your AI coding assistant. I can help you build React components, fix bugs, optimize code, or create entire features. Just describe what you want!",
  timestamp: new Date().toISOString(),
  isStreaming: false,
};

const aiSlice = createSlice({
  name: 'ai',
  initialState: {
    messages: [WELCOME_MESSAGE],
    streamLog: [],
    isStreaming: false,
    input: '',
    /** Serialized reference — we store a flag here; abort is handled via module-level ref */
    _abortPending: false,
  },
  reducers: {
    setInput(state, action) {
      state.input = action.payload;
    },

    addUserMessage(state, action) {
      const { id, content } = action.payload;
      state.messages.push({
        id,
        role: 'user',
        content,
        timestamp: new Date().toISOString(),
        isStreaming: false,
      });
      state.streamLog = [];
      state.input = '';
    },

    beginStreaming(state, action) {
      state.isStreaming = true;
      state.messages.push({
        id: action.payload, // aiMsgId
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
        isStreaming: true,
      });
    },

    appendStreamLog(state, action) {
      state.streamLog.push(action.payload);
    },

    appendChunk(state, action) {
      const { aiMsgId, text } = action.payload;
      const msg = state.messages.find((m) => m.id === aiMsgId);
      if (msg) {
        msg.content = msg.content ? msg.content + '\n' + text : text;
      }
    },

    finishStreaming(state, action) {
      state.isStreaming = false;
      const msg = state.messages.find((m) => m.id === action.payload);
      if (msg) {
        msg.isStreaming = false;
      }
    },

    cancelStream(state) {
      state.isStreaming = false;
      state._abortPending = true;
      state.messages = state.messages.map((m) =>
        m.isStreaming
          ? { ...m, isStreaming: false, content: m.content + '\n[Cancelled]' }
          : m
      );
    },

    clearAbortFlag(state) {
      state._abortPending = false;
    },

    clearAIChat(state) {
      state.messages = [WELCOME_MESSAGE];
      state.streamLog = [];
      state.isStreaming = false;
      state.input = '';
    },

    /** Internal — stores the controller so cancelStream can abort it */
    setAbortRef() {
      // Intentionally not stored in Redux state (not serializable).
      // The actual AbortController is stored in the module-level ref below.
    },
  },
});

export const {
  setInput,
  addUserMessage,
  beginStreaming,
  appendStreamLog,
  appendChunk,
  finishStreaming,
  cancelStream,
  clearAbortFlag,
  clearAIChat,
  setAbortRef,
} = aiSlice.actions;

// ── Module-level abort controller ref ──────────────────────────────────────
// Not stored in Redux (not serializable), but intercepted via middleware.
let _abortController = null;

/**
 * Middleware to capture the abort controller dispatched via setAbortRef.
 */
export const aiAbortMiddleware = (store) => (next) => (action) => {
  if (action.type === aiSlice.actions.setAbortRef.type) {
    _abortController = action.payload;
    return; // Don't pass to reducer (no-op reducer)
  }
  if (action.type === aiSlice.actions.cancelStream.type) {
    _abortController?.abort();
    _abortController = null;
  }
  return next(action);
};

// ── Selectors ──────────────────────────────────────────────────────────────
export const selectMessages = (state) => state.ai.messages;
export const selectStreamLog = (state) => state.ai.streamLog;
export const selectIsStreaming = (state) => state.ai.isStreaming;
export const selectAIInput = (state) => state.ai.input;

export default aiSlice.reducer;
