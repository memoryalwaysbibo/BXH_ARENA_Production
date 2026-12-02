#!/usr/bin/env python3
"""Repair only the confirmed stale materialized family writer in private ZIPs.
Exact hash and single occurrence gates; no cloud access or runtime imports.
Original candidate directory is never modified.
"""
import argparse
import copy
import json
import os
from pathlib import Path
import shutil
import tempfile
import zipfile
import PTN_expansion_package_review as packaging
import PTN_expansion_threeway_review as review
import PTN_expansion_family_writer_review as family
import PTN_expansion_source_audit as audit

OLD_SHA='412b3e913b4fe7113013edf4ed5a3925e01c629508a69715234ea9e5decd2ca6'
TRANSFORM_SHA='6f095606525465fdbb5132b5c3e974b86dec98c2d165ab46f14b23bbad8c9e58'
ENTRY_SHA='9da2c826e2c66d327bcc7e35e07325fb844f1ea637dae6d22bae3156bdd29f71'
OLD_BLOCK="  const anyTicket=t.eventAuthority==='ticket'||pub.eventAuthority==='ticket'||!!t.ticketAccessV1||!!pub.ticketRoomVersion;\n  const ticket=t.eventAuthority==='ticket'&&pub.eventAuthority==='ticket'&&t.ticketAccessV1?.version===1&&\n   t.ticketAccessV1.roomId===s.id&&pub.ticketRoomVersion===1&&t.registrationQueueVersion===2&&pub.registrationQueueVersion===2&&\n   [32,64,96,128,160].includes(t.capacity)&&t.capacity===pub.capacity&&t.capacity===s.meta?.registrationCapacity&&\n   t.ticketAccessV1.baseCapacity===t.capacity&&t.ticketAccessV1.addedCapacity===0&&!t.waitlistEnabled&&!pub.waitlistEnabled;\n".encode('utf-8')
NEW_BLOCK="  const anyTicket=t.eventAuthority==='ticket'||pub.eventAuthority==='ticket'||!!t.ticketAccessV1||!!pub.ticketRoomVersion;\n  const ticketBase=t.ticketAccessV1?.baseCapacity,ticketAdded=t.ticketAccessV1?.addedCapacity;\n  const ticket=t.eventAuthority==='ticket'&&pub.eventAuthority==='ticket'&&t.ticketAccessV1?.version===1&&\n   t.ticketAccessV1.roomId===s.id&&pub.ticketRoomVersion===1&&t.registrationQueueVersion===2&&pub.registrationQueueVersion===2&&\n   [32,64,96,128,160].includes(ticketBase)&&Number.isSafeInteger(ticketAdded)&&ticketAdded>=0&&\n   t.capacity===ticketBase+ticketAdded&&t.capacity<=192&&t.capacity===pub.capacity&&t.capacity===s.meta?.registrationCapacity&&\n   (ticketAdded===0||(/^PTN-[A-Z0-9]{6}$/.test(code)&&t.ptnSettlementVersion===1&&pub.ptnSettlementVersion===1))&&\n   !t.waitlistEnabled&&!pub.waitlistEnabled;\n".encode('utf-8')

def require(ok,message):
    if not ok:
        raise RuntimeError(message)

def replace_block(raw):
    require(raw.count(OLD_BLOCK)==1,'old capacity block must occur exactly once')
    require(NEW_BLOCK not in raw,'new capacity block already present')
    updated=raw.replace(OLD_BLOCK,NEW_BLOCK,1)
    require(updated.replace(NEW_BLOCK,OLD_BLOCK,1)==raw,'unexpected content change')
    require(b't.ticketAccessV1.addedCapacity===0' not in updated,'old capacity marker remains')
    return updated

