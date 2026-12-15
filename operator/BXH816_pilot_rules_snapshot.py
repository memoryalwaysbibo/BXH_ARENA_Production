#!/usr/bin/env python3
"""Read-only current Rules source for the S2 pilot; no Firebase writes."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import urllib.request

BASE = 'https://firebaserules.googleapis.com/v1/'
PROJECT = 'bxh-arena'


def get(url, token):
    request = urllib.request.Request(url, headers={'Authorization':'Bearer '+token})
    with urllib.request.urlopen(request, timeout=30) as response:return json.load(response)


def capture():
    os.umask(0o077)
    token = subprocess.check_output(['gcloud','auth','print-access-token','--quiet'],text=True).strip()
    release_url = BASE+f'projects/{PROJECT}/releases/cloud.firestore'
    release = get(release_url,token)
    name = release['rulesetName']
    if not name.startswith(f'projects/{PROJECT}/rulesets/'): raise ValueError('Rules project mismatch')
    files = get(BASE+name,token)['source']['files']
    if len(files)!=1:raise ValueError('Unexpected Rules file count')
    data = files[0]['content'].encode()
    if get(release_url,token)!=release:raise ValueError('Rules changed during read')
    directory=Path(tempfile.mkdtemp(prefix='BXH816_S2_rules_review_',dir=Path.home()))
    output=directory/'firestore-live-S2-current.rules';output.write_bytes(data)
    return {'productionWrites':0,'ruleset':name,'sha256':hashlib.sha256(data).hexdigest(),'S2SchemaPresent':b'bxh-court-buckets-v2' in data,'file':str(output)}

if __name__=='__main__':
    try:print(json.dumps(capture(),indent=2))
    except Exception:raise SystemExit('Read-only Rules snapshot stopped; no cloud changes.') from None
