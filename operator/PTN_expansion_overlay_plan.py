#!/usr/bin/env python3
"""Build a private, non-deployable PTN source overlay manifest.

No cloud writes, no extraction of archives to disk, no deployment commands.
The manifest is not a runnable release package. Full runtime and rollback
validation remain mandatory.
"""
import argparse
import json
import os
from pathlib import Path
import tempfile

import PTN_expansion_source_audit as audit
import PTN_expansion_threeway_review as review
import PTN_expansion_conflict_resolution as resolution


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def plan(report, decisions, inventory, review_dir):
    require(report.get('status') == 'THREEWAY_REVIEW_ONLY_NOT_DEPLOYABLE'
            and report.get('productionWrites') == 0, 'invalid review')
    require(report.get('reviewRefs') == {
        'frontBase': review.FRONT_BASE, 'frontHead': review.FRONT_HEAD,
        'backendBase': review.BACK_BASE, 'backendHead': review.BACK_HEAD,
        'settlementHead': review.SETTLEMENT_HEAD}, 'review refs changed')
    require(decisions.get('status') == 'CONFLICT_DECISIONS_ONLY_NOT_DEPLOYABLE'
            and decisions.get('productionWrites') == 0
            and decisions.get('resolvedDecisionCount') == 15,
            'invalid decisions')
    require(set(report['functions']) == set(audit.TARGETS)
            and set(inventory['functions']) == set(audit.TARGETS)
            and inventory.get('productionWrites') == 0
            and inventory.get('status') == 'SOURCE_REFERENCES_ONLY_NOT_ROLLBACK_VALIDATED',
            'incomplete source inventory')
    require(set(decisions['functions']) == set(resolution.TARGETS),
            'invalid decision target set')
    output = {}
    for name, paths in audit.TARGETS.items():
        rows = report['functions'][name]
        require(set(rows) == set(paths), 'unexpected review file set: '+name)
        expected = resolution.expected(name) if name in resolution.TARGETS else {}
        recorded = decisions['functions'].get(name, {})
        require(set(recorded) == set(expected), 'decision drift: '+name)
        edits = {}
        for path, row in rows.items():
            status = row['status']
            live = row['liveSha256']
            if path in expected:
                require(status == 'conflict' and live == expected[path]
                        and recorded[path] == {
                          'decision': 'preserve-live' if live else 'preserve-absent-static-scan',
                          'liveSha256': live}, 'unreviewed conflict: '+name+'/'+path)
                continue
            require(status != 'conflict', 'unresolved conflict: '+name+'/'+path)
            if 'reviewSha256' not in row:
                require(status in ('preserve-live','already-present'), 'invalid status')
                continue
            require(status in ('merged-review','new-module-review',
                                'commerce-conflict-resolved-review','settlement-port-review'),
                    'unexpected proposed status')
            target = review_dir / name / path
            require(target.is_file() and not target.is_symlink()
                    and review.sha(target.read_bytes()) == row['reviewSha256'],
                    'review output drift: '+name+'/'+path)
            if name in resolution.TARGETS and path == audit.ROOM+'ticket-expansion.cjs':
                require(live is None, 'unexpected expansion module')
                continue
            edits[path] = {'liveSha256': live, 'candidateSha256': row['reviewSha256']}
        src = inventory['functions'][name]
        require(all(src.get(k) for k in ('bucket','object','generation','archiveSha256')),
                'missing source identity: '+name)
        output[name] = {'source': src, 'overlays': edits}
    return output


def verify_live(plans, report, decisions, review_dir):
    initial = {name: (x['source']['bucket'], x['source']['object'],
                      str(x['source']['generation'])) for name,x in plans.items()}
    require(all(audit.binding(name) == src for name,src in initial.items()),
            'current source generation differs; repeat source review')
    rows = {name: {'archiveSha256': x['source']['archiveSha256']}
            for name,x in plans.items()}
    for name,z in review.reviewed_archives(initial, rows):
        for path,row in report['functions'][name].items():
            require(review.sha(review.member(z,path)) == row['liveSha256'],
                    'archive member drift: '+name+'/'+path)
        if name in resolution.TARGETS:
            checked = resolution.resolve_archive(name,z,report,review_dir)
            require(checked == decisions['functions'][name], 'decision changed: '+name)
        # Existing path mapping is unambiguous by review.member. New modules
        # still need a separate package layout/entrypoint verification.
    require(all(audit.binding(name) == src for name,src in initial.items()),
            'source changed during verification')


