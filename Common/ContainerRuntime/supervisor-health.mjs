import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { supervisorStatus } from './startup-status.mjs';

// Use Supervisor's existing local RPC endpoint without starting Python for every probe.
export function supervisorConnection(source) {
  const section = source.match(/^\[supervisorctl\]\s*\n([\s\S]*?)(?=^\[|$(?![\s\S]))/m)?.[1];
  if (!section) throw new Error('Missing Supervisor client configuration');
  const settings = Object.fromEntries(
    [...section.matchAll(/^\s*(serverurl|username|password)\s*=\s*(.*?)\s*$/gm)].map(
      ([, key, value]) => [key, value]
    )
  );
  const url = new URL(settings.serverurl);
  if (url.protocol === 'unix:' && !url.host && url.pathname.startsWith('/')) {
    return { socketPath: url.pathname };
  }
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
    throw new Error('Supervisor health endpoint must use a local socket or HTTP');
  }
  url.pathname = '/RPC2';
  return {
    url,
    auth:
      settings.username === undefined
        ? undefined
        : `${settings.username}:${settings.password ?? ''}`,
  };
}

export function processStatus(service, xml) {
  if (
    !/^\s*<\?xml\b[\s\S]*<methodResponse>/.test(xml) ||
    !/<\/methodResponse>\s*$/.test(xml) ||
    /<fault>/.test(xml)
  ) {
    return 'starting';
  }
  const lines = [];
  for (const [, struct] of xml.matchAll(/<struct>([\s\S]*?)<\/struct>/g)) {
    const fields = Object.fromEntries(
      [
        ...struct.matchAll(
          /<member>\s*<name>(name|group|statename)<\/name>\s*<value><string>([^<]*)<\/string><\/value>\s*<\/member>/g
        ),
      ].map(([, name, value]) => [name, value])
    );
    if (!fields.name || !fields.group || !fields.statename) return 'starting';
    lines.push(`${fields.group}:${fields.name} ${fields.statename}`);
  }
  return supervisorStatus(service, () => lines.join('\n'));
}

export function readProcesses({ url, socketPath, auth }, timeoutMs = 1500) {
  return new Promise((resolve, reject) => {
    const body = '<methodCall><methodName>supervisor.getAllProcessInfo</methodName></methodCall>';
    const options = {
      method: 'POST',
      auth,
      headers: { 'Content-Type': 'text/xml', 'Content-Length': Buffer.byteLength(body) },
    };
    const req = url ? request(url, options) : request({ ...options, socketPath, path: '/RPC2' });
    // A total deadline also covers a stalled/trickling response.
    const deadline = setTimeout(
      () => req.destroy(new Error('Supervisor health timeout')),
      timeoutMs
    );
    req.once('error', reject);
    req.once('close', () => clearTimeout(deadline));
    req.once('response', (res) => {
      if (res.statusCode !== 200) {
        res.destroy();
        reject(new Error('Supervisor health RPC failed'));
        return;
      }
      const chunks = [];
      let bytes = 0;
      res.on('data', (chunk) => {
        bytes += chunk.length;
        if (bytes > 128 * 1024) {
          res.destroy(new Error('Supervisor health response too large'));
          return;
        }
        chunks.push(chunk);
      });
      res.once('error', reject);
      res.once('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });
    req.end(body);
  });
}

export async function supervisorHealth(
  service,
  { config = () => readFileSync('/etc/supervisord.conf', 'utf8'), read = readProcesses } = {}
) {
  if (
    ['tyr', 'forseti'].includes(service.toLowerCase()) &&
    process.env.PANTHEON_DEV_WATCH !== 'true'
  ) {
    return 'ready';
  }
  try {
    return processStatus(service, await read(supervisorConnection(config())));
  } catch {
    return 'starting';
  }
}
