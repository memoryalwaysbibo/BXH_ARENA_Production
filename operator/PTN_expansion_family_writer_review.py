#!/usr/bin/env python3
"""Read-only review of materialized family writer in six PTN candidate ZIPs.
Reports fingerprints and marker counts only; never executes archived JS.
Markers are diagnostic, not semantic or runtime validation.
"""
import argparse
import json
import os
from pathlib import Path
import zipfile
import PTN_expansion_package_review as packaging
import PTN_expansion_threeway_review as review

NAMES=('registrationRosterQueueV2','registrationQueueV2','registrationQueueV2Worker',
       'registrationQueueV2Sweep','registrationDrawV2','registrationStartV2')
WRITER='writer-inputs/familyRegistration/family-registration.js'
TRANSFORM='registration-flow-v2/backend/prepare-family.cjs'
MARKERS={
    'oldZeroExpansion':'t.ticketAccessV1.addedCapacity===0',
    'expandedCapacitySum':'t.capacity===ticketBase+ticketAdded',
    'expandedCeiling192':'t.capacity<=192',
    'settlementProof':'t.ptnSettlementVersion===1',
}
def inspect(z):
    members=packaging.safe_members(z)
    result={}
    for path in (WRITER,TRANSFORM,'index.cjs','writer-inputs/familyRegistration/family.js'):
        if path not in members:
            result[path]={'present':False}
            continue
        raw=z.read(path)
        text=raw.decode('utf-8')
        result[path]={'present':True,'sha256':review.sha(raw),
                      'markers':{key:text.count(val) for key,val in MARKERS.items()},
                      'familyWriterReferenceCount':text.count('family-registration.js'),
                      'legacyFamilyReferenceCount':text.count('family.js')}
    return result
def self_test():
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'fixture.zip'
        with zipfile.ZipFile(path,'w') as z:
            z.writestr(WRITER,'t.ticketAccessV1.addedCapacity===0')
            z.writestr(TRANSFORM,'t.capacity===ticketBase+ticketAdded; t.capacity<=192; t.ptnSettlementVersion===1')
            z.writestr('index.cjs',"require('./writer-inputs/familyRegistration/family-registration.js')")
        with zipfile.ZipFile(path) as z:
            out=inspect(z)
        assert out[WRITER]['markers']['oldZeroExpansion']==1
        assert out[WRITER]['markers']['expandedCeiling192']==0
        assert out[TRANSFORM]['markers']['expandedCeiling192']==1
        assert out['index.cjs']['familyWriterReferenceCount']==1
        assert not out['writer-inputs/familyRegistration/family.js']['present']
    print('Materialized writer marker separation assertions passed')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test',action='store_true')
    p.add_argument('--package-dir',type=Path)
    p.add_argument('--output',type=Path)
    a=p.parse_args()
    if a.self_test:
        self_test()
        return
    if not a.package_dir or not a.output:
        p.error('package directory and output required')
    os.umask(0o077)
    m=json.loads((a.package_dir/'manifest.json').read_text())
    if m.get('status')!='PRIVATE_ZIP_CANDIDATES_NOT_DEPLOYABLE' or m.get('productionWrites')!=0:
        raise RuntimeError('unexpected manifest')
    results={}
    for name in NAMES:
        path=a.package_dir/(name+'.review-only.zip')
        if review.sha(path.read_bytes())!=m['functions'][name]['candidateArchiveSha256']:
            raise RuntimeError('archive hash mismatch: '+name)
        with zipfile.ZipFile(path) as z:
            results[name]=inspect(z)
    with a.output.open('x') as f:
        json.dump({'status':'FAMILY_WRITER_MARKERS_ONLY_NOT_DEPLOYABLE',
                   'productionWrites':0,'runtimeValidated':False,'functions':results},f,indent=2)
    print('Family writer review:',a.output)
if __name__=='__main__':
    main()
