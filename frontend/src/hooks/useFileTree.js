import { useState, useCallback } from 'react';
import { listFiles, readFiles, updateFiles, writeFiles } from '../api/sandboxApi';

/**
 * Manages file tree state and file open/read/save operations.
 */
export function useFileTree(agentUrl) {
  const [files, setFiles] = useState([]);
  const [openTabs, setOpenTabs] = useState([]);
  const [activeFile, setActiveFile] = useState(null);
  const [fileContents, setFileContents] = useState({});
  const [loadingFile, setLoadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [treeLoading, setTreeLoading] = useState(false);

  // Build a nested tree from flat file list
  const buildTree = (flatFiles) => {
    const root = { name: '/', children: {}, isDir: true };

    flatFiles.forEach(filePath => {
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
  };

  // Fetch file list from agent
  const fetchFileList = async () => {

    if (!agentUrl) return;
    setTreeLoading(true);
    try {
      const data = await listFiles(agentUrl);
      console.log(data)
      setFiles(data.files || []);
    } catch (err) {
      console.error('Failed to list files:', err);
    } finally {
      setTreeLoading(false);
    }
  };

  // Open a file in the editor
  const openFile = async (filePath) => {
    if (!agentUrl) return;

    // Add to tabs if not already there
    setOpenTabs(prev => {
      if (prev.includes(filePath)) return prev;
      return [...prev, filePath];
    });
    setActiveFile(filePath);

    // Fetch content if not cached
    if (fileContents[filePath] !== undefined) return;

    setLoadingFile(true);
    try {
      // Strip leading slash for the query
      const queryPath = filePath.replace(/^\//, '');
      const data = await readFiles(agentUrl, [queryPath]);
      const fileData = data.files?.[0];
      if (fileData) {
        setFileContents(prev => ({ ...prev, [filePath]: fileData.content }));
      }
    } catch (err) {
      console.error('Failed to read file:', err);
    } finally {
      setLoadingFile(false);
    }
  };

  // Update content in state (local change)
  const updateContent = (filePath, content) => {
    setFileContents(prev => ({ ...prev, [filePath]: content }));
  };

  // Save current file to sandbox
  const saveFile = async (filePath) => {
    if (!agentUrl || fileContents[filePath] === undefined) return;
    setSaving(true);
    try {
      const cleanPath = filePath.replace(/^\//, '');
      await updateFiles(agentUrl, [{ file: cleanPath, content: fileContents[filePath] }]);
    } catch (err) {
      console.error('Failed to save file:', err);
    } finally {
      setSaving(false);
    }
  };

  // Create a new file
  const createFile = async (filePath, content = '') => {
    if (!agentUrl) return;
    try {
      await writeFiles(agentUrl, [{ file: filePath, content }]);
      await fetchFileList();
      await openFile(filePath);
    } catch (err) {
      console.error('Failed to create file:', err);
    }
  };

  // Close a tab
  const closeTab = (filePath) => {
    setOpenTabs(prev => {
      const newTabs = prev.filter(t => t !== filePath);
      if (activeFile === filePath) {
        setActiveFile(newTabs[newTabs.length - 1] || null);
      }
      return newTabs;
    });
  };

  const tree = buildTree(files);

  return {
    files,
    tree,
    openTabs,
    activeFile,
    fileContents,
    loadingFile,
    saving,
    treeLoading,
    fetchFileList,
    openFile,
    updateContent,
    saveFile,
    createFile,
    closeTab,
    setActiveFile,
  };
}
