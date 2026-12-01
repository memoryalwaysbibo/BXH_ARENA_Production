#!/usr/bin/env python3
"""Check JS syntax in the actual repaired private archives, without running JS.

Node --check parses source only. No npm install, imports, Firebase access,
function invocation or deploy. Dynamic loading remains a separate gate.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

import PTN_expansion_package_review as packaging
import PTN_expansion_family_writer_review as family
import PTN_expansion_source_audit as audit

WRITER_SHA = '8157dafdb9b2215a0eddabccdd9d3a3c8a95349b5f715503399df097e0bb5f1a'

def require(ok, message):
    if not ok:
        raise RuntimeError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def inspect(z, node):
    names = packaging.safe_members(z)
    results = []
    with tempfile.TemporaryDirectory(prefix='ptn-syntax-') as tmp:
        root = Path(tmp)
        # Copy package.json only to reproduce JS CommonJS/ESM package scope.
        # Do not install dependencies or execute package scripts.
        for name in sorted(names):
            if name.endswith('/') or 'node_modules/' in name:
                continue
            if Path(name).name == 'package.json' or name.endswith(('.js','.cjs','.mjs')):
                dest = root / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(z.read(name))
        env = {'PATH':os.defpath, 'HOME':tmp, 'LANG':'C'}
        for name in sorted(names):
            if 'node_modules/' in name or not name.endswith(('.js','.cjs','.mjs')):
                continue
            try:
                result = subprocess.run([node,'--check',str(root/name)],
                    cwd=root,env=env,stdin=subprocess.DEVNULL,
                    stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=20)
                status = 'pass' if result.returncode == 0 else 'syntax-error'
            except subprocess.TimeoutExpired:
                status = 'timeout'
            results.append({'file':name,'status':status,'sha256':sha(z.read(name))})
    return {'sourceFilesChecked':len(results),
            'failedFiles':[row for row in results if row['status']!='pass'],
            'passedFiles':sum(row['status']=='pass' for row in results)}

def self_test(node):
    with tempfile.TemporaryDirectory() as tmp:
        p = Path(tmp)/'syntax.zip'
        with zipfile.ZipFile(p,'w') as z:
            z.writestr('package.json','{"type":"module"}')
            z.writestr('index.js','export const answer = 42;')
            z.writestr('not-executed.cjs','throw new Error("must never run");')
            z.writestr('bad.cjs','const = ;')
        with zipfile.ZipFile(p) as z:
            out = inspect(z,node)
        assert out['sourceFilesChecked']==3
        assert out['passedFiles']==2
        assert [x['file'] for x in out['failedFiles']]==['bad.cjs']
    print('Syntax-only isolation assertions passed')

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test',action='store_true')
    p.add_argument('--package-dir',type=Path)
    p.add_argument('--output',type=Path)
    a = p.parse_args()
    os.umask(0o077)
    node = shutil.which('node')
    require(node,'Node.js 22 required')
    node = str(Path(node).resolve())
    version = subprocess.check_output([node,'--version'],
                env={'PATH':os.defpath,'HOME':'/nonexistent'},text=True).strip()
    require(version.startswith('v22.'),'Node.js 22 required')
    if a.self_test:
        self_test(node)
        return
    require(a.package_dir and a.output,'package directory and output required')
    m = json.loads((a.package_dir/'manifest.json').read_text())
    require(m.get('status')=='PRIVATE_ZIP_CANDIDATES_NOT_DEPLOYABLE'
            and m.get('productionWrites')==0
            and m.get('resolvedDecisionCount')==15
            and m.get('familyWriterRepair',{}).get('status')=='EXACT_BLOCK_REPAIR_NOT_RUNTIME_VALIDATED'
            and set(m['functions'])==set(audit.TARGETS),'unexpected repaired manifest')
    results = {}
    for name,item in m['functions'].items():
        path = a.package_dir/(name+'.review-only.zip')
        require(path.is_file() and not path.is_symlink()
                and sha(path.read_bytes())==item['candidateArchiveSha256'],
                'archive hash mismatch: '+name)
        with zipfile.ZipFile(path) as z:
            if name in family.NAMES:
                require(sha(z.read(family.WRITER))==WRITER_SHA,'unexpected repaired writer: '+name)
            results[name]=inspect(z,node)
    failures=sum(len(x['failedFiles']) for x in results.values())
    with a.output.open('x') as f:
        json.dump({'status':'SYNTAX_REVIEW_ONLY_NOT_DEPLOYABLE','nodeVersion':version,
                   'productionWrites':0,'verifiedArchives':len(results),
                   'syntaxFailures':failures,'runtimeValidated':False,
                   'rollbackValidated':False,'functions':results},f,indent=2)
    print('Syntax review:',a.output)
    if failures:
        raise SystemExit(1)

if __name__=='__main__':
    main()
