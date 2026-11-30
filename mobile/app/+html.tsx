import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="tr">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
        />

        <title>Value Radar — İddaa vs Avrupa Değerli Oranlar</title>
        <meta
          name="description"
          content="Maçkolik tarzı fikstür ile İddaa ve Avrupa bahis oranlarını karşılaştırıp değerli (+EV) fırsatları yakalayın."
        />
        <meta name="theme-color" content="#070B14" />

        {/* iOS Safari Standalone PWA Meta Etiketleri */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Value Radar" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />

        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body, #root {
                background-color: #070B14;
                color: #F3F6FC;
                height: 100%;
                margin: 0;
                padding: 0;
                overscroll-behavior-y: none;
                -webkit-tap-highlight-color: transparent;
              }
              /* Masaustunde telefon gorunumu ortali ve sik dursun */
              @media (min-width: 768px) {
                body {
                  display: flex;
                  justify-content: center;
                  background: radial-gradient(circle at top, #0E172A 0%, #05080F 70%);
                }
                #root {
                  width: 100%;
                  max-width: 480px;
                  box-shadow: 0 0 60px rgba(0, 0, 0, 0.7);
                  border-left: 1px solid #1F2B42;
                  border-right: 1px solid #1F2B42;
                }
              }
            `,
          }}
        />
      </head>
      <body>
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').catch(function() {});
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
