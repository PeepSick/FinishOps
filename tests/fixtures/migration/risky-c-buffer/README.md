# serialframe — framed message codec for a serial device

Small C99 library parsed by a PIC-style protocol. The `src/codec/` package has been
working for years; `src/parser/` was added to ingest untrusted frames from the wire and
has never been fuzzed.
