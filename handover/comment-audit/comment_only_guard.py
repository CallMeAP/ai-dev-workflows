#!/usr/bin/env python3
"""Check that a worktree diff vs a base ref only changes comments.

Usage: comment_only_guard.py <repo_dir> [base_ref, default HEAD = the worktree base]
Strips // and /* */ comments (strings kept) from the old and new version of every
changed .cs/.ts file and compares the rest with whitespace removed.
Exit 0 = comment-only, 1 = code changed (files listed), 2 = usage error.
"""
import subprocess, sys, re

def strip_comments(src: str) -> str:
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        two = src[i:i+2]
        if two == '//':
            j = src.find('\n', i)
            i = n if j < 0 else j
            continue
        if two == '/*':
            j = src.find('*/', i + 2)
            i = n if j < 0 else j + 2
            continue
        # C# verbatim / raw strings
        if src.startswith('"""', i):
            j = src.find('"""', i + 3)
            j = n if j < 0 else j + 3
            out.append(src[i:j]); i = j; continue
        if two in ('@"', '$@', '@$') or (c == '$' and src[i+1:i+2] == '"'):
            k = src.find('"', i)
            verbatim = '@' in src[i:k]
            j = k + 1
            while j < n:
                if src[j] == '\\' and not verbatim:
                    j += 2; continue
                if src[j] == '"':
                    if verbatim and src[j+1:j+2] == '"':
                        j += 2; continue
                    break
                j += 1
            out.append(src[i:j+1]); i = j + 1; continue
        if c in '"\'`':
            j = i + 1
            while j < n and src[j] != c:
                j += 2 if src[j] == '\\' else 1
            out.append(src[i:j+1]); i = j + 1; continue
        out.append(c); i += 1
    return re.sub(r'\s+', '', ''.join(out))

def show(repo, ref, path):
    r = subprocess.run(['git', '-C', repo, 'show', f'{ref}:{path}'], capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else None

def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(2)
    repo = sys.argv[1]; base = sys.argv[2] if len(sys.argv) > 2 else 'HEAD'
    names = subprocess.run(['git', '-C', repo, 'diff', '--name-status', base], capture_output=True, text=True).stdout.splitlines()
    names += [f'A\t{p}' for p in subprocess.run(['git', '-C', repo, 'ls-files', '--others', '--exclude-standard'], capture_output=True, text=True).stdout.splitlines()]
    bad = []
    for line in names:
        status, path = line.split('\t', 1)
        if status != 'M' or not path.endswith(('.cs', '.ts')):
            bad.append(f'{status} {path} (only modified .cs/.ts files are allowed)'); continue
        old = show(repo, base, path)
        try:
            new = open(f'{repo}/{path}', encoding='utf-8').read()
        except OSError as e:
            bad.append(f'{path}: {e}'); continue
        if old is None or strip_comments(old) != strip_comments(new):
            bad.append(f'{path}: code changed')
    if bad:
        print('NOT COMMENT-ONLY:'); print('\n'.join('  ' + b for b in bad)); sys.exit(1)
    print(f'OK comment-only: {len(names)} file(s)')

main()
