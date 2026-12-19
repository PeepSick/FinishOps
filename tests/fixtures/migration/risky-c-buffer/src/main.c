#include <stdio.h>
#include <stdint.h>
#include <stdlib.h>

int frame_crc_valid(const uint8_t* data, size_t len);
const uint8_t* stream_data(void);
int stream_push(size_t pos, uint8_t value);
typedef struct Packet Packet;
Packet* packet_parse(const uint8_t* frame, size_t len);
void packet_free(Packet* p);

int main(void) {
  uint8_t frame[64];
  size_t n = 0;
  int c;
  while ((c = getchar()) != EOF && n < 64) {
    stream_push(n, (uint8_t)c);
    frame[n++] = (uint8_t)c;
  }
  if (!frame_crc_valid(frame, n)) {
    fprintf(stderr, "bad crc\n");
    return 1;
  }
  Packet* p = packet_parse(stream_data(), n);
  if (p) packet_free(p);
  return 0;
}
