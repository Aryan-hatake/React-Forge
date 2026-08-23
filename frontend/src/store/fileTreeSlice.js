import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { listFiles, readFiles, updateFiles, writeFiles, deleteFiles } from '../api/sandboxApi';
import { setPodIsActive } from './sandboxSlice';

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * Build a nested tree structure from a flat array of file paths.
 */
function buildTree(flatFiles) {
  const root = { name: '/', children: {}, isDir: true };

  flatFiles.forEach((filePath) => {
    const parts = filePath.replace(/^\//, '').split('/');
    let node = root;
    parts.forEach((part, i) => {
      if (!node.children[part]) {
        node.children[part] = {
          name: part,
          path: '/' + parts.slice(0, i + 1).join('/'),
          isDir: i < parts.length - 1,
          children: {},
        };
      }
      node = node.children[part];
    });
  });

  return root;
}

// ── Thunks ─────────────────────────────────────────────────────────────────

/**
 * Fetch the list of files from the sandbox agent.
 */
export const fetchFileListThunk = createAsyncThunk(
  'fileTree/fetchFileList',
  async (agentUrl, {dispatch, rejectWithValue }) => {
    try {
      const data = await listFiles(agentUrl);
      console.log(data)
      dispatch(setPodIsActive(true))
      return data.files || [];
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

/**
 * Open a file: add to tabs, set active, fetch content if not cached.
 */
export const openFileThunk = createAsyncThunk(
  'fileTree/openFile',
  async ({ agentUrl, filePath }, { getState, rejectWithValue }) => {
    const cached = getState().fileTree.fileContents[filePath];
    if (cached !== undefined) {
      // Already cached — just return path so reducers can switch active file
      return { filePath, content: null };
    }
    try {
      const queryPath = filePath.replace(/^\//, '');
      const data = await readFiles(agentUrl, [queryPath]);
      const fileData = data.files?.[0];
      return { filePath, content: fileData ? fileData.content : '' };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

/**
 * Save the current content of a file back to the sandbox.
 */
export const saveFileThunk = createAsyncThunk(
  'fileTree/saveFile',
  async ({ agentUrl, filePath }, { getState, rejectWithValue }) => {
    const content = getState().fileTree.fileContents[filePath];
    if (content === undefined) return;
    try {
      const cleanPath = filePath.replace(/^\//, '');
      await updateFiles(agentUrl, [{ file: cleanPath, content }]);
      return filePath;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

/**
 * Persist in-editor content changes to the sandbox immediately.
 * Use this for explicit "sync" actions (e.g. auto-save on blur).
 * For keystroke-level updates use the synchronous `updateContent` reducer.
 */
export const updateContentThunk = createAsyncThunk(
  'fileTree/updateContent',
  async ({ agentUrl, filePath }, { getState, rejectWithValue }) => {
    // Read the LATEST content from state at the moment this debounced thunk fires.
    // App.jsx already dispatched updateContent() on every keystroke, so
    // state always holds the freshest value — no need to re-dispatch here.
    const latestContent = getState().fileTree.fileContents[filePath] ?? '';
    try {
      const cleanPath = filePath.replace(/^\//, '');
      await updateFiles(agentUrl, [{ file: cleanPath, content: latestContent }]);
      return filePath;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);


/**
 * Create a new file in the sandbox, refresh tree, then open it.
 */
export const createFileThunk = createAsyncThunk(
  'fileTree/createFile',
  async ({ agentUrl, filePath, content = '' }, { dispatch, rejectWithValue }) => {
    try {
      await writeFiles(agentUrl, [{ file: filePath, content }]);
      await dispatch(fetchFileListThunk(agentUrl));
      await dispatch(openFileThunk({ agentUrl, filePath }));
      return filePath;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

/**
 * Delete a file from the sandbox and refresh the tree.
 */
export const deleteFileThunk = createAsyncThunk(
  'fileTree/deleteFile',
  async ({ agentUrl, filePath }, { dispatch, rejectWithValue }) => {
    try {
      const cleanPath = filePath.replace(/^\//, '');
      await deleteFiles(agentUrl, [{ file: cleanPath }]);
      await dispatch(fetchFileListThunk(agentUrl));
      return filePath;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// ── Slice ──────────────────────────────────────────────────────────────────

const fileTreeSlice = createSlice({
  name: 'fileTree',
  initialState: {
    files: [],
    tree: { name: '/', children: {}, isDir: true },
    openTabs: [],
    activeFile: null,
    fileContents: {},
    loadingFile: false,
    saving: false,
    treeLoading: false,
    creating: false,
    createError: null,
    deleting: false,
    deleteError: null,
  },
  reducers: {
    /**
     * Update file content locally (while typing in editor).
     */
    updateContent(state, action) {
      const { filePath, content } = action.payload;
      state.fileContents[filePath] = content;
    },

    /**
     * Close a tab. If it was active, activate the previous tab.
     */
    closeTab(state, action) {
      const filePath = action.payload;
      state.openTabs = state.openTabs.filter((t) => t !== filePath);
      if (state.activeFile === filePath) {
        state.activeFile = state.openTabs[state.openTabs.length - 1] || null;
      }
    },

    /**
     * Directly set the active file (without fetching content).
     */
    setActiveFile(state, action) {
      state.activeFile = action.payload;
    },

    /**
     * Flush stored files, tree, tabs, and contents when switching projects.
     */
    clearFileTree(state) {
      state.files = [];
      state.tree = { name: '/', children: {}, isDir: true };
      state.openTabs = [];
      state.activeFile = null;
      state.fileContents = {};
      state.loadingFile = false;
      state.treeLoading = true;
    },
  },
  extraReducers: (builder) => {
    // ── fetchFileList ──
    builder.addCase(fetchFileListThunk.pending, (state) => {
      state.treeLoading = true;
    });
    builder.addCase(fetchFileListThunk.fulfilled, (state, action) => {
      state.treeLoading = false;
      state.files = action.payload;
      state.tree = buildTree(action.payload);
    });
    builder.addCase(fetchFileListThunk.rejected, (state) => {
      state.treeLoading = false;
    });

    // ── openFile ──
    builder.addCase(openFileThunk.pending, (state, action) => {
      const filePath = action.meta.arg.filePath;
      // Add to tabs
      if (!state.openTabs.includes(filePath)) {
        state.openTabs.push(filePath);
      }
      state.activeFile = filePath;
      // Only show loading if we need to fetch
      const cached = state.fileContents[filePath];
      if (cached === undefined) {
        state.loadingFile = true;
      }
    });
    builder.addCase(openFileThunk.fulfilled, (state, action) => {
      state.loadingFile = false;
      const { filePath, content } = action.payload;
      if (content !== null) {
        state.fileContents[filePath] = content;
      }
    });
    builder.addCase(openFileThunk.rejected, (state) => {
      state.loadingFile = false;
    });

    // ── saveFile ──
    builder.addCase(saveFileThunk.pending, (state) => {
      state.saving = true;
    });
    builder.addCase(saveFileThunk.fulfilled, (state) => {
      state.saving = false;
    });
    builder.addCase(saveFileThunk.rejected, (state) => {
      state.saving = false;
    });

    // ── updateContentThunk ──
    builder.addCase(updateContentThunk.pending, (state) => {
      state.saving = true;
    });
    builder.addCase(updateContentThunk.fulfilled, (state) => {
      state.saving = false;
    });
    builder.addCase(updateContentThunk.rejected, (state) => {
      state.saving = false;
    });

    // ── createFile ──
    builder.addCase(createFileThunk.pending, (state) => {
      state.creating = true;
      state.createError = null;
    });
    builder.addCase(createFileThunk.fulfilled, (state) => {
      state.creating = false;
      state.createError = null;
    });
    builder.addCase(createFileThunk.rejected, (state, action) => {
      state.creating = false;
      state.createError = action.payload ?? 'Failed to create file';
    });

    // ── deleteFile ──
    builder.addCase(deleteFileThunk.pending, (state) => {
      state.deleting = true;
      state.deleteError = null;
    });
    builder.addCase(deleteFileThunk.fulfilled, (state, action) => {
      state.deleting = false;
      state.deleteError = null;
      const filePath = action.payload;
      // Close tab if it was open
      state.openTabs = state.openTabs.filter((t) => t !== filePath);
      if (state.activeFile === filePath) {
        state.activeFile = state.openTabs[state.openTabs.length - 1] || null;
      }
      // Remove cached content
      delete state.fileContents[filePath];
    });
    builder.addCase(deleteFileThunk.rejected, (state, action) => {
      state.deleting = false;
      state.deleteError = action.payload ?? 'Failed to delete file';
    });
  },
});

export const { updateContent, closeTab, setActiveFile, clearFileTree } = fileTreeSlice.actions;


// ── Selectors ──────────────────────────────────────────────────────────────
export const selectFileTree = (state) => state.fileTree;
export const selectFiles = (state) => state.fileTree.files;
export const selectTree = (state) => state.fileTree.tree;
export const selectOpenTabs = (state) => state.fileTree.openTabs;
export const selectActiveFile = (state) => state.fileTree.activeFile;
export const selectFileContents = (state) => state.fileTree.fileContents;
export const selectCurrentFileContent = (state) =>
  state.fileTree.activeFile
    ? state.fileTree.fileContents[state.fileTree.activeFile]
    : undefined;
export const selectLoadingFile = (state) => state.fileTree.loadingFile;
export const selectSaving = (state) => state.fileTree.saving;
export const selectTreeLoading = (state) => state.fileTree.treeLoading;
export const selectCreating = (state) => state.fileTree.creating;
export const selectCreateError = (state) => state.fileTree.createError;
export const selectDeleting = (state) => state.fileTree.deleting;
export const selectDeleteError = (state) => state.fileTree.deleteError;

export default fileTreeSlice.reducer;
