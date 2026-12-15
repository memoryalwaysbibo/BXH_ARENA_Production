#!/usr/bin/env python3
"""Local email/password login for the exact S2 pilot. Never prints credentials; temporary ID token is removed after use."""
import argparse
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PROJECT = 'bxh-arena'
SOURCE_SHA = 'f26fa54289ebe5ea540c3c636f51e88c056eebb3e53b0b53bac592288ffa74ea'


def dependencies():
    version = subprocess.check_output(['node','--version'],text=True).strip()
    if int(version.split('.')[0].lstrip('v')) < 22: raise RuntimeError('Node.js 22 or newer required')
    path = Path.home() / 'BXH816_trial_prepare_bpbbdavh/candidate/commitBucketRefereeCommand.zip'
    if hashlib.sha256(path.read_bytes()).hexdigest() != SOURCE_SHA: raise RuntimeError('Reviewed source archive hash mismatch')
    directory = Path.home() / '.bxh816-s2-sdk'; directory.mkdir(mode=0o700,exist_ok=True)
    if directory.is_symlink() or directory.stat().st_uid != os.getuid() or directory.stat().st_mode & 0o077: raise RuntimeError('Unsafe SDK directory')
    with zipfile.ZipFile(path) as z:
        package = z.read('package.json')
        dependencies = json.loads(package).get('dependencies', {})
        if dependencies.get('firebase-admin') != '13.10.0' or dependencies.get('firebase-functions') != '6.6.0':
            raise RuntimeError('Reviewed SDK package versions changed')
        files = {'package.json': package}
        # The formal archive intentionally has no package-lock.json. npm may
        # generate a local lock from the exact reviewed package versions.
        if 'package-lock.json' in z.namelist(): files['package-lock.json'] = z.read('package-lock.json')
        for name,data in files.items():
            dest = directory / name
            if dest.exists() and dest.read_bytes() != data: raise RuntimeError('SDK lock drift')
            dest.write_bytes(data)
    if not (directory/'node_modules/firebase-admin/package.json').is_file():
        mode = 'ci' if (directory/'package-lock.json').is_file() else 'install'
        try: subprocess.run(['npm',mode,'--ignore-scripts','--omit=dev','--no-audit','--no-fund'],cwd=directory,check=True)
        except (OSError,subprocess.CalledProcessError): raise RuntimeError('SDK installation failed; inspect npm output') from None
    for name,version in [('firebase-admin','13.10.0'),('firebase-functions','6.6.0')]:
        if json.loads((directory/'node_modules'/name/'package.json').read_text())['version'] != version: raise RuntimeError('SDK version mismatch')
    return directory/'node_modules'


def sign_in(email,password):
    config = (ROOT/'modules/cloud/cloud-runtime.js').read_text()
    if not re.search(r'projectId\s*:\s*"bxh-arena"',config): raise RuntimeError('Firebase project mismatch')
    key = re.search(r'apiKey\s*:\s*"([A-Za-z0-9_-]+)"',config)
    if not key: raise RuntimeError('Firebase public API key missing')
    url = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?'+urllib.parse.urlencode({'key':key.group(1)})
    request = urllib.request.Request(url,method='POST',headers={'Content-Type':'application/json'},data=json.dumps({'email':email,'password':password,'returnSecureToken':True}).encode())
    try:
        with urllib.request.urlopen(request,timeout=45) as response: data=json.load(response)
    except urllib.error.HTTPError:
        raise RuntimeError('Firebase login failed; verify the email/password locally') from None
    token = data.get('idToken','')
    if not re.fullmatch(r'[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+',token): raise RuntimeError('Firebase ID token unavailable')
    return token


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--apply',action='store_true');args=parser.parse_args()
    os.umask(0o077)
    try: modules=dependencies()
    except RuntimeError: raise
    except Exception as e: raise RuntimeError("SDK preparation failed: "+type(e).__name__) from None
    # Check the credential provider actually used by the Admin SDK. Cloud Shell
    # can supply VM credentials even where the separate gcloud ADC CLI fails.
    env={**os.environ,'NODE_PATH':str(modules)}
    probe="const {applicationDefault}=require('firebase-admin/app');applicationDefault().getAccessToken().then(x=>{if(!x.access_token)process.exit(1)}).catch(()=>process.exit(1))"
    if subprocess.run(['node','-e',probe],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode:
        raise RuntimeError('Firebase Admin SDK could not obtain default credentials; no room or configuration changes were made')
    if not sys.stdin.isatty(): raise RuntimeError('Interactive Cloud Shell terminal required')
    email=input('ARENA admin email: ').strip();password=getpass.getpass('ARENA password (hidden): ')
    if not email or not password: raise RuntimeError('Missing login input')
    token=sign_in(email,password);del password,email
    with tempfile.TemporaryDirectory(prefix='bxh816-id-') as temporary:
        token_file=Path(temporary)/'id-token';token_file.write_text(token);token_file.chmod(0o600);del token
        command=['node',str(ROOT/'operator/BXH816_pilot_activate.cjs'),str(token_file)]
        if args.apply:command.append('--apply')
        subprocess.run(command,env=env,check=True)

if __name__=='__main__':
    try:main()
    except RuntimeError as e:raise SystemExit(str(e)) from None
    except Exception:raise SystemExit('Pilot login or operation stopped; no credentials printed.') from None
