import React, { useRef, useEffect, useCallback } from 'react';
import MonacoEditor from '@monaco-editor/react';

const LANGUAGE_MAP = {
  jsx: 'javascript',
  tsx: 'typescript',
  js: 'javascript',
  ts: 'typescript',
  css: 'css',
  html: 'html',
  json: 'json',
  md: 'markdown',
  yaml: 'yaml',
  yml: 'yaml',
  sh: 'shell',
  dockerfile: 'dockerfile',
  svg: 'xml',
};

function getLanguage(filePath) {
  const filename = filePath?.split('/').pop()?.toLowerCase() || '';
  if (filename === 'dockerfile') return 'dockerfile';
  const ext = filename.split('.').pop();
  return LANGUAGE_MAP[ext] || 'plaintext';
}

export default function Editor({ activeFile, content, loadingFile, saving, onContentChange, onSave }) {
  const editorRef = useRef(null);

  const handleEditorDidMount = useCallback((editor, monaco) => {
    editorRef.current = editor;

    // Configure Monaco theme
    monaco.editor.defineTheme('reactforge-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '3b4a40', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'b1c5ff' },
        { token: 'string', foreground: 'ffe173' },
        { token: 'number', foreground: 'ffb4ab' },
        { token: 'type', foreground: '1de296' },
        { token: 'function', foreground: '4fffb0' },
        { token: 'variable', foreground: 'dce5dc' },
        { token: 'tag', foreground: '1de296' },
        { token: 'attribute.name', foreground: 'b1c5ff' },
        { token: 'attribute.value', foreground: 'ffe173' },
      ],
      colors: {
        'editor.background': '#08100b',
        'editor.foreground': '#dce5dc',
        'editor.lineHighlightBackground': '#19211c',
        'editor.selectionBackground': '#1de29640',
        'editorLineNumber.foreground': '#3b4a40',
        'editorLineNumber.activeForeground': '#bacbbe',
        'editorCursor.foreground': '#1de296',
        'editorIndentGuide.background': '#3b4a4050',
        'editorIndentGuide.activeBackground': '#3b4a40',
        'editor.findMatchBackground': '#1de29620',
        'editor.findMatchHighlightBackground': '#1de29610',
        'scrollbarSlider.background': '#3b4a4060',
        'scrollbarSlider.hoverBackground': '#3b4a40',
        'scrollbarSlider.activeBackground': '#1de29680',
      },
    });
    monaco.editor.setTheme('reactforge-dark');

    // Ctrl+S to save
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      onSave?.();
    });
  }, [onSave]);

  const handleChange = useCallback((value) => {
    onContentChange?.(activeFile, value || '');
  }, [activeFile, onContentChange]);

  if (!activeFile) {
    return (
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--color-surface-lowest)',
        color: 'var(--color-on-surface-variant)',
        gap: '12px',
      }}>
        <span className="material-symbols-outlined" style={{
          fontSize: '48px',
          color: 'var(--color-outline-variant)',
          fontVariationSettings: "'FILL' 0",
        }}>code</span>
        <p style={{ fontSize: '13px', opacity: 0.6 }}>Open a file from the explorer to start editing</p>
      </div>
    );
  }

  if (loadingFile) {
    return (
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--color-surface-lowest)',
        gap: '8px',
        color: 'var(--color-on-surface-variant)',
      }}>
        <span className="material-symbols-outlined spin-slow" style={{ fontSize: '20px', color: 'var(--color-primary-fixed)' }}>
          refresh
        </span>
        <span style={{ fontSize: '12px' }}>Loading file...</span>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
      {/* Save indicator */}
      {saving && (
        <div style={{
          position: 'absolute',
          top: '8px',
          right: '16px',
          zIndex: 10,
          backgroundColor: 'var(--color-surface-container)',
          border: '1px solid var(--color-outline-variant)',
          borderRadius: '6px',
          padding: '4px 10px',
          fontSize: '11px',
          color: 'var(--color-primary-fixed)',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}>
          <span className="material-symbols-outlined spin-slow" style={{ fontSize: '14px' }}>sync</span>
          Saving...
        </div>
      )}

      <MonacoEditor
        height="100%"
        language={getLanguage(activeFile)}
        value={content || ''}
        theme="reactforge-dark"
        onMount={handleEditorDidMount}
        onChange={handleChange}
        options={{
          fontSize: 13,
          fontFamily: "'JetBrains Mono', monospace",
          fontLigatures: true,
          lineNumbers: 'on',
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          wordWrap: 'on',
          automaticLayout: true,
          tabSize: 2,
          insertSpaces: true,
          smoothScrolling: true,
          cursorBlinking: 'smooth',
          cursorSmoothCaretAnimation: 'on',
          renderLineHighlight: 'line',
          bracketPairColorization: { enabled: true },
          guides: { bracketPairs: true, indentation: true },
          padding: { top: 16, bottom: 16 },
          overviewRulerLanes: 0,
          hideCursorInOverviewRuler: true,
          scrollbar: {
            vertical: 'auto',
            horizontal: 'auto',
            verticalScrollbarSize: 4,
            horizontalScrollbarSize: 4,
          },
          suggest: {
            showMethods: true,
            showFunctions: true,
            showConstructors: true,
            showFields: true,
            showVariables: true,
            showClasses: true,
            showModules: true,
            showProperties: true,
            showKeywords: true,
            showSnippets: true,
          },
        }}
      />
    </div>
  );
}
