import { createSlice } from '@reduxjs/toolkit';

// ── Slice ──────────────────────────────────────────────────────────────────

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    mobilePanelActive: 'editor',
    editorSplitRatio: 60, // percent for editor in center column
    terminalActiveTab: 'terminal',
    sidebarActivePanel: 'files',
  },
  reducers: {
    setMobilePanelActive(state, action) {
      state.mobilePanelActive = action.payload;
    },
    setEditorSplitRatio(state, action) {
      state.editorSplitRatio = action.payload;
    },
    setTerminalActiveTab(state, action) {
      state.terminalActiveTab = action.payload;
    },
    setSidebarActivePanel(state, action) {
      // Toggle off if same panel is clicked
      state.sidebarActivePanel =
        state.sidebarActivePanel === action.payload ? null : action.payload;
    },
  },
});

export const {
  setMobilePanelActive,
  setEditorSplitRatio,
  setTerminalActiveTab,
  setSidebarActivePanel,
} = uiSlice.actions;

// ── Selectors ──────────────────────────────────────────────────────────────
export const selectMobilePanelActive = (state) => state.ui.mobilePanelActive;
export const selectEditorSplitRatio = (state) => state.ui.editorSplitRatio;
export const selectTerminalActiveTab = (state) => state.ui.terminalActiveTab;
export const selectSidebarActivePanel = (state) => state.ui.sidebarActivePanel;

export default uiSlice.reducer;
