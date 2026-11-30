#!/usr/bin/env python3
"""Synthetic Docker isolation smoke test; no private archives or cloud credentials."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile
import uuid
import PTN_expansion_isolated_load as harness

FIXTURE = r"""
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const net=require('node:net');
assert.equal(process.getuid(),65534);
assert.equal(process.versions.node.split('.')[0],'22');
assert.equal(process.env.GOOGLE_CLOUD_PROJECT,'demo-ptn-offline');
assert.equal(process.env.GOOGLE_APPLICATION_CREDENTIALS,'/nonexistent');
assert.equal(fs.existsSync('/nonexistent'),false);
assert.equal(fs.existsSync('/var/run/docker.sock'),false);
for(const name of ['GOOGLE_OAUTH_ACCESS_TOKEN','CLOUDSDK_AUTH_ACCESS_TOKEN','FIREBASE_TOKEN','GITHUB_TOKEN','AWS_ACCESS_KEY_ID']){
 assert.equal(process.env[name],undefined);
}
assert.equal(Object.values(os.networkInterfaces()).flat().every(x=>x.internal),true);
for(const target of ['/candidate/write-probe','/candidate/node_modules/write-probe','/write-probe']){
 assert.throws(()=>fs.writeFileSync(target,'blocked'),e=>['EROFS','EACCES','EPERM'].includes(e.code));
}
const status=fs.readFileSync('/proc/self/status','utf8');
assert.match(status,/^CapEff:\s+0+$/m);
assert.match(status,/^NoNewPrivs:\s+1$/m);
fs.writeFileSync('/tmp/probe','ok');
fs.unlinkSync('/tmp/probe');
const socket=net.connect({host:'192.0.2.1',port:443});
const timer=setTimeout(()=>{socket.destroy();throw Error('network rejection not observed');},5000);
socket.once('connect',()=>{clearTimeout(timer);socket.destroy();throw Error('unexpected network access')});
socket.once('error',e=>{
 clearTimeout(timer);
 assert.ok(['ENETUNREACH','EHOSTUNREACH','EACCES','EPERM'].includes(e.code),e.code);
});
module.exports.commerceService=()=>{throw Error('handler must never be called')};
"""
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--image-id',required=True)
    a=p.parse_args()
    env={'PATH':os.environ.get('PATH',os.defpath),'HOME':'/nonexistent',
         'DOCKER_HOST':'unix:///var/run/docker.sock','LANG':'C'}
    with tempfile.TemporaryDirectory(prefix='ptn-smoke-') as tmp:
        root=Path(tmp)/'source';root.mkdir(mode=0o755)
        deps=Path(tmp)/'deps';deps.mkdir(mode=0o755)
        (root/'node_modules').mkdir(mode=0o755)
        (root/'package.json').write_text(json.dumps({'main':'index.cjs'}))
        (root/'index.cjs').write_text(FIXTURE)
        for f in root.iterdir():
            if f.is_file(): f.chmod(0o644)
        name='ptn-smoke-'+uuid.uuid4().hex
        cmd=harness.argv(a.image_id,root,deps,'commerceService',name)
        # The production harness exits immediately after export detection.
        # For this synthetic test allow the network error event to finish.
        i=cmd.index(harness.PROBE)
        cmd[i]=harness.PROBE.replace('process.exit(0);','')
        try:
            result=subprocess.run(cmd,env=env,capture_output=True,text=True,timeout=30)
            if result.returncode!=0 or 'PTN_EXPORT_OK:commerceService' not in result.stdout.splitlines():
                raise RuntimeError('synthetic isolation probe failed: '+str(result.returncode))
            print('Synthetic Docker isolation and export loading passed')
        finally:
            subprocess.run(['docker','rm','-f',name],env=env,
                           stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=20)
if __name__=='__main__':
    main()
