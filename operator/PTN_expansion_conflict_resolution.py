#!/usr/bin/env python3
"""Resolve known PTN review conflicts without changing any deployed source.

Preserve unrelated bindings/room-state handlers in five non-roster archives.
Check complete pinned archive contents for missing referee module references.
Output a private decision manifest only; never a deployment bundle.
"""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import zipfile

PREFIX = 'registration-flow-v2/backend/'
TARGETS = ('registrationQueueV2', 'registrationQueueV2Worker',
           'registrationQueueV2Sweep', 'registrationDrawV2', 'registrationStartV2')
BINDINGS = '69d9d0dfb017fd3638bda2c00a32219240c0cc3634810483d29e7a0f19e9126e'
DRAW_BINDINGS = '8a7009bc5e1d2d2b5c9e7c011f7769748dd5b965abc5ee2f1fa1df973c8ad8c7'
CREATE = '879d65551ac42f9b39f18247abd2cc1ee9cca1055f461f1c2528f341ff26f39d'
PINNED_FRONT = '2a9bdf21344a63945bf7d15966313c3bb92a60d1'

def sha(data):
    return hashlib.sha256(data).hexdigest() if data is not None else None

def require(condition, message):
    if not condition:
        raise RuntimeError(message)

def member(z, path):
    matches = [n for n in z.namelist() if 'node_modules/' not in n
               and (n == path or n.endswith('/' + path))]
    require(len(matches) <= 1, 'ambiguous archive member: ' + path)
    return (matches[0], z.read(matches[0])) if matches else (None, None)

def expected(name):
    return {PREFIX+'bindings.cjs': DRAW_BINDINGS if name == 'registrationDrawV2' else BINDINGS,
            PREFIX+'ticket-room-create.cjs': CREATE,
            PREFIX+'ticket-referee-seat.cjs': None}

def check_uploaded(data):
    require(data['status'] == 'READ_ONLY_CONFLICT_SOURCE' and data['productionWrites'] == 0,
            'invalid uploaded source report')
    require(set(data['functions']) == set(TARGETS), 'unexpected function set')
    for name in TARGETS:
        rows = data['functions'][name]
        require(set(rows) == set(expected(name)), 'unexpected file set: '+name)
        for path, digest in expected(name).items():
            row = rows[path]
            raw = row['content'].encode('utf-8') if row['content'] is not None else None
            require(sha(raw) == row['sha256'] == digest, 'source mismatch: '+name+'/'+path)
            if raw is not None:
                require(b'ticket-referee-seat' not in raw, 'unexpected referee reference')
    return {'verifiedRecords': 15, 'distinctPresentSources': 3,
            'status': 'UPLOADED_CONFLICTS_VERIFIED_ONLY'}

def resolve_archive(name, z, report, review_dir):
    rows = report['functions'][name]
    conflicts = {p for p,v in rows.items() if v['status'] == 'conflict'}
    require(conflicts == set(expected(name)), 'conflict set drift: '+name)
    overlay = {}
    for path, row in rows.items():
        archive_name, raw = member(z, path)
        require(sha(raw) == row['liveSha256'], 'live source drift: '+name+'/'+path)
        if path in conflicts:
            require(sha(raw) == expected(name)[path], 'unknown conflict: '+name+'/'+path)
        elif 'reviewSha256' in row:
            target = review_dir / name / path
            require(target.is_file() and not target.is_symlink(), 'missing review file')
            proposed = target.read_bytes()
            require(sha(proposed) == row['reviewSha256'], 'review hash mismatch')
            if path == PREFIX+'ticket-expansion.cjs':
                # Only the roster callable needs the expansion handler.
                require(raw is None, 'unexpected existing expansion module')
                continue
            require(archive_name is not None, 'unexpected new dependency')
            overlay[archive_name] = proposed
    # Conservative whole-source scan, including prospective replacement bytes.
    # No claim to resolve computed/dynamic module imports.
    for entry in z.namelist():
        if 'node_modules/' in entry or not entry.endswith(('.js','.cjs','.mjs','.ts')):
            continue
        raw = overlay[entry] if entry in overlay else z.read(entry)
        require(b'ticket-referee-seat' not in raw and b'ticket-expansion.cjs' not in raw,
                'dependency requires manual review: '+name+'/'+entry)
    return {path: {'decision': 'preserve-live' if digest else 'preserve-absent-static-scan',
                   'liveSha256': digest}
            for path,digest in expected(name).items()}

