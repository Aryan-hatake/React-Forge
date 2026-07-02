import { useState, useEffect, useCallback } from 'react';
import { startSandbox } from '../api/sandboxApi';

/**
 * Manages sandbox lifecycle: starting the container and tracking state.
 */
export function useSandbox() {
  const [sandboxId, setSandboxId] = useState(null);
  const [agentUrl, setAgentUrl] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const initSandbox = async () => {
    setLoading(true); 
    setError(null);
    try {
      const data = await startSandbox();

      setSandboxId(data.sandboxId);
      setAgentUrl(data.agentUrl);
      setPreviewUrl(data.previewUrl);
    } catch (err) {
      setError(err.message || 'Failed to start sandbox');
    } finally {
      setLoading(false);
    }
  };


  return { sandboxId, agentUrl, previewUrl, loading, error, retry: initSandbox };
}
