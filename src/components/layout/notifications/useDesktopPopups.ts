import { useEffect, useState } from 'react';
import { desktopState, setDesktop, type DesktopState } from '../../../lib/notifications/desktopPopups';

/**
 * Spec 0031, AC-17: the desktop pop up switch's state for this browser. It is read again when
 * the window regains focus, so allowing VRMS in the browser's site settings shows at once.
 */
export function useDesktopPopups() {
  const [state, setState] = useState<DesktopState>(desktopState);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const reread = () => setState(desktopState());
    window.addEventListener('focus', reread);
    return () => window.removeEventListener('focus', reread);
  }, []);

  const toggle = (on: boolean) => {
    setAsking(true);
    setDesktop(on)
      .then(setState)
      .catch(() => setState(desktopState()))
      .finally(() => setAsking(false));
  };

  return { state, asking, toggle };
}
