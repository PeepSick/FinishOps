#include <stdint.h>
#include <stddef.h>

static uint16_t crc16(const uint8_t* data, size_t len) {
  uint16_t crc = 0xFFFF;
  for (size_t i = 0; i < len; i++) {
    crc ^= (uint16_t)data[i] << 8;
    for (int b = 0; b < 8; b++)
      crc = (crc & 0x8000) ? (uint16_t)((crc << 1) ^ 0x1021) : (uint16_t)(crc << 1);
  }
  return crc;
}

int frame_crc_valid(const uint8_t* data, size_t len) {
  if (len < 2) return 0;
  uint16_t want = (uint16_t)((data[len - 2] << 8) | data[len - 1]);
  return crc16(data, len - 2) == want;
}
