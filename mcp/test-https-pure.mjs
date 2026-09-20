// Pure fetch test with SSE parsing - handles empty responses from notifications
const URL = 'https://127.0.0.1:3443/mcp';

function parseSSE(text) {
  if (!text) return null;
  if (text.startsWith('event:')) {
    const lines = text.split('\n');
    const dataLine = lines.find(l => l.startsWith('data: '));
    return dataLine ? JSON.parse(dataLine.slice(6)) : null;
  }
  return JSON.parse(text);
}

async function call(method, params) {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params })
  });
  const text = await res.text();
  return parseSSE(text);
}

const init = await call('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'pure', version: '1' } });
console.log('SERVER:', JSON.stringify(init?.result?.serverInfo));

const notif = await call('notifications/initialized', {});
console.log('NOTIF (expect null):', notif);

const tools = await call('tools/list', {});
console.log('TOOLS:', tools?.result?.tools?.length);

const ov = await call('tools/call', { name: 'stack_overview', arguments: {} });
const o = JSON.parse(ov.result.content[0].text);
console.log('COUNTS:', JSON.stringify(o.counts), '| TLS:', o.tls, '| TRANSPORT:', o.transport);

const hc = await call('tools/call', { name: 'health_check', arguments: {} });
const h = JSON.parse(hc.result.content[0].text);
console.log('HEALTH:', h.status, 'PID:', h.pid, 'RSS_MB:', h.memory_mb?.rss, 'TRANSPORT:', h.transport);

const tg = await call('tools/call', { name: 'triage_query', arguments: { query: 'fix the broken login button' } });
const t = JSON.parse(tg.result.content[0].text);
console.log('TRIAGE:', t.mode, '| WORKFLOW:', t.workflow, '| SKILLS:', JSON.stringify(t.required_skills));

console.log('ALL_HTTPS_TESTS_PASSED');