def self_test():
    # Check failure on changed or incomplete uploaded evidence without storing live source.
    try:
        check_uploaded({'status':'READ_ONLY_CONFLICT_SOURCE','productionWrites':0,'functions':{}})
    except RuntimeError:
        pass
    else:
        raise AssertionError('incomplete input accepted')
    buf = io.BytesIO()
    with zipfile.ZipFile(buf,'w') as z:
        z.writestr('backend/a.cjs', b'original')
    with zipfile.ZipFile(buf) as z:
        assert member(z,'backend/a.cjs')[1] == b'original'
        assert member(z,'backend/missing.cjs') == (None,None)
    # Synthetic full-source archive: exercise all conflict decisions, overlay
    # integrity, and failure on a previously absent dependency.
    import tempfile
    from unittest.mock import patch
    name = 'registrationQueueV2'
    files = {PREFIX+'bindings.cjs': b'bindings',
             PREFIX+'ticket-room-create.cjs': b'room',
             PREFIX+'ticket-referee-seat.cjs': None}
    digests = {p: sha(v) for p,v in files.items()}
    rows = {p: {'status':'conflict','liveSha256':d}
            for p,d in digests.items()}
    lifecycle = PREFIX+'lifecycle.cjs'
    rows[lifecycle] = {'status':'merged-review','liveSha256':sha(b'old'),
                       'reviewSha256':sha(b'new')}
    review = {'functions':{name:rows}}
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        target = root / name / lifecycle
        target.parent.mkdir(parents=True)
        target.write_bytes(b'new')
        def archive(extra=None):
            buf = io.BytesIO()
            with zipfile.ZipFile(buf,'w') as z:
                for p,v in files.items():
                    if v is not None:
                        z.writestr(p,v)
                z.writestr(lifecycle,b'old')
                if extra is not None:
                    z.writestr('entry.cjs',extra)
            return buf
        with patch(__name__+'.expected', return_value=digests):
            with zipfile.ZipFile(archive()) as z:
                result = resolve_archive(name,z,review,root)
                assert len(result)==3
                assert result[PREFIX+'ticket-referee-seat.cjs']['decision']=='preserve-absent-static-scan'
            for extra in (b"require('./ticket-referee-seat.cjs')",
                          b"require('./ticket-expansion.cjs')"):
                with zipfile.ZipFile(archive(extra)) as z:
                    try:
                        resolve_archive(name,z,review,root)
                    except RuntimeError:
                        pass
                    else:
                        raise AssertionError('missing dependency accepted')
            target.write_bytes(b'tampered')
            with zipfile.ZipFile(archive()) as z:
                try:
                    resolve_archive(name,z,review,root)
                except RuntimeError:
                    pass
                else:
                    raise AssertionError('tampered overlay accepted')
    print('Offline helper assertions passed')

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test', action='store_true')
    p.add_argument('--uploaded', type=Path)
    p.add_argument('--report', type=Path)
    p.add_argument('--output', type=Path)
    args = p.parse_args()
    os.umask(0o077)
    if args.self_test:
        self_test()
        return
    if args.uploaded:
        print(json.dumps(check_uploaded(json.loads(args.uploaded.read_text())),indent=2))
        return
    require(args.report and args.output, 'report and output required')
    report = json.loads(args.report.read_text())
    require(report['status']=='THREEWAY_REVIEW_ONLY_NOT_DEPLOYABLE' and
            report['productionWrites']==0 and report['conflictCount']==15 and
            report['reviewRefs']['frontHead']==PINNED_FRONT, 'unexpected review baseline')
    review_dir = Path(report['privateReviewDir'])
    inventory = json.loads(Path(report['rollbackSourceInventory']).read_text())
    require(inventory['productionWrites']==0, 'invalid source inventory')
    decisions = {}
    for name in TARGETS:
        src = inventory['functions'][name]
        uri = 'gs://'+src['bucket']+'/'+src['object']+'#'+str(src['generation'])
        raw = subprocess.check_output(['gcloud','storage','cat',uri])
        require(sha(raw)==src['archiveSha256'], 'archive drift: '+name)
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            require(len(z.namelist())==len(set(z.namelist())) and z.testzip() is None,
                    'invalid archive: '+name)
            decisions[name] = resolve_archive(name,z,report,review_dir)
    result = {'status':'CONFLICT_DECISIONS_ONLY_NOT_DEPLOYABLE','productionWrites':0,
              'resolvedDecisionCount':sum(map(len,decisions.values())),
              'functions':decisions,'rollbackValidated':False,
              'remainingGates':['current deployed generation recheck','dynamic dependency and entrypoint review',
                                'full source packaging','isolated regression','rollback rehearsal']}
    with args.output.open('x') as f:
        json.dump(result,f,indent=2)
    print(json.dumps(result,indent=2))

if __name__ == '__main__':
    main()
