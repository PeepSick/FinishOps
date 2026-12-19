#include <stdio.h>
#include <stdlib.h>

void append_log(const char* path, double value);

int main(int argc, char** argv) {
  if (argc < 3) return 1;
  double value = atof(argv[2]);
  append_log(argv[1], value);
  return 0;
}
