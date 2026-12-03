#!/usr/bin/env python3
"""Offline Docker loading harness for private, repaired PTN candidate archives.

Requires a pre-provisioned local Node 22 image addressed by image ID and a
trusted, separately prepared dependency tree for each function. Never pulls
images, installs packages, invokes handlers, uses credentials or deploys.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile
import PTN_expansion_package_review as packaging
import PTN_expansion_source_audit as audit

PROBE = """const path=require('node:path');
(async()=>{
 const name=process.argv[1];
 const pkg=require('/candidate/package.json');
 const file=path.resolve('/candidate',pkg.main||'index.js');
 if(!file.startsWith('/candidate/'))throw Error('entrypoint escapes candidate');
 let mod;
 try{mod=require(file)}catch(e){
   if(e.code!=='ERR_REQUIRE_ESM')throw e;
   mod=await import(require('node:url').pathToFileURL(file).href);
 }
 const fn=mod[name]??mod.default?.[name];
 if(typeof fn!=='function')throw Error('expected export is not a function');
 process.stdout.write('PTN_EXPORT_OK:'+name+'\\n');
 process.exit(0);
})().catch(e=>{process.stderr.write('PTN_LOAD_ERROR:'+String(e.code||e.name)+'\\n');process.exit(1)});
"""
def require(ok,message):
    if not ok:
        raise RuntimeError(message)

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def argv(image,source,deps,name,container_name):
    require(re.fullmatch(r'sha256:[a-f0-9]{64}',image),'local image ID required')
    require(name in audit.TARGETS,'unknown function')
    require(all(',' not in str(p) and ':' not in str(p) for p in (source,deps)),
            'unsupported mount path')
    return ['docker','run','--rm','--name',container_name,'--pull=never',
            '--network=none','--read-only','--cap-drop=ALL',
            '--security-opt=no-new-privileges','--user=65534:65534',
            '--pids-limit=128','--memory=512m','--cpus=1',
            '--tmpfs','/tmp:rw,noexec,nosuid,nodev,size=32m',
            '--mount',f'type=bind,source={source},target=/candidate,readonly',
            '--mount',f'type=bind,source={deps},target=/candidate/node_modules,readonly',
            '--workdir=/candidate','--env=HOME=/tmp','--env=NODE_OPTIONS=',
            '--env=GOOGLE_APPLICATION_CREDENTIALS=/nonexistent',
            '--env=GOOGLE_CLOUD_PROJECT=demo-ptn-offline',
            '--env=GCLOUD_PROJECT=demo-ptn-offline',
            '--env=FIREBASE_CONFIG={"projectId":"demo-ptn-offline"}',
            '--entrypoint=node',image,'-e',PROBE,name]

def self_test():
    cmd=argv('sha256:'+'a'*64,Path('/tmp/source'),Path('/tmp/deps'),
             'commerceService','ptn-fixture')
    for flag in ('--network=none','--read-only','--pull=never','--cap-drop=ALL',
                 '--user=65534:65534','--security-opt=no-new-privileges'):
        assert flag in cmd
    assert '--privileged' not in cmd
    assert cmd.count('--mount')==2
    assert all('readonly' in cmd[i+1] for i,x in enumerate(cmd) if x=='--mount')
    print('Offline container argument assertions passed')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test',action='store_true')
    p.add_argument('--package-dir',type=Path)
    p.add_argument('--deps-dir',type=Path,help='Trusted pre-provisioned per-function node_modules directories')
    p.add_argument('--image-id',help='Pre-provisioned trusted local Node 22 Docker image SHA-256 ID')
    p.add_argument('--output',type=Path)
    a=p.parse_args()
    os.umask(0o077)
    if a.self_test:
        self_test()
        return
    require(a.package_dir and a.deps_dir and a.image_id and a.output,'all input paths and image ID required')
    require(re.fullmatch(r'sha256:[a-f0-9]{64}',a.image_id),'local image ID required')
    m=json.loads((a.package_dir/'manifest.json').read_text())
    require(m.get('status')=='PRIVATE_ZIP_CANDIDATES_NOT_DEPLOYABLE'
            and m.get('productionWrites')==0
            and m.get('familyWriterRepair',{}).get('status')=='EXACT_BLOCK_REPAIR_NOT_RUNTIME_VALIDATED'
            and set(m['functions'])==set(audit.TARGETS),'unexpected manifest')
    # Docker daemon is a trust boundary. Only use a dedicated local trusted
    # daemon and image; never pass host credential directories or Docker socket.
    require(not os.environ.get('DOCKER_HOST'),'remote Docker daemon not allowed')
    require(not os.environ.get('DOCKER_CONTEXT'),'custom Docker context not allowed')
    env={'PATH':os.environ.get('PATH',os.defpath),'HOME':'/nonexistent',
         'DOCKER_HOST':'unix:///var/run/docker.sock','LANG':'C'}
    image=subprocess.run(['docker','image','inspect',a.image_id,'--format={{.Id}}'],
                        env=env,capture_output=True,text=True,check=True,timeout=20)
    require(image.stdout.strip()==a.image_id,'image ID mismatch')
    results={}
    for name,item in m['functions'].items():
        archive=a.package_dir/(name+'.review-only.zip')
        require(archive.is_file() and not archive.is_symlink()
                and sha(archive)==item['candidateArchiveSha256'],'archive hash mismatch: '+name)
        deps=(a.deps_dir/name/'node_modules').resolve()
        require(deps.is_dir() and a.deps_dir.resolve() in deps.parents,'missing trusted dependency tree: '+name)
        with tempfile.TemporaryDirectory(prefix='ptn-load-') as tmp:
            root=Path(tmp)/'source'
            root.mkdir()
            with zipfile.ZipFile(archive) as z:
                packaging.safe_members(z)
                require(not any('node_modules/' in x for x in z.namelist()),
                        'embedded dependency tree must be reviewed separately')
                z.extractall(root)
            (root/'node_modules').mkdir(exist_ok=True)
            # Readable inside the unprivileged container; private parent on host.
            root.chmod(0o755)
            for path in root.rglob('*'):
                path.chmod(0o755 if path.is_dir() else 0o644)
            import uuid
            container_name='ptn-offline-'+uuid.uuid4().hex
            try:
                result=subprocess.run(argv(a.image_id,root,deps,name,container_name),
                     env=env,capture_output=True,text=True,timeout=60)
                passed=result.returncode==0 and ('PTN_EXPORT_OK:'+name) in result.stdout.splitlines()
                results[name]={'exportLoaded':passed,'exitCode':result.returncode}
            except subprocess.TimeoutExpired:
                results[name]={'exportLoaded':False,'status':'timeout'}
            finally:
                subprocess.run(['docker','rm','-f',container_name],env=env,
                    stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=20)
    with a.output.open('x') as f:
        json.dump({'status':'ISOLATED_EXPORT_LOAD_ONLY_NOT_DEPLOYABLE',
                   'productionWrites':0,'imageId':a.image_id,'functions':results,
                   'handlerInvocationValidated':False,'rollbackValidated':False},f,indent=2)
    print('Isolated export review:',a.output)
    if not all(x['exportLoaded'] for x in results.values()):
        raise SystemExit(1)
if __name__=='__main__':
    main()
