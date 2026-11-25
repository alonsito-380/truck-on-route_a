// Small terminal prompts for the CLI scripts (no dependencies).
import { createInterface } from 'node:readline/promises';

/** Reads one visible line. */
export async function askLine(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question(question);
  } finally {
    rl.close();
  }
}

/**
 * Reads one line without echoing it (for passwords). Enter ends it, Backspace deletes,
 * Ctrl+C cancels the script.
 */
export function askHidden(question) {
  const { stdin, stdout } = process;
  return new Promise((resolve) => {
    stdout.write(question);
    let value = '';
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    const finish = () => {
      stdin.setRawMode(wasRaw);
      stdin.pause();
      stdin.off('data', onData);
      stdout.write('\n');
    };

    function onData(chunk) {
      for (const char of chunk) {
        if (char === '\u0003') {
          finish();
          process.exit(130);
        } else if (char === '\r' || char === '\n') {
          finish();
          resolve(value);
          return;
        } else if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1);
        } else if (char >= ' ') {
          value += char;
        }
      }
    }
    stdin.on('data', onData);
  });
}
