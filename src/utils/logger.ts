import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'app-error-logs';
const MAX_LOGS = 100;

export interface ErrorLog {
  id: string;
  timestamp: string;
  level: 'error' | 'warn' | 'info';
  message: string;
  stack?: string;
  context?: string;
}

async function getLogs(): Promise<ErrorLog[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function saveLog(entry: Omit<ErrorLog, 'id' | 'timestamp'>): Promise<void> {
  try {
    const logs = await getLogs();
    const newEntry: ErrorLog = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const updated = [newEntry, ...logs].slice(0, MAX_LOGS);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Silently fail — logger must not cause more errors
  }
}

export const logger = {
  error(message: string, error?: unknown, context?: string) {
    const stack = error instanceof Error ? error.stack : undefined;
    const fullMessage = error instanceof Error ? `${message}: ${error.message}` : message;
    saveLog({ level: 'error', message: fullMessage, stack, context });
  },

  warn(message: string, context?: string) {
    saveLog({ level: 'warn', message, context });
  },

  info(message: string, context?: string) {
    saveLog({ level: 'info', message, context });
  },

  getLogs,

  async clearLogs(): Promise<void> {
    await AsyncStorage.removeItem(STORAGE_KEY);
  },

  async exportLogs(): Promise<string> {
    const logs = await getLogs();
    return logs
      .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}]${l.context ? ` [${l.context}]` : ''}\n${l.message}${l.stack ? `\n${l.stack}` : ''}`)
      .join('\n\n---\n\n');
  },
};
