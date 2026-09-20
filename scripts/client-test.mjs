import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const c = new Client({ name: 'test', version: '1.0.0' }, { capabilities: {} });
const t = new StreamableHTTPClientTransport(new URL('http://localhost:666/mcp'));
try {
  await c.connect(t);
  const tools = await c.listTools();
  console.log('OK: tools count =', tools.tools.length);
  await c.close();
} catch (e) { console.error('FAIL:', e.message); }
