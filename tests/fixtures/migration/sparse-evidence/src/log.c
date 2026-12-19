#include <stdio.h>
#include <time.h>

void append_log(const char* path, double value) {
  FILE* f = fopen(path, "a");
  if (!f) return;
  fprintf(f, "%ld %.2f\n", (long)time(0), value);
  fclose(f);
}
