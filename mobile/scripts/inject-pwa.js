const fs = require('node:fs');
const path = require('node:path');

const indexPath = path.resolve(__dirname, '../dist-web/index.html');
if (!fs.existsSync(indexPath)) {
  console.error('[inject-pwa] dist-web/index.html not found');
  process.exit(1);
}

let html = fs.readFileSync(indexPath, 'utf8');

if (!html.includes('rel="manifest"')) {
  const pwaHeadTags = `
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Value Radar" />
    <meta name="description" content="Maçkolik tarzı fikstür ile İddaa ve Avrupa bahis oranlarını karşılaştırıp değerli (+EV) fırsatları yakalayın." />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.json" />
    <style id="value-radar-pwa-style">
      html, body, #root {
        background-color: #070B14;
        color: #F3F6FC;
        overscroll-behavior-y: none;
        -webkit-tap-highlight-color: transparent;
      }
      @media (min-width: 768px) {
        body {
          display: flex;
          justify-content: center;
          background: radial-gradient(circle at top, #0E172A 0%, #05080F 70%);
        }
        #root {
          width: 100%;
          max-width: 480px;
          box-shadow: 0 0 60px rgba(0, 0, 0, 0.72);
          border-left: 1px solid #1F2B42;
          border-right: 1px solid #1F2B42;
        }
      }
    </style>
`;

  html = html.replace('<html lang="en">', '<html lang="tr">');
  html = html.replace(
    'content="width=device-width, initial-scale=1, shrink-to-fit=no"',
    'content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"'
  );
  html = html.replace('</head>', `${pwaHeadTags}</head>`);
}

if (!html.includes("serviceWorker.register('/sw.js')")) {
  const swScript = `
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
          navigator.serviceWorker.register('/sw.js').catch(function () {});
        });
      }
    </script>
`;
  html = html.replace('</body>', `${swScript}</body>`);
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('[inject-pwa] injected iOS PWA tags & Service Worker into dist-web/index.html');
