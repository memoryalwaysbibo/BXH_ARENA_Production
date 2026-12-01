#!/usr/bin/env python3
"""Inventory root package manifests in repaired private PTN ZIPs.
Never install packages, execute JS, access cloud services or disclose manifest
contents. Report fingerprints and dependency declarations only.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import zipfile
import PTN_expansion_package_review as packaging
import PTN_expansion_source_audit as audit

def require(ok,message):
    if not ok:
        raise RuntimeError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def inspect(z):
    members=packaging.safe_members(z)
    require('package.json' in members,'root manifest missing')
    raw=z.read('package.json')
    pkg=json.loads(raw)
    deps=pkg.get('dependencies',{})
    optional=pkg.get('optionalDependencies',{})
    require(isinstance(deps,dict) and isinstance(optional,dict),'invalid dependencies')
    # Do not expose arbitrary URLs, local paths or embedded credentials.
    safe_name=re.compile(r'^(?:@[a-z0-9._-]+/)?[a-z0-9._-]+$')
    exact_version=re.compile(r'^[0-9]+\.[0-9]+\.[0-9]+(?:-[a-zA-Z0-9.-]+)?$')
    declarations={}
    for section,items in (('dependencies',deps),('optionalDependencies',optional)):
        declarations[section]={}
        for name,value in items.items():
            require(isinstance(name,str) and safe_name.fullmatch(name),'unsafe package name')
            require(isinstance(value,str),'invalid dependency declaration')
            declarations[section][name]={'exactVersion':value if exact_version.fullmatch(value) else None,
                                         'requiresReview':not bool(exact_version.fullmatch(value))}
    lock=next((p for p in ('npm-shrinkwrap.json','package-lock.json') if p in members),None)
    return {'packageSha256':sha(raw),'dependencies':declarations,
            'lockfilePresent':lock is not None,'lockfileSha256':sha(z.read(lock)) if lock else None,
            'scriptsPresent':bool(pkg.get('scripts')),
            'dependencyTreeValidated':False}

def self_test():
    with tempfile.TemporaryDirectory() as tmp:
        p=Path(tmp)/'fixture.zip'
        with zipfile.ZipFile(p,'w') as z:
            z.writestr('package.json',json.dumps({'dependencies':{'firebase-admin':'14.4.0',
                       'firebase-functions':'^7.3.2','example':'https://example.invalid/private'}}))
        with zipfile.ZipFile(p) as z:
            r=inspect(z)
        assert r['dependencies']['dependencies']['firebase-admin']['exactVersion']=='14.4.0'
        assert r['dependencies']['dependencies']['firebase-functions']['requiresReview']
        assert r['dependencies']['dependencies']['example']['exactVersion'] is None
        assert 'https://' not in json.dumps(r)
        assert not r['lockfilePresent']
    print('Dependency inventory and disclosure guard assertions passed')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test',action='store_true')
    p.add_argument('--package-dir',type=Path)
    p.add_argument('--output',type=Path)
    a=p.parse_args()
    os.umask(0o077)
    if a.self_test:
        self_test()
        return
    require(a.package_dir and a.output,'package directory and output required')
    m=json.loads((a.package_dir/'manifest.json').read_text())
    require(m.get('status')=='PRIVATE_ZIP_CANDIDATES_NOT_DEPLOYABLE'
            and m.get('productionWrites')==0
            and m.get('familyWriterRepair',{}).get('status')=='EXACT_BLOCK_REPAIR_NOT_RUNTIME_VALIDATED'
            and set(m['functions'])==set(audit.TARGETS),'unexpected repaired manifest')
    results={}
    for name,item in m['functions'].items():
        path=a.package_dir/(name+'.review-only.zip')
        require(path.is_file() and not path.is_symlink()
                and sha(path.read_bytes())==item['candidateArchiveSha256'],'archive hash mismatch: '+name)
        with zipfile.ZipFile(path) as z:
            results[name]=inspect(z)
    with a.output.open('x') as f:
        json.dump({'status':'DEPENDENCY_INVENTORY_ONLY_NOT_DEPLOYABLE','productionWrites':0,
                   'functions':results,'runtimeValidated':False},f,indent=2)
    print('Dependency inventory:',a.output)
if __name__=='__main__':
    main()