def repair_archive(src,dst):
    with zipfile.ZipFile(src) as z:
        members=packaging.safe_members(z)
        for path,expected in ((family.WRITER,OLD_SHA),(family.TRANSFORM,TRANSFORM_SHA),('index.cjs',ENTRY_SHA)):
            require(path in members and review.sha(z.read(path))==expected,
                    'unreviewed source identity: '+path)
        old=z.read(family.WRITER)
        updated=replace_block(old)
        with zipfile.ZipFile(dst,'x') as out:
            out.comment=z.comment
            for info in z.infolist():
                out.writestr(copy.copy(info),updated if info.filename==family.WRITER else z.read(info))
        with zipfile.ZipFile(dst) as out:
            require(packaging.safe_members(out)==members,'member set changed')
            require(out.comment==z.comment,'archive comment changed')
            for info in z.infolist():
                actual=out.getinfo(info.filename)
                require((actual.external_attr,actual.date_time,actual.compress_type,actual.comment)==
                        (info.external_attr,info.date_time,info.compress_type,info.comment),
                        'member metadata changed')
                require(out.read(actual)==(updated if info.filename==family.WRITER else z.read(info)),
                        'unexpected archive member change')
    return {'oldWriterSha256':review.sha(old),'newWriterSha256':review.sha(updated),
            'candidateArchiveSha256':review.sha(dst.read_bytes()),
            'changedMember':family.WRITER}

def self_test():
    raw=b'prefix\n'+OLD_BLOCK+b'suffix\n'
    assert replace_block(raw)==b'prefix\n'+NEW_BLOCK+b'suffix\n'
    for bad in (b'unknown',raw+OLD_BLOCK,raw+NEW_BLOCK):
        try:
            replace_block(bad)
        except RuntimeError:
            pass
        else:
            raise AssertionError('unexpected block accepted')
    print('Exact family writer block repair assertions passed')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test',action='store_true')
    p.add_argument('--package-dir',type=Path)
    p.add_argument('--output-dir',type=Path)
    args=p.parse_args()
    os.umask(0o077)
    if args.self_test:
        self_test()
        return
    require(args.package_dir and args.output_dir,'input and output directories required')
    src=args.package_dir.resolve()
    dst=args.output_dir.resolve()
    require(not dst.exists() and src not in dst.parents,'unsafe output directory')
    manifest=json.loads((src/'manifest.json').read_text())
    require(manifest.get('status')=='PRIVATE_ZIP_CANDIDATES_NOT_DEPLOYABLE'
            and manifest.get('productionWrites')==0 and manifest.get('resolvedDecisionCount')==15
            and set(manifest['functions'])==set(audit.TARGETS),'unexpected manifest')
    receipts={}
    with tempfile.TemporaryDirectory(prefix='.ptn-family-repair-',dir=dst.parent) as tmp:
        stage=Path(tmp)/'candidate'
        stage.mkdir()
        for name,item in manifest['functions'].items():
            filename=name+'.review-only.zip'
            original=src/filename
            target=stage/filename
            require(original.is_file() and not original.is_symlink()
                    and review.sha(original.read_bytes())==item['candidateArchiveSha256'],
                    'original archive mismatch: '+name)
            if name in family.NAMES:
                require(family.WRITER not in item['replacedMembers']+item['addedMembers'],
                        'writer already listed as changed')
                receipts[name]=repair_archive(original,target)
                item['replacedMembers'].append(family.WRITER)
                item['replacedMembers'].sort()
                item['unchangedMembers']-=1
                item['candidateArchiveSha256']=receipts[name]['candidateArchiveSha256']
            else:
                shutil.copyfile(original,target)
                require(review.sha(target.read_bytes())==item['candidateArchiveSha256'],
                        'unchanged archive mismatch')
                receipts[name]={'unchanged':True,'candidateArchiveSha256':item['candidateArchiveSha256']}
        require(not dst.exists(),'output directory collision')
        manifest['familyWriterRepair']={'status':'EXACT_BLOCK_REPAIR_NOT_RUNTIME_VALIDATED','functions':receipts}
        (stage/'manifest.json').write_text(json.dumps(manifest,indent=2))
        stage.rename(dst)
    print('Private repaired candidate ZIPs:',dst)

if __name__=='__main__':
    main()
