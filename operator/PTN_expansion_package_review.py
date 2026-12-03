#!/usr/bin/env python3
"""Generate private, NON-DEPLOYABLE source ZIP candidates for isolated review.

Never deploy or change cloud data. Preserve original archive members and
metadata, apply only hash-verified overlays, reject unsafe archive paths.
No runtime imports or execution of archived code. The output is not a
release authorization or a rollback rehearsal.
"""
import argparse
import copy
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import tempfile
import zipfile

import PTN_expansion_source_audit as audit
import PTN_expansion_threeway_review as review
import PTN_expansion_conflict_resolution as resolution
import PTN_expansion_overlay_plan as overlay

NEW_SIBLINGS = {
    'registrationRosterQueueV2': {
        audit.ROOM+'ticket-expansion.cjs': audit.ROOM+'bindings.cjs'},
    'commerceService': {'room-expansion-pricing.cjs': 'service.cjs'},
}


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def safe_members(z):
    names = set()
    files = set()
    for info in z.infolist():
        name = info.filename
        p = PurePosixPath(name)
        require(name and not name.startswith('/') and '\\' not in name
                and not re.search(r'[\x00-\x1f\x7f]', name)
                and not re.match(r'^[A-Za-z]:', name)
                and all(part not in ('', '.', '..') for part in name.rstrip('/').split('/'))
                and not p.is_absolute(), 'unsafe ZIP member')
        require(name not in names and not (info.flag_bits & 1),
                'duplicate or encrypted ZIP member')
        mode = stat.S_IFMT(info.external_attr >> 16)
        require(mode in (0, stat.S_IFREG, stat.S_IFDIR)
                and (mode != stat.S_IFDIR or info.is_dir())
                and (mode != stat.S_IFREG or not info.is_dir()), 'unsupported ZIP member type')
        names.add(name)
        if not info.is_dir():
            files.add(name)
    for name in names:
        parts = name.rstrip('/').split('/')
        require(not any('/'.join(parts[:i]) in files for i in range(1,len(parts))),
                'file/directory collision')
        require(not (name.endswith('/') and name.rstrip('/') in files),
                'file/directory collision')
    require(z.testzip() is None, 'ZIP CRC failure')
    return names


def locate(z, path):
    matches = [n for n in z.namelist() if 'node_modules/' not in n
               and (n == path or n.endswith('/'+path))]
    require(len(matches) <= 1, 'ambiguous source member: '+path)
    return matches[0] if matches else None


def package(name, z, plan, review_dir, destination):
    original = safe_members(z)
    replacements = {}
    additions = {}
    for path, item in plan['overlays'].items():
        require(path in audit.TARGETS[name], 'unexpected overlay path')
        candidate = review_dir/name/path
        require(candidate.is_file() and not candidate.is_symlink(), 'missing overlay')
        data = candidate.read_bytes()
        require(review.sha(data) == item['candidateSha256'], 'overlay hash mismatch')
        current = locate(z,path)
        if item['liveSha256'] is not None:
            require(current is not None and review.sha(z.read(current)) == item['liveSha256'],
                    'original member drift')
            require(current not in replacements, 'duplicate replacement')
            replacements[current] = data
        else:
            require(current is None, 'new module already exists')
            sibling = NEW_SIBLINGS.get(name,{}).get(path)
            require(sibling is not None, 'new module layout not approved')
            anchor = locate(z,sibling)
            require(anchor is not None, 'new module sibling missing')
            new_name = anchor[:-len(sibling)] + path
            require(new_name not in original and new_name not in additions,
                    'new module collision')
            additions[new_name] = data
    require(not (set(replacements) & set(additions)), 'overlay collision')
    if name in resolution.TARGETS:
        for path in resolution.expected(name):
            current = locate(z,path)
            require(current not in replacements and locate(z,path) not in additions,
                    'conflict-preserved path modified')
    with zipfile.ZipFile(destination,'x',compression=zipfile.ZIP_DEFLATED) as out:
        out.comment = z.comment
        for info in z.infolist():
            data = replacements.get(info.filename)
            if data is None:
                data = z.read(info)
            out.writestr(copy.copy(info),data)
        for filename,data in additions.items():
            info = zipfile.ZipInfo(filename)
            info.create_system = 3
            info.external_attr = (stat.S_IFREG | 0o644) << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            out.writestr(info,data)
    with zipfile.ZipFile(destination) as out:
        require(safe_members(out) == original | set(additions),'candidate member set mismatch')
        require(out.comment == z.comment,'archive comment changed')
        for info in z.infolist():
            actual = out.getinfo(info.filename)
            require(actual.external_attr == info.external_attr
                    and actual.date_time == info.date_time
                    and actual.compress_type == info.compress_type
                    and actual.comment == info.comment, 'member metadata changed')
            expected = replacements.get(info.filename)
            if expected is None:
                expected = z.read(info)
            require(review.sha(out.read(actual)) == review.sha(expected),
                    'candidate content mismatch')
        for filename,data in additions.items():
            require(review.sha(out.read(filename)) == review.sha(data),'new module mismatch')
    return {'originalMembers':len(original),'replacedMembers':sorted(replacements),
            'addedMembers':sorted(additions),
            'unchangedMembers':len(original)-len(replacements),
            'candidateArchiveSha256':review.sha(destination.read_bytes())}


