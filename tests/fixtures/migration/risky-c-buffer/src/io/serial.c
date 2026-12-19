#include <stdio.h>
#include <stdint.h>

int serial_read_byte(FILE* dev, uint8_t* out) {
  int c = fgetc(dev);
  if (c == EOF) return -1;
  *out = (uint8_t)c;
  return 0;
}

int serial_write_all(FILE* dev, const uint8_t* data, size_t len) {
  size_t written = 0;
  while (written < len) {
    int n = (int)fwrite(data + written, 1, len - written, dev);
    if (n <= 0) return -1;
    written += (size_t)n;
  }
  return 0;
}
