type LogSeverity = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

export interface StructuredLogPayload {
  module: string;
  severity: LogSeverity;
  message: string;
  metadata?: Record<string, unknown>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  timestamp?: string;
}

export function logTelemetry(
  module: string,
  severity: LogSeverity,
  message: string,
  metadata?: Record<string, unknown>,
  err?: unknown
): void {
  const timestamp = new Date().toISOString();
  const logPayload: StructuredLogPayload = {
    module,
    severity,
    message,
    metadata,
    timestamp,
  };

  if (err instanceof Error) {
    logPayload.error = {
      name: err.name,
      message: err.message,
      stack: err.stack,
    };
  } else if (err !== undefined) {
    logPayload.metadata = {
      ...metadata,
      rawError: String(err),
    };
  }

  const prefix = `[SmartEdu][${module}][${severity}]`;
  const serialized = JSON.stringify(logPayload);

  if (severity === 'ERROR') {
    console.error(`${prefix} ${message} :: ${serialized}`);
  } else if (severity === 'WARN') {
    console.warn(`${prefix} ${message} :: ${serialized}`);
  } else {
    console.log(`${prefix} ${message} :: ${serialized}`);
  }
}
