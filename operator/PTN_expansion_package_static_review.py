#!/usr/bin/env python3
"""Offline candidate ZIP inventory and static entrypoint/dependency review.

No extraction, package installation, runtime imports, cloud access or deploy.
Static literal CommonJS imports only; dynamic imports remain a runtime gate.
"""
import argparse
import json
import posixpath
import re
from pathlib import Path
import tempfile
import zipfile
import PTN_expansion_package_review as packaging
import PTN_expansion_source_audit as audit
import PTN_expansion_threeway_review as review

def require(ok, message):
    if not ok:
        raise RuntimeError(message)

def inspect(name, z, expected):
    members = packaging.safe_members(z)
    files = {p for p in members if not p.endswith('/')}
    require(len(members) == expected['originalMembers'] + len(expected['addedMembers']),
            'member count mismatch')
    require(set(expected['replacedMembers']+expected['addedMembers']) <= files,
            'overlay members missing')
    manifests = [p for p in files if p.split('/')[-1]=='package.json'
                 and 'node_modules/' not in p]
    require('package.json' in manifests, 'root package.json absent; inspect layout manually')
    pkg = json.loads(z.read('package.json'))
    main = pkg.get('main','index.js')
    require(isinstance(main,str) and main and not main.startswith('/')
            and '..' not in main.split('/'), 'unsafe package entry')
    main = posixpath.normpath(main)
    def resolve(path):
        return next((p for p in (path,path+'.js',path+'.cjs',path+'.mjs',
                                  path+'.json',path+'/index.js',path+'/index.cjs')
                     if p in files),None)
    entry = resolve(main)
    require(entry is not None, 'package entry file missing')
    missing = []
    template_candidates = []
    dynamic = []
    external = set()
    sources = [p for p in sorted(files) if p.endswith(('.js','.cjs','.mjs'))
               and 'node_modules/' not in p]
    for path in sources:
        source = z.read(path).decode('utf-8')
        # Conservative scan: comments/strings can yield false positives.
        for m in re.finditer(r"\brequire\s*\(\s*(['\"])([^'\"]+)\1\s*\)",source):
            spec = m.group(2)
            if spec.startswith('.'):
                dest=posixpath.normpath(posixpath.join(posixpath.dirname(path),spec))
                if resolve(dest) is None:
                    item = {'file':path,'specifier':spec}
                    missing.append(item)
                    # Exact known source transformation template; keep the finding
                    # visible until the actual ZIP and generated writer are reviewed.
                    if (path == 'registration-flow-v2/backend/prepare-family.cjs'
                            and spec == './registration-admission.cjs'
                            and "patch(\x60// Admission only:" in source
                            and "const admit=createAdmission();\n\x60,'');" in source):
                        template_candidates.append(item)
            else:
                external.add(spec)
        for m in re.finditer(r"\brequire\s*\(\s*(?!['\"])",source):
            dynamic.append(path)
            break
    return {'entryFile':entry,'entrypointNameTextPresent':name in z.read(entry).decode('utf-8'),
            'sourceFilesScanned':len(sources),'unresolvedLiteralRelativeRequires':missing,
            'possibleSourceTemplateFindings':template_candidates,
            'externalSpecifiers':sorted(external),'possibleDynamicRequireFiles':sorted(set(dynamic)),
            'runtimeValidated':False}

def self_test():
    with tempfile.TemporaryDirectory() as tmp:
        p=Path(tmp)/'test.zip'
        with zipfile.ZipFile(p,'w') as z:
            z.writestr('package.json','{"main":"index.cjs"}')
            z.writestr('index.cjs',"exports.test = require('./module.cjs');")
            z.writestr('module.cjs','module.exports = 1;')
        with zipfile.ZipFile(p) as z:
            result=inspect('test',z,{'originalMembers':3,'addedMembers':[],'replacedMembers':[]})
            assert result['entryFile']=='index.cjs'
            assert not result['unresolvedLiteralRelativeRequires']
        with zipfile.ZipFile(p,'a') as z:
            z.writestr('other.cjs',"require('./missing.cjs')")
        with zipfile.ZipFile(p) as z:
            result=inspect('test',z,{'originalMembers':4,'addedMembers':[],'replacedMembers':[]})
            assert result['unresolvedLiteralRelativeRequires']==[{'file':'other.cjs','specifier':'./missing.cjs'}]
    print('Static ZIP entry and dependency review assertions passed')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test',action='store_true')
    p.add_argument('--package-dir',type=Path)
    p.add_argument('--output',type=Path)
    args=p.parse_args()
    if args.self_test:
        self_test()
        return
    require(args.package_dir and args.output,'package directory and output required')
    manifest=json.loads((args.package_dir/'manifest.json').read_text())
    require(manifest.get('status')=='PRIVATE_ZIP_CANDIDATES_NOT_DEPLOYABLE'
            and manifest.get('productionWrites')==0
            and manifest.get('resolvedDecisionCount')==15
            and set(manifest['functions'])==set(audit.TARGETS),'invalid manifest')
    results={}
    for name,expected in manifest['functions'].items():
        path=args.package_dir/(name+'.review-only.zip')
        require(path.is_file() and not path.is_symlink()
                and review.sha(path.read_bytes())==expected['candidateArchiveSha256'],
                'candidate archive hash mismatch: '+name)
        with zipfile.ZipFile(path) as z:
            results[name]=inspect(name,z,expected)
    result={'status':'STATIC_ZIP_REVIEW_ONLY_NOT_DEPLOYABLE','productionWrites':0,
            'verifiedArchives':len(results),'functions':results,'runtimeValidated':False,
            'rollbackValidated':False}
    with args.output.open('x') as f:
        json.dump(result,f,indent=2)
    print('Static candidate review:',args.output)

if __name__=='__main__':
    main()
