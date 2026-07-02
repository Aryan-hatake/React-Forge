import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { startSandbox } from '../api/sandboxApi';

// ── Thunks ─────────────────────────────────────────────────────────────────

/**
 * Starts a new sandbox container and stores the result in Redux.
 */
export const initSandboxThunk = createAsyncThunk(
  'sandbox/init',
  async (_, { rejectWithValue }) => {
    try {
      const data = await startSandbox();
      return data; // { sandboxId, agentUrl, previewUrl }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to start sandbox');
    }
  }
);

// ── Slice ──────────────────────────────────────────────────────────────────

const sandboxSlice = createSlice({
  name: 'sandbox',
  initialState: {
    sandboxId: null,
    agentUrl: null,
    previewUrl: null,
    loading: false,
    error: null,
    podIsActive:false
  },
  reducers: {
    clearError(state) {
      state.error = null;
    },
    setPodIsActive(state,action){
      state.podIsActive=action.payload;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(initSandboxThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(initSandboxThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.sandboxId = action.payload.sandboxId;
        state.agentUrl = action.payload.agentUrl;
        state.previewUrl = action.payload.previewUrl;
      })
      .addCase(initSandboxThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearError,setPodIsActive } = sandboxSlice.actions;

// ── Selectors ──────────────────────────────────────────────────────────────
export const selectSandbox = (state) => state.sandbox;
export const selectSandboxId = (state) => state.sandbox.sandboxId;
export const selectAgentUrl = (state) => state.sandbox.agentUrl;
export const selectPreviewUrl = (state) => state.sandbox.previewUrl;
export const selectSandboxLoading = (state) => state.sandbox.loading;
export const selectSandboxError = (state) => state.sandbox.error;

export default sandboxSlice.reducer;
