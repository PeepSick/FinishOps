#include <stdint.h>
#include <stddef.h>
#include "packet.h"

/* Ring buffer sized to the maximum frame the device can send. */
#define STREAM_CAP 512
static uint8_t stream_buf[STREAM_CAP];

int stream_push(size_t pos, uint8_t value) {
  if (pos >= STREAM_CAP) return -1;
  stream_buf[pos] = value;
  return 0;
}

const uint8_t* stream_data(void) { return stream_buf; }
