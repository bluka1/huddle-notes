// Runs a worker script in a separate Node process, sends it one input
// message and resolves with its one reply. Rejects if the worker crashes,
// exits without replying, or exceeds the timeout.
const path = require('path');
const { fork } = require('child_process');

function runChild(script, input, { timeoutMs = 0 } = {}) {
  return new Promise((resolve, reject) => {
    const child = fork(path.join(__dirname, script), [], { stdio: 'inherit' });
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (child.exitCode === null) child.kill();
      fn(value);
    };
    const timer = timeoutMs ? setTimeout(() => finish(reject, new Error(`${script} timed out`)), timeoutMs) : null;

    child.on('message', (msg) => finish(resolve, msg));
    child.on('error', (err) => finish(reject, err));
    child.on('exit', (code, signal) => finish(reject, new Error(`${script} exited (${signal || code}) without a result`)));
    child.send(input);
  });
}

module.exports = { runChild };
