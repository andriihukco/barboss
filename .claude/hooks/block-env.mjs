// PreToolUse hook: refuse Write/Edit on .env files (.env.example is allowed).
let raw = '';
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  let path = '';
  try { path = JSON.parse(raw).tool_input?.file_path ?? ''; } catch { process.exit(0); }
  const name = path.split(/[\\/]/).pop() ?? '';
  if ((name === '.env' || name.startsWith('.env.')) && name !== '.env.example') {
    process.stderr.write(`Blocked: ${name} holds secrets. Edit it yourself.\n`);
    process.exit(2);
  }
});
