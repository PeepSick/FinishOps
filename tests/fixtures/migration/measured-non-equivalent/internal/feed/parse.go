package feed

import "strings"

func Normalize(line string) string { return strings.TrimSpace(strings.ToLower(line)) }
