#!/usr/bin/env python3
"""Read-only readiness check for the single authorized S2 synthetic pilot."""
import json
import re
import subprocess
import urllib.request

PROJECT = 'bxh-arena'
ROOM = 'BXH-49K6XB'
BASE = f'https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/'


def read(path, token):
    req = urllib.request.Request(BASE + path, headers={'Authorization': 'Bearer ' + token})
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.load(response).get('fields', {})


def value(fields, key, kind, default=None):
    return fields.get(key, {}).get(kind, default)


def summary(room, public, config):
    state = json.loads(room['data']['stringValue'])
    meta = state.get('meta', {})
    players = state.get('players', [])
    matches = state.get('matches', [])
    synthetic = len(players) >= 2 and all(
        p.get('source') == 'test' and re.fullmatch(r'T\d{3}', str(p.get('testPlayerKey', '')))
        and not any(p.get(k) for k in ('familyPlayerId','registrationUid','accountUid','playerUid','uid'))
        and p.get('accountLinked') is not True for p in players)
    score_count = sum(1 for m in matches if m.get('scoreA') or m.get('scoreB') or m.get('log'))
    seats = value(room, 'refereeSeatsV1', 'mapValue', {}).get('fields', {})
    seat_version = int(value(seats, 'version', 'integerValue', 0))
    allow = value(config, 'productionRooms', 'mapValue', {}).get('fields', {})
    flags = {k: value(config,k,'booleanValue',False) for k in ('enabled','productionEnabled','privateReadsEnabled','automaticPublicProjectionEnabled','perCourtStorageEnabled','skipPublicProjectionAsyncEnabled','migrationEnabled')}
    ready = (value(room,'eventAuthority','stringValue') == meta.get('eventAuthority') == 'official'
             and meta.get('ladderMode') == 'general' and meta.get('formatType') == 'single'
             and meta.get('stations') == 6 and meta.get('scoringMode','standard') == 'standard'
             and meta.get('battleMode','individual') == 'individual' and meta.get('playMode','standard') == 'standard'
             and len(players) == 32 and synthetic and len(matches) > 0 and bool(state.get('startedAt'))
             and score_count == 0 and seat_version == 1 and 'scoreStorage' not in room
             and bool(value(public,'bracketView','stringValue')) and ROOM not in allow
             and all(flags[k] for k in ('enabled','productionEnabled','privateReadsEnabled','automaticPublicProjectionEnabled'))
             and not any(flags[k] for k in ('perCourtStorageEnabled','skipPublicProjectionAsyncEnabled','migrationEnabled')))
    return {'room':ROOM,'courts':meta.get('stations'),'players':len(players),'matches':len(matches),
            'started':bool(state.get('startedAt')),'syntheticRoster':synthetic,'scoredMatches':score_count,
            'refereeSeatsVersion':seat_version,'alreadyBucketed':'scoreStorage' in room,
            'publicMirrorExists':bool(value(public,'bracketView','stringValue')),
            'existingAllowlistCount':len(allow),'pilotAlreadyAllowed':ROOM in allow,'flags':flags,
            'readyForPilotPreparation':ready,'productionWrites':0}


def main():
    token = subprocess.check_output(['gcloud','auth','print-access-token','--quiet'],text=True).strip()
    if not token: raise ValueError('Missing authenticated identity')
    return summary(read('tournaments/'+ROOM,token),read('publicTournaments/'+ROOM,token),read('systemConfig/fourCourtScoreBuckets',token))

if __name__ == '__main__':
    try: print(json.dumps(main(),indent=2))
    except Exception: raise SystemExit('Read-only pilot check stopped. No production changes.') from None
