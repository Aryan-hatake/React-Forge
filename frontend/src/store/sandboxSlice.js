import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { startSandbox, getProjects, getAuthUser, verifySandboxUrl } from '../api/sandboxApi';

// ── Thunks ─────────────────────────────────────────────────────────────────

/** Check if user is already authenticated (runs on app load) */
export const checkAuthThunk = createAsyncThunk(
  'sandbox/checkAuth',
  async (_, { rejectWithValue }) => {
    try {
      const user = await getAuthUser();
      return user; // null = not logged in
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

/** Fetch all projects belonging to the logged-in user */
export const fetchProjectsThunk = createAsyncThunk(
  'sandbox/fetchProjects',
  async (_, { rejectWithValue }) => {
    try {
      const data = await getProjects();
      return data.projects;
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to fetch projects');
    }
  }
);

/**
 * Start a sandbox.
 * payload = { projectTitle, projectId }
 *   projectId = null  → new project is created server-side first
 *   projectId = "xyz" → existing project, only sandbox is created
 */
export const initSandboxThunk = createAsyncThunk(
  'sandbox/init',
  async ({ projectTitle, projectId = null }, { rejectWithValue }) => {
    try {
      const data = await startSandbox(projectTitle, projectId);
      return data; // { sandboxId, agentUrl, previewUrl }
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to start sandbox');
    }
  }
);

/**
 * Verify a sandbox URL on page reload.
 * Calls GET /api/:userId/:projectTitle/:sandboxId.
 * - createNewSandBox = false → payload has agentUrl + previewUrl → restore state
 * - createNewSandBox = true  → caller should re-run initSandboxThunk
 */
export const verifySandboxThunk = createAsyncThunk(
  'sandbox/verify',
  async ({ userId, projectTitle, sandboxId }, { rejectWithValue }) => {
    try {
      const data = await verifySandboxUrl(userId, projectTitle, sandboxId);
      return { ...data, sandboxId, projectTitle };
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to verify sandbox');
    }
  }
);

// ── Slice ──────────────────────────────────────────────────────────────────

const sandboxSlice = createSlice({
  name: 'sandbox',
  initialState: {
    // Auth
    user: null,
    avatar: null,           // user profile picture URL
    authChecked: false,     // true once we've resolved the /auth/me call
    userAuthLoading: false,
    // Projects dashboard
    projects: [],
    projectsLoading: false,

    // Active sandbox
    sandboxId: null,
    agentUrl: null,
    previewUrl: null,
    loading: false,
    error: null,
    podIsActive: false,
  },
  reducers: {
    clearError(state) {
      state.error = null;
    },
    setPodIsActive(state, action) {
      state.podIsActive = action.payload;
    },
    clearSandbox(state) {
      state.sandboxId = null;
      state.agentUrl = null;
      state.previewUrl = null;
      state.error = null;
    },
    /**
     * Restore sandbox from a verified URL response.
     * Accepts explicit agentUrl / previewUrl from the server
     * (or falls back to the deterministic pattern if they're missing).
     */
    restoreSandboxFromUrl(state, action) {
      const { sandboxId, agentUrl, previewUrl } = action.payload;
      state.sandboxId  = sandboxId;
      state.agentUrl   = agentUrl   ?? `${sandboxId}.agent.react-forge.me`;
      state.previewUrl = previewUrl ?? `${sandboxId}.preview.react-forge.me`;
      state.error      = null;
    },
  },
  extraReducers: (builder) => {
    // ── checkAuth ──
    builder
      .addCase(checkAuthThunk.pending, (state) => {
        console.log("req started")
        state.userAuthLoading = true;
      })
      .addCase(checkAuthThunk.fulfilled, (state, action) => {
        console.log("payload in fullfilled",action.payload)
        state.user           = action.payload?.user?._id;    // null = guest
        state.avatar         = action.payload?.user?.avatar ?? null;
        state.authChecked    = true;
        state.userAuthLoading = false;
        console.log("req fullfilled")
        console.log("userAuthLoading in slice",state.userAuthLoading)
      })
      .addCase(checkAuthThunk.rejected, (state) => {
        console.log("req rejected")
        state.user           = null;
        state.authChecked    = true;
        console.log("req rejected")
        state.userAuthLoading = false;
      });

    // ── fetchProjects ──
    builder
      .addCase(fetchProjectsThunk.pending, (state) => {
        state.projectsLoading = true;
      })
      .addCase(fetchProjectsThunk.fulfilled, (state, action) => {
        state.projectsLoading = false;
        state.projects = action.payload;
      })
      .addCase(fetchProjectsThunk.rejected, (state) => {
        state.projectsLoading = false;
      });

    // ── initSandbox ──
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

export const { clearError, setPodIsActive, clearSandbox, restoreSandboxFromUrl } = sandboxSlice.actions;

// ── Selectors ──────────────────────────────────────────────────────────────
export const selectSandbox          = (state) => state.sandbox;
export const selectSandboxId        = (state) => state.sandbox.sandboxId;
export const selectAgentUrl         = (state) => state.sandbox.agentUrl;
export const selectPreviewUrl       = (state) => state.sandbox.previewUrl;
export const selectSandboxLoading   = (state) => state.sandbox.loading;
export const selectSandboxError     = (state) => state.sandbox.error;
export const selectUser             = (state) => state.sandbox.user;
export const selectAvatar           = (state) => state.sandbox.avatar;
export const selectAuthChecked      = (state) => state.sandbox.authChecked;
export const selectUserAuthLoading  = (state) => state.sandbox.userAuthLoading;
export const selectProjects         = (state) => state.sandbox.projects;
export const selectProjectsLoading  = (state) => state.sandbox.projectsLoading;

export default sandboxSlice.reducer;