def self_test():
    # Reject invalid provenance before any cloud access.
    for invalid in ({}, {'status':'THREEWAY_REVIEW_ONLY_NOT_DEPLOYABLE','productionWrites':1}):
        try:
            plan(invalid, {}, {}, Path('.'))
        except RuntimeError:
            pass
        else:
            raise AssertionError('invalid report accepted')
    from copy import deepcopy
    from unittest.mock import patch
    import io
    import zipfile
    refs = {'frontBase':review.FRONT_BASE,'frontHead':review.FRONT_HEAD,
            'backendBase':review.BACK_BASE,'backendHead':review.BACK_HEAD,
            'settlementHead':review.SETTLEMENT_HEAD}
    report = {'status':'THREEWAY_REVIEW_ONLY_NOT_DEPLOYABLE',
              'productionWrites':0,'reviewRefs':refs,'functions':{}}
    decisions = {'status':'CONFLICT_DECISIONS_ONLY_NOT_DEPLOYABLE',
                 'productionWrites':0,'resolvedDecisionCount':15,'functions':{}}
    inventory = {'status':'SOURCE_REFERENCES_ONLY_NOT_ROLLBACK_VALIDATED',
                 'productionWrites':0,'functions':{}}
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        for name, paths in audit.TARGETS.items():
            expected = resolution.expected(name) if name in resolution.TARGETS else {}
            if expected:
                decisions['functions'][name] = {
                    p:{'decision':'preserve-live' if d else 'preserve-absent-static-scan',
                       'liveSha256':d} for p,d in expected.items()}
            rows = {}
            for path in paths:
                if path in expected:
                    rows[path] = {'status':'conflict','liveSha256':expected[path]}
                elif path == audit.ROOM+'ticket-expansion.cjs':
                    rows[path] = {'status':'new-module-review','liveSha256':None,
                                  'reviewSha256':review.sha(b'new')}
                else:
                    rows[path] = {'status':'merged-review','liveSha256':review.sha(b'old'),
                                  'reviewSha256':review.sha(b'new')}
                if 'reviewSha256' in rows[path]:
                    target = root/name/path
                    target.parent.mkdir(parents=True,exist_ok=True)
                    target.write_bytes(b'new')
            report['functions'][name] = rows
            inventory['functions'][name] = {'bucket':'fixture','object':name,
                 'generation':'123','archiveSha256':review.sha(b'archive')}
        plans = plan(report,decisions,inventory,root)
        assert len(plans)==8
        assert audit.ROOM+'ticket-expansion.cjs' in plans['registrationRosterQueueV2']['overlays']
        for name in resolution.TARGETS:
            assert not set(resolution.expected(name)) & set(plans[name]['overlays'])
            assert audit.ROOM+'ticket-expansion.cjs' not in plans[name]['overlays']
        def rejected(r,d,i):
            try:
                plan(r,d,i,root)
            except RuntimeError:
                return
            raise AssertionError('invalid overlay plan accepted')
        changed = deepcopy(decisions)
        name = resolution.TARGETS[0]
        changed['functions'][name][audit.ROOM+'bindings.cjs']['decision']='replace'
        rejected(report,changed,inventory)
        changed = deepcopy(report)
        changed['reviewRefs']['frontHead']='wrong'
        rejected(changed,decisions,inventory)
        changed = deepcopy(inventory)
        del changed['functions'][name]
        rejected(report,decisions,changed)
        target = root/'registrationRosterQueueV2'/(audit.ROOM+'ticket-expansion.cjs')
        target.write_bytes(b'tampered')
        rejected(report,decisions,inventory)
        target.write_bytes(b'new')
        with patch.object(audit,'binding',return_value=('wrong','wrong','0')), \
             patch.object(review,'reviewed_archives',side_effect=AssertionError('unexpected archive access')):
            try:
                verify_live(plans,report,decisions,root)
            except RuntimeError:
                pass
            else:
                raise AssertionError('source generation drift accepted')
    print('Eight-function overlay plan, conflict preservation, tamper and generation tests passed')



def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test', action='store_true')
    p.add_argument('--report', type=Path)
    p.add_argument('--decisions', type=Path)
    p.add_argument('--output', type=Path)
    args = p.parse_args()
    os.umask(0o077)
    if args.self_test:
        self_test()
        return
    require(args.report and args.decisions and args.output, 'all input/output paths required')
    report = json.loads(args.report.read_text())
    decisions = json.loads(args.decisions.read_text())
    inventory = json.loads(Path(report['rollbackSourceInventory']).read_text())
    review_dir = Path(report['privateReviewDir'])
    plans = plan(report,decisions,inventory,review_dir)
    verify_live(plans,report,decisions,review_dir)
    result = {'status':'VERIFIED_OVERLAY_PLAN_ONLY_NOT_DEPLOYABLE',
              'productionWrites':0,'functions':plans,
              'resolvedDecisionCount':15,'rollbackValidated':False,
              'remainingGates':['latest candidate equivalence','package layout and entrypoint review',
                                'runtime dependency validation','full isolated regression','rollback rehearsal']}
    with args.output.open('x') as f:
        json.dump(result,f,indent=2)
    print('Verified source overlay plan:',args.output)

if __name__ == '__main__':
    main()
