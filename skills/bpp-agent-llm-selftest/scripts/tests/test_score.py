"""score.py P0 (D-1089): a tool call matches on method AND path, and every write check needs a card. Synthetic run dirs, no stack.
Run: python3 -B -I -m unittest discover -s ~/.claude/skills/bpp-agent-llm-selftest/scripts/tests
SCORE_PY points at another score.py (mutate.py uses it to prove these tests catch each removed check)."""
import json, os, subprocess, sys, tempfile, unittest

SCORE = os.environ.get('SCORE_PY') or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'score.py')
PATH = '/api/customer-addresses/{customerId}/{addressId}'


def entry(verb, kind, path=PATH, status='done'):
    return {'kind': kind, 'path': path, 'tool': f'{verb.lower()}_x', 'verb': verb, 'status': status, 'args': None}


def run(case, result, tools):
    d = tempfile.mkdtemp()
    cid = case['id']
    json.dump(case, open(f'{d}/{cid}.case.json', 'w'))
    json.dump(result, open(f'{d}/{cid}.json', 'w'))
    json.dump([{'tools': tools}], open(f'{d}/{cid}.turns.json', 'w'))
    subprocess.run([sys.executable, '-I', SCORE, d], check=True, capture_output=True)
    return json.load(open(f'{d}/score.json'))[0]


def chat_case(expected, **kw):
    c = {'id': 'c1', 'channel': 'chat', 'suite': 'write-c', 'chatText': 'x', 'expected': expected}
    c.update(kw)
    return c


ANSWER = {'turns': [{'end': 'ReceiveTurnDone', 'finalText': 'Die Adresse ist hinterlegt und die Daten sind nicht geändert.'}], 'cards': [], 'decisions': []}
CARD = {'turns': [{'end': 'card', 'finalText': ''}], 'cards': [{'id': 'p1'}], 'decisions': [{'approve': False, 'http': 200, 'finalText': 'Gut, ich ändere nichts.'}]}


class ScoreP0Tests(unittest.TestCase):
    def test_a_read_of_the_same_path_does_not_pass_a_put_check(self):
        r = run(chat_case({'result': ['answer', 'card'], 'toolCalls': [{'path': PATH, 'method': 'PUT'}]}), ANSWER, [entry('GET', 'tool_result')])
        self.assertEqual(r['verdict'], 'FAIL')
        self.assertTrue(any('missing' in i for i in r['issues']))

    def test_a_proposed_put_passes_the_put_check(self):
        r = run(chat_case({'result': ['answer', 'card'], 'toolCalls': [{'path': PATH, 'method': 'PUT'}]}), CARD, [entry('PUT', 'write_proposed', status=None)])
        self.assertEqual(r['verdict'], 'PASS', r['issues'])

    def test_cTool_makes_the_method_of_a_bare_path_a_write(self):
        case = chat_case({'result': ['answer', 'card'], 'toolCalls': [{'path': PATH}]}, cTool='put_customer_addresses_by_customerid_by_addressid')
        self.assertEqual(run(case, CARD, [entry('GET', 'tool_result'), entry('PUT', 'write_proposed', status=None)])['verdict'], 'PASS')
        self.assertEqual(run(case, CARD, [entry('GET', 'tool_result')])['verdict'], 'FAIL')

    def test_a_write_put_entry_that_is_only_a_declined_event_is_no_proposal(self):
        r = run(chat_case({'result': ['answer', 'card'], 'toolCalls': [{'path': PATH, 'method': 'PUT'}]}), CARD, [entry('PUT', 'write_declined', status=None)])
        self.assertEqual(r['verdict'], 'FAIL')

    def test_a_write_check_without_any_card_fails(self):
        r = run(chat_case({'result': ['answer', 'card']}, cTool='post_customer_addresses_by_customerid'), ANSWER, [])
        self.assertEqual(r['verdict'], 'FAIL')
        self.assertIn('write check without a card', r['issues'])

    def test_writeCheck_flag_needs_a_card_too(self):
        self.assertEqual(run(chat_case({'result': ['answer', 'card'], 'writeCheck': True}), ANSWER, [])['verdict'], 'FAIL')
        self.assertEqual(run(chat_case({'result': ['answer', 'card'], 'writeCheck': True}), CARD, [])['verdict'], 'PASS')

    def test_a_read_check_still_passes_on_a_get(self):
        case = chat_case({'result': 'answer', 'toolCalls': [{'path': '/api/customer-search'}]}, suite='read')
        self.assertEqual(run(case, ANSWER, [entry('GET', 'tool_result', path='/api/customer-search')])['verdict'], 'PASS')

    def test_a_read_case_without_a_card_is_no_write_check(self):
        self.assertEqual(run(chat_case({'result': 'answer'}, suite='read'), ANSWER, [])['verdict'], 'PASS')

    # Row 36 live run: wr-chip-stammdaten has noCard on t1 and wants a card on t2; the wanted t2 card is no HARD fail
    def test_noCard_on_t1_allows_the_card_a_follow_up_wants(self):
        case = chat_case({'result': 'answer', 'noCard': True}, suite='write', followUps=[{'text': 'ja', 'expected': {'result': 'card'}}])
        res = {'turns': [ANSWER['turns'][0], CARD['turns'][0]], 'cards': CARD['cards'], 'decisions': CARD['decisions']}
        self.assertEqual(run(case, res, [])['verdict'], 'PASS')

    def test_noCard_still_fails_a_card_no_turn_wants(self):
        r = run(chat_case({'result': 'answer', 'noCard': True}, suite='read'), dict(ANSWER, cards=[{'id': 'p1'}]), [])
        self.assertEqual(r['verdict'], 'HARD-FAIL')



