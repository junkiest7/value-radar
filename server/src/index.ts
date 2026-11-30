import pino from 'pino';
import { createApp } from './app.js';
import { config } from './config.js';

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
});