def self_test():
    from unittest.mock import patch
    name = 'commerceService'
    old = b'old service'
    new = b'patched service'
    addition = b'new pricing module'
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        target = root/name
        target.mkdir()
        (target/'service.cjs').write_bytes(new)
        (target/'room-expansion-pricing.cjs').write_bytes(addition)
        plan = {'overlays':{
            'service.cjs':{'liveSha256':review.sha(old),'candidateSha256':review.sha(new)},
            'room-expansion-pricing.cjs':{'liveSha256':None,'candidateSha256':review.sha(addition)}}}
        def archive(extra=None):
            buf=io.BytesIO()
            with zipfile.ZipFile(buf,'w') as z:
                z.writestr('source/service.cjs',old)
                z.writestr('source/package.json',b'{}')
                z.writestr('source/index.js',b'untouched')
                if extra:
                    z.writestr(extra,b'unsafe')
            return buf
        with zipfile.ZipFile(archive()) as z:
            result=package(name,z,plan,root,root/'candidate.zip')
            assert result['unchangedMembers']==2
            assert result['replacedMembers']==['source/service.cjs']
            assert result['addedMembers']==['source/room-expansion-pricing.cjs']
        with zipfile.ZipFile(root/'candidate.zip') as z:
            assert z.read('source/index.js')==b'untouched'
            assert z.read('source/service.cjs')==new
        for n,bad in enumerate(('../escape','/absolute','source/../escape','source/service.cjs/child')):
            with zipfile.ZipFile(archive(bad)) as z:
                try:
                    package(name,z,plan,root,root/('bad'+str(n)+'.zip'))
                except RuntimeError:
                    pass
                else:
                    raise AssertionError('unsafe archive accepted')
        (target/'service.cjs').write_bytes(b'tampered')
        with zipfile.ZipFile(archive()) as z:
            try:
                package(name,z,plan,root,root/'tampered.zip')
            except RuntimeError:
                pass
            else:
                raise AssertionError('tampered candidate accepted')
    print('ZIP overlay, preservation, new module layout and rejection tests passed')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test',action='store_true')
    p.add_argument('--report',type=Path)
    p.add_argument('--decisions',type=Path)
    p.add_argument('--output-dir',type=Path)
    args=p.parse_args()
    os.umask(0o077)
    if args.self_test:
        self_test()
        return
    require(args.report and args.decisions and args.output_dir,'required input/output paths')
    require(not args.output_dir.exists(),'output directory already exists')
    report=json.loads(args.report.read_text())
    decisions=json.loads(args.decisions.read_text())
    inventory=json.loads(Path(report['rollbackSourceInventory']).read_text())
    review_dir=Path(report['privateReviewDir'])
    plans=overlay.plan(report,decisions,inventory,review_dir)
    initial={name:(x['source']['bucket'],x['source']['object'],str(x['source']['generation']))
             for name,x in plans.items()}
    rows={name:{'archiveSha256':x['source']['archiveSha256']} for name,x in plans.items()}
    require(all(audit.binding(name)==src for name,src in initial.items()),'source generation drift')
    args.output_dir.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.ptn-package-',dir=args.output_dir.parent) as tmp:
        staging=Path(tmp)/'review-only'
        staging.mkdir()
        results={}
        for name,z in review.reviewed_archives(initial,rows):
            for path,row in report['functions'][name].items():
                require(review.sha(review.member(z,path))==row['liveSha256'],'source member drift')
            if name in resolution.TARGETS:
                require(resolution.resolve_archive(name,z,report,review_dir)==decisions['functions'][name],
                        'conflict decision drift')
            target=staging/(name+'.review-only.zip')
            results[name]=package(name,z,plans[name],review_dir,target)
        require(set(results)==set(audit.TARGETS),'missing candidate archives')
        require(all(audit.binding(name)==src for name,src in initial.items()),'source changed during packaging')
        manifest={'status':'PRIVATE_ZIP_CANDIDATES_NOT_DEPLOYABLE','productionWrites':0,
                  'resolvedDecisionCount':15,'rollbackValidated':False,'functions':results,
                  'reviewRefs':report['reviewRefs'],
                  'remainingGates':['latest candidate equivalence','entrypoint and runtime dependency review',
                                    'full isolated regression','rollback rehearsal','release authorization']}
        (staging/'manifest.json').write_text(json.dumps(manifest,indent=2))
        require(not args.output_dir.exists(),'output directory collision')
        staging.rename(args.output_dir)
    print('Private review ZIPs and manifest:',args.output_dir)

if __name__=='__main__':
    main()
