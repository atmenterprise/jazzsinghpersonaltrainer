import { useEffect, useState } from 'react';
import initialProgrammes from '../data/programs.json';

function orderProgrammes(programmes) {
  const remoteIndex = programmes.findIndex(({ program_id }) => program_id === 'onlinept');
  const healthIndex = programmes.findIndex(({ program_id }) => program_id === 'nutritionpt');
  if (remoteIndex === -1 || healthIndex === -1 || remoteIndex === healthIndex + 1) return programmes;

  const ordered = [...programmes];
  const [remoteCoaching] = ordered.splice(remoteIndex, 1);
  ordered.splice(remoteIndex < healthIndex ? healthIndex : healthIndex + 1, 0, remoteCoaching);
  return ordered;
}

// Keep the static export available; Next deployments refresh from the admin database.
export function useProgrammes() {
  const [programs, setProgrammes] = useState(() => orderProgrammes(initialProgrammes));
  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch('/api/programmes', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error('Programmes unavailable');
        const records = await response.json();
        if (!Array.isArray(records)) throw new Error('Invalid programmes response');
        setProgrammes(orderProgrammes(records));
      } catch (error) {
        if (error.name !== 'AbortError') console.error('Unable to refresh programmes; showing the last available content.');
      }
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => { controller.abort(); window.removeEventListener('focus', refresh); };
  }, []);
  return programs;
}
