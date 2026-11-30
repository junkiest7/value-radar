import pino from 'pino';
import { createApp } from './app.js';
import { config } from './config.js';
import { startBackgroundOddsPolling } from './services/radarService.js';

const logger = pino({
  transport:
    config.nodeEnv === 'development'
      ? { target: 'pino-pretty', options: { colorize: true } }
      : undefined,
});

const app = createApp();

app.listen(config.port, () => {
  logger.info(
    {
      port: config.port,
      hasOddsApiKey: Boolean(config.theOddsApiKey),
      iddaaLiveEnabled: config.iddaaLiveEnabled,
    },
    'Value Radar API sunucusu hazır'
  );

  startBackgroundOddsPolling((err) => {
    logger.warn({ err }, 'Arka plan oran takibi uyarısı');
  });
});
