const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repositoryToken = '49d8142e4021fa1d62fcb011bb1637fe913d04ea10e4dfa8';
let token = repositoryToken;
if (process.argv[2] === 'smudge') {
  const result = spawnSync('git',['config','--local','--get','kinetic.runtimeToken'],{
    cwd:path.resolve(__dirname,'..'),encoding:'utf8',
  });
  const configured = result.stdout?.trim();
  if (/^[a-f0-9]{48}$/.test(configured || '')) token = configured;
}
const content = fs.readFileSync(0,'utf8');
process.stdout.write(content.replace(/(BRIDGE_TOKEN='|TOKEN = Buffer\.from\(')[a-f0-9]{48}'/g,`$1${token}'`));
