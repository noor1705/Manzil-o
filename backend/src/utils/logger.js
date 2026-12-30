const LOG_LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const currentLevel = process.env.LOG_LEVEL
  ? LOG_LEVELS[process.env.LOG_LEVEL] ?? 2
  : process.env.NODE_ENV === 'production' ? 1 : 2;

function format(level, agent, message, data) {
  const ts = new Date().toISOString();
  const dataStr = data ? ' ' + JSON.stringify(data) : '';
  return `[${ts}] [${level.toUpperCase()}] [${agent}] ${message}${dataStr}`;
}

const logger = {
  error: (agent, message, data) => {
    if (currentLevel >= 0) console.error(format('error', agent, message, data));
  },
  warn: (agent, message, data) => {
    if (currentLevel >= 1) console.warn(format('warn', agent, message, data));
  },
  info: (agent, message, data) => {
    if (currentLevel >= 2) console.info(format('info', agent, message, data));
  },
  debug: (agent, message, data) => {
    if (currentLevel >= 3) console.debug(format('debug', agent, message, data));
  },
};

module.exports = logger;
