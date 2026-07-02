import { configureStore } from '@reduxjs/toolkit';
import sandboxReducer from './sandboxSlice';
import fileTreeReducer from './fileTreeSlice';
import aiReducer from './aiSlice';
import uiReducer from './uiSlice';
import { aiAbortMiddleware } from './aiSlice';

const store = configureStore({
  reducer: {
    sandbox: sandboxReducer,
    fileTree: fileTreeReducer,
    ai: aiReducer,
    ui: uiReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      // Allow non-serializable values in ai thunk args (AbortController)
      serializableCheck: {
        ignoredActions: ['ai/sendMessage/fulfilled', 'ai/sendMessage/rejected'],
        ignoredPaths: ['ai._abortPending'],
      },
    }).concat(aiAbortMiddleware),
});

export default store;
