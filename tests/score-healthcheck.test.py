import datetime as dt
import importlib.util
import json
from pathlib import Path
import unittest
from unittest.mock import patch

spec=importlib.util.spec_from_file_location('healthcheck',Path(__file__).resolve().parents[1]/'operator/BXH_score_healthcheck.py')
M=importlib.util.module_from_spec(spec);spec.loader.exec_module(M)

class Healthcheck(unittest.TestCase):
    def test_taiwan_day(self):
        start,end=M.time_window('2026-12-02',24)
        self.assertEqual(start.isoformat(),'2026-12-01T16:00:00+00:00')
        self.assertEqual(end-start,dt.timedelta(days=1))

    def test_room_filter_and_empty_data(self):
        room='BXH-49K6XB';base={'component':'referee-score','room':room,'event':'complete','action':'score','station':1,'operation':'hash','elapsedMs':61}
        result=M.diagnostics([{'jsonPayload':base},{'textPayload':json.dumps({**base,'room':'BXH-OTHER'})}],room)
        self.assertEqual(result['completedHandlerCalls'],1);self.assertEqual(result['byAction']['score']['p50Ms'],61)
        self.assertEqual(M.diagnostics([],room)['completedHandlerCalls'],0)

    def test_legacy_state_snapshot_and_same_receipt_audit(self):
        room='BXH-49K6XB';start,end=M.time_window('2026-12-02',24);at=int(start.timestamp()*1000)
        match={'id':'m1','scoreA':1,'scoreB':0,'completed':False,'status':'in_progress'}
        state={'meta':{'stations':6},'matches':[match]};record={'name':'fixture/op1','fields':{'at':{'integerValue':str(at)}}}
        def get(path,token,missing=False):
            if path.startswith('tournaments/'):return {'fields':{'data':{'stringValue':json.dumps(state)}}}
            return {'fields':{'bracketView':{'stringValue':json.dumps(state)}}}
        with patch.object(M,'get',side_effect=get),patch.object(M,'docs',return_value=[record]):
            r=M.snapshot(room,'fixture',start,end)
        self.assertEqual(r['schema'],'legacy-unpartitioned');self.assertTrue(r['receiptAuditIdsMatch']);self.assertEqual(r['publicMismatchingMatches'],0)

    def test_deleted_room_is_not_a_pass(self):
        start,end=M.time_window('2026-12-02',24)
        with patch.object(M,'get',return_value=None):self.assertEqual(M.snapshot('BXH-TEST1','fixture',start,end)['status'],'room-not-found')

if __name__=='__main__':unittest.main()
