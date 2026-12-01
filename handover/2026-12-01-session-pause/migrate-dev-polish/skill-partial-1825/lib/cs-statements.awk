# Splits a C# migration file into statements, one per output line: "UP<TAB>text" or "DOWN<TAB>text".
# Knows regular, verbatim (@"..."), interpolated and raw ("""...""") strings and comments, so a ";"
# or ")" inside SQL text does not end a statement. Newlines inside a statement become spaces.
# Only statements inside the Up and Down method bodies are printed.
BEGIN { text = "" }
{ text = text $0 "\n" }
END {
  n = length(text); i = 1; mode = "code"; buf = ""; section = ""; depth = 0; bdepth = 0; body = 0
  while (i <= n) {
    c = substr(text, i, 1)
    if (mode == "code") {
      two = substr(text, i, 2)
      if (two == "//") { j = index(substr(text, i), "\n"); i = (j ? i + j : n + 1); continue }
      if (two == "/*") { j = index(substr(text, i + 2), "*/"); i = (j ? i + j + 3 : n + 1); continue }
      if (substr(text, i, 3) == "\"\"\"") {
        q = 0; while (substr(text, i + q, 1) == "\"") q++
        rawq = q; buf = buf substr(text, i, q); i += q; mode = "raw"; continue
      }
      if (two == "@\"" || substr(text, i, 3) == "$@\"" || substr(text, i, 3) == "@$\"") {
        k = (two == "@\"") ? 2 : 3
        buf = buf substr(text, i, k); i += k; mode = "verb"; continue
      }
      if (c == "\"") { buf = buf c; i++; mode = "reg"; continue }
      if (c == "'") {
        if (substr(text, i + 1, 1) == "\\") { buf = buf substr(text, i, 4); i += 4 } else { buf = buf substr(text, i, 3); i += 3 }
        continue
      }
      if (c == "(") depth++
      if (c == ")") depth--
      if (c == "{" && depth == 0) {
        bdepth++
        if (pending_section != "") { section = pending_section; body = bdepth; pending_section = "" }
        buf = ""; i++; continue
      }
      if (c == "}" && depth == 0) {
        if (section != "" && bdepth == body) { flush(); section = ""; body = 0 }
        bdepth--; buf = ""; i++; continue
      }
      if (c == ";" && depth == 0) { flush(); i++; continue }
      buf = buf (c == "\n" ? " " : c)
      if (section == "" && buf ~ /override[ \t]+void[ \t]+Up[ \t]*\($/) pending_section = "UP"
      if (section == "" && buf ~ /override[ \t]+void[ \t]+Down[ \t]*\($/) pending_section = "DOWN"
      i++; continue
    }
    if (mode == "reg") {
      if (c == "\\") { buf = buf substr(text, i, 2); i += 2; continue }
      buf = buf (c == "\n" ? " " : c); i++
      if (c == "\"") mode = "code"
      continue
    }
    if (mode == "verb") {
      if (substr(text, i, 2) == "\"\"") { buf = buf "\"\""; i += 2; continue }
      buf = buf (c == "\n" ? " " : c); i++
      if (c == "\"") mode = "code"
      continue
    }
    if (mode == "raw") {
      q = 0; while (substr(text, i + q, 1) == "\"") q++
      if (q >= rawq) { buf = buf substr(text, i, q); i += q; mode = "code"; continue }
      if (q > 0) { buf = buf substr(text, i, q); i += q; continue }
      buf = buf (c == "\n" ? " " : c); i++
      continue
    }
  }
}
function flush(   s) {
  s = buf; buf = ""
  gsub(/^[ \t]+|[ \t]+$/, "", s)
  gsub(/[ \t]+/, " ", s)
  if (section != "" && s != "") printf "%s\t%s\n", section, s
}
