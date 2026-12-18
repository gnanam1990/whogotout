import type { ReactNode } from 'react';
import { LogoMark } from './components/Icons';
import { ReportScreen } from './components/ReportScreen';
import { StartScreen } from './components/StartScreen';
import { useBrowserLocation } from './lib/router';

function AttributionFooter() {
  return (
    <footer className="attribution-footer">
      <div className="footer-inner">
        <span>WhoGotOut is evidence analytics, not financial advice.</span>
        <span>CoinGecko attribution is displayed wherever live market data is used; this public rehearsal uses synthetic fixture data.</span>
      </div>
    </footer>
  );
}

export function App() {
  const { path, navigate } = useBrowserLocation();
  const shareMatch = path.match(/^\/reports\/([^/]+)\/share\/?$/);
  const reportMatch = path.match(/^\/reports\/([^/]+)\/?$/);

  let content: ReactNode;
  if (shareMatch?.[1]) {
    content = <ReportScreen reportId={decodeURIComponent(shareMatch[1])} share navigate={navigate} />;
  } else if (reportMatch?.[1]) {
    content = <ReportScreen reportId={decodeURIComponent(reportMatch[1])} share={false} navigate={navigate} />;
  } else {
    content = <StartScreen navigate={navigate} />;
  }

  return (
    <>
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="site-header">
        <div className="header-inner">
          <button type="button" className="brand-button" onClick={() => navigate('/')} aria-label="WhoGotOut home">
            <LogoMark />
            <span className="brand-name">WhoGotOut?</span>
          </button>
          <span className="header-tag">Exact outcomes. No hero worship.</span>
        </div>
      </header>
      <div id="content" className="page">
        {content}
      </div>
      <AttributionFooter />
    </>
  );
}
