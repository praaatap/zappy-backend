import winston from 'winston';
import { config } from '../config/environment';

const { combine, timestamp, json, colorize, printf, errors } = winston.format;

// Custom format for local development
const devFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  const traceId = meta.traceId ? ` [trace:${meta.traceId}]` : '';
  const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  return `${timestamp} ${level}${traceId}: ${stack || message}${metaStr}`;
});

export const logger = winston.createLogger({
  level: config.LOG_LEVEL || 'info',
  format: combine(
    errors({ stack: true }),
    timestamp(),
    json()
  ),
  defaultMeta: { service: 'zappy-backend' },
  transports: [
    new winston.transports.Console({
      format: config.NODE_ENV === 'development' 
        ? combine(colorize(), timestamp({ format: 'HH:mm:ss' }), devFormat)
        : combine(timestamp(), json())
    })
  ]
});

// Morgan stream adapter for HTTP logging
export const morganStream = {
  write: (message: string) => {
    logger.info(message.trim());
  }
};
