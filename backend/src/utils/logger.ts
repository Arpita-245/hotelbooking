import { env } from '../config/env';

type LogLevel = 'info' | 'warn' | 'error';

function writeLog(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  if (level === 'info' && env.NODE_ENV === 'test') {
    return;
  }

  const entry = JSON.stringify({
    level,
    time: new Date().toISOString(),
    message,
    ...(meta ?? {}),
  });

  if (level === 'error') {
    console.error(entry);
  } else if (level === 'warn') {
    console.warn(entry);
  } else {
    console.log(entry);
  }
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => writeLog('info', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => writeLog('warn', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => writeLog('error', message, meta),
};
