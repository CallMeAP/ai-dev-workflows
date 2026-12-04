"""Mutation proof for score.py P0 (D-1089): each mutation removes one check; test_score.py must fail on every mutant.
Run: python3 -B -I ~/.claude/skills/bpp-agent-llm-selftest/scripts/tests/mutate.py   (exit 0 = every mutant was caught)"""
import os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = open(os.path.join(os.path.dirname(HERE), 'score.py')).read()
MUTANTS = {
    'no method check': ("entry.get('path') != tc['path'] or (entry.get('verb') or '').upper() not in methods", "entry.get('path') != tc['path']"),
    'no proposal-kind check': ("if methods & WRITE and entry.get('kind') not in ('write_proposed', 'tool_result'):", "if False:"),
    'no card check': ("if not carded: issues.append('write check without a card')", "pass"),
    'no cTool write method': ("if case.get('cTool') and tc.get('path')", "if False"),
    'no repeated answer check': ("issues.append(f't{i+1}: repeats the answer of t{i}')", "pass"),
    'no repeated read check': ("issues.append(f't{i+1}: repeats the reads of t{i}')", "pass"),
}
failed = []
for name, (old, new) in MUTANTS.items():
    assert SRC.count(old) == 1, f'{name}: the mutated text is not in score.py once'
    d = tempfile.mkdtemp()
    path = os.path.join(d, 'score.py')
    open(path, 'w').write(SRC.replace(old, new))
    r = subprocess.run([sys.executable, '-B', '-I', '-m', 'unittest', 'discover', '-s', HERE, '-p', 'test_score.py'],
                       env={**os.environ, 'SCORE_PY': path}, capture_output=True, text=True)
    caught = r.returncode != 0
    print(f"{name:28s} {'caught' if caught else 'SURVIVED'}")
    if not caught:
        failed.append(name)
sys.exit(1 if failed else 0)
