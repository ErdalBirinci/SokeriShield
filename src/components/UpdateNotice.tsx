import { useEffect, useState } from 'react';
import { Icon } from './Icon';

/**
 * VitePWA runs in `prompt` mode. A waiting worker never takes over mid-check, so
 * a stale page cannot silently change the rules underneath the user.
 */
export function UpdateNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const show = () => setVisible(true);
    window.addEventListener('sokerishield:update-ready', show);
    return () => window.removeEventListener('sokerishield:update-ready', show);
  }, []);

  if (!visible) return null;

  return (
    <div className="update-notice no-print" role="status">
      <div className="update-notice-copy">
        <Icon name="download" size={20} />
        <div>
          <strong>A new SokeriShield version is ready.</strong>
          <span>
            Finish or save your current check, then reload. The old version stays available
            until you reload.
          </span>
        </div>
      </div>
      <div className="update-notice-actions">
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={() => setVisible(false)}
        >
          Not now
        </button>
        <button
          type="button"
          className="btn btn-primary btn-small"
          onClick={() => window.dispatchEvent(new Event('sokerishield:update-apply'))}
        >
          Reload
        </button>
      </div>
    </div>
  );
}
