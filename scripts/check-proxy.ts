import assert from 'node:assert/strict';
import { pathAndQuery, proxySupabase, targetFromPath, writeProxyResult } from '../server/supabaseProxy.ts';

process.env.VITE_SUPABASE_URL = 'https://exampleproject.supabase.co';

const stripped = pathAndQuery('/auth/v1/token?grant_type=password');
assert.equal(stripped, '/auth/v1/token?grant_type=password');
const token = pathAndQuery('/api/supabase/auth/v1/token?grant_type=password');
assert.equal(token, '/auth/v1/token?grant_type=password');
assert.equal(targetFromPath(token ?? '')?.href, 'https://exampleproject.supabase.co/auth/v1/token?grant_type=password');

const tasks = pathAndQuery('/auth/v1/../rest/v1/tasks');
assert.equal(tasks, null);

const queried = pathAndQuery('/api/supabase?path=%2Fauth%2Fv1%2Ftoken%3Fgrant_type%3Dpassword');
assert.equal(queried, '/auth/v1/token?grant_type=password');
assert.equal(targetFromPath(queried ?? '')?.href, 'https://exampleproject.supabase.co/auth/v1/token?grant_type=password');

const joined = pathAndQuery('/?select=*', ['rest', 'v1', 'tasks']);
assert.equal(joined, '/rest/v1/tasks?select=*');
assert.equal(targetFromPath(joined ?? '')?.href, 'https://exampleproject.supabase.co/rest/v1/tasks?select=*');

assert.equal(targetFromPath('/auth/v1/admin/users'), null);
assert.equal(targetFromPath('https://evil.example/auth/v1/token'), null);
const blocked = await proxySupabase({
  method: 'GET',
  pathAndQuery: '/auth/v1/admin/users',
  headers: new Headers(),
});
assert.equal(blocked.status, 404);

delete process.env.VITE_SUPABASE_URL;
assert.equal(targetFromPath('/auth/v1/token'), null);

const recorded: { statusCode: number; body: string } = { statusCode: 0, body: 'unset' };
writeProxyResult(
  {
    set statusCode(value: number) {
      recorded.statusCode = value;
    },
    setHeader() {},
    end(body?: string) {
      recorded.body = body ?? '';
    },
  },
  { status: 201, headers: [], body: Buffer.alloc(0) },
);
assert.equal(recorded.statusCode, 201);
assert.equal(recorded.body, '');

console.log('proxy path checks passed');