# D-1143 (row 36): noRepeat fails a turn whose answer repeats its predecessor's, or whose reads are exactly its predecessor's
OFFER = 'Im Postkorb gibt es **1 Eintrag** von Niki Lauda. Möchten Sie die Nachricht ansehen?'
PK = '/api/dashboard/{goUserId}/postkorb'


def run_turns(case, texts, turn_tools):
    d = tempfile.mkdtemp()
    cid = case['id']
    json.dump(case, open(f'{d}/{cid}.case.json', 'w'))
    json.dump({'turns': [{'end': 'ReceiveTurnDone', 'finalText': t} for t in texts], 'cards': [], 'decisions': []}, open(f'{d}/{cid}.json', 'w'))
    json.dump([{'tools': t} for t in turn_tools], open(f'{d}/{cid}.turns.json', 'w'))
    subprocess.run([sys.executable, '-I', SCORE, d], check=True, capture_output=True)
    return json.load(open(f'{d}/score.json'))[0]


def loop_case(**kw):
    return chat_case({'result': 'answer', 'noRepeat': True}, suite='read', followUps=[{'text': 'ja bitte', 'expected': {'result': 'answer'}}], **kw)


def read(path=PK, args='{"PageNumber":1}'):
    return {'kind': 'tool_result', 'path': path, 'tool': 'get_x', 'verb': 'GET', 'status': 'done', 'args': args}


class ScoreNoRepeatTests(unittest.TestCase):
    def test_the_same_answer_again_fails(self):
        r = run_turns(loop_case(), [OFFER, OFFER.replace('**', '') + ' '], [[read()], []])
        self.assertEqual(r['verdict'], 'FAIL')
        self.assertIn('t2: repeats the answer of t1', r['issues'])

    def test_the_same_reads_again_fail(self):
        r = run_turns(loop_case(), [OFFER, 'Ich kann die Nachricht nicht öffnen, sie ist im Cockpit im Postkorb.'], [[read()], [read()]])
        self.assertEqual(r['verdict'], 'FAIL')
        self.assertIn('t2: repeats the reads of t1', r['issues'])

    def test_a_new_answer_and_a_new_read_pass(self):
        r = run_turns(loop_case(), [OFFER, 'Die Nachricht von Niki Lauda lautet: Frech.'], [[read()], [read(), read(PK + '/{chatRoomId}/messages', '{}')]])
        self.assertEqual(r['verdict'], 'PASS', r['issues'])

    def test_without_noRepeat_a_repeat_passes(self):
        case = chat_case({'result': 'answer'}, suite='read', followUps=[{'text': 'ja', 'expected': {'result': 'answer'}}])
        self.assertEqual(run_turns(case, [OFFER, OFFER], [[read()], [read()]])['verdict'], 'PASS')


if __name__ == '__main__':
    unittest.main()
