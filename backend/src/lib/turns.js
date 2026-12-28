/**
 * Lets a few requests do heavy work at the same time while the others wait for their turn.
 * Without this, hundreds of farmers opening the app together would fill the server's memory and stop it.
 * If a phone has stopped waiting, its work is skipped.
 */
export function takeTurns(limit) {
  let busy = 0;
  const waiting = [];
  return (handler) => async (req, res) => {
    if (busy < limit) busy += 1;
    else await new Promise((start) => waiting.push(start)); // the one before hands over its place
    try {
      if (!req.socket.destroyed) await handler(req, res);
    } finally {
      const start = waiting.shift();
      if (start) start();
      else busy -= 1;
    }
  };
}
