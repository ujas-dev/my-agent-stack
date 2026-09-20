import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
// Simulate 3 IDE clients, each with their own connection
async function makeClient(name) {
  const c = new Client({ name, version: '1.0.0' }, { capabilities: {} });
  const t = new StreamableHTTPClientTransport(new URL('http://localhost:666/mcp'));
  await c.connect(t);
  return { c, t, name };
}
async function call(client, query) {
  try {
    const r = await client.c.callTool({ name: 'auto_orchestrate_execute', arguments: { query } });
    const j = JSON.parse(r.content[0].text);
    return { ok: true, mode: j.plan.mode, skills: j.plan.required_skills.length };
  } catch (e) { return { ok: false, err: e.message, name: e.name }; }
}
(async () => {
  console.log('=== 3 MCP clients, 3 parallel calls each ===');
  const c1 = await makeClient('client-1');
  const c2 = await makeClient('client-2');
  const c3 = await makeClient('client-3');
  const queries = [
    ['Build Python API', 'Build React app', 'Fix Python bug'],
    ['Add Postgres schema', 'Deploy with Docker', 'Write Django blog'],
    ['Test Rust crate', 'Add JWT auth', 'Optimize SQL query']
  ];
  const tasks = [];
  tasks.push(call(c1, queries[0][0]), call(c1, queries[0][1]), call(c1, queries[0][2]));
  tasks.push(call(c2, queries[1][0]), call(c2, queries[1][1]), call(c2, queries[1][2]));
  tasks.push(call(c3, queries[2][0]), call(c3, queries[2][1]), call(c3, queries[2][2]));
  const t0 = Date.now();
  const results = await Promise.all(tasks);
  console.log('Total wall: ' + (Date.now()-t0) + 'ms');
  for (const r of results) {
    console.log('  ', r.ok ? 'OK skills=' + r.skills : 'ERR: ' + r.err + ' (' + r.name + ')');
  }
  const failures = results.filter(r => !r.ok);
  console.log('Failures: ' + failures.length + '/9');
  await Promise.all([c1.c.close(), c2.c.close(), c3.c.close()]);
})();
