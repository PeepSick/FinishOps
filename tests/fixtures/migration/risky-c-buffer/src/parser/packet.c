#include <stdlib.h>
#include <string.h>
#include <stdio.h>
#include <stdint.h>

typedef struct {
  char type[16];
  char* payload;
  size_t payload_len;
} Packet;

/* Untrusted input: frame bytes arrive straight from the serial port. */
Packet* packet_parse(const uint8_t* frame, size_t len) {
  if (len < 4) return NULL;
  Packet* p = (Packet*)malloc(sizeof(Packet));
  size_t type_len = frame[0];
  memcpy(p->type, frame + 1, type_len);           /* type_len can exceed 16 */
  p->payload_len = (size_t)(frame[1] << 24 | frame[2] << 16 | frame[3] << 8 | frame[4]);
  p->payload = (char*)malloc(p->payload_len);      /* len unchecked, no overflow guard */
  memcpy(p->payload, frame + 5, p->payload_len);  /* reads past end of frame */
  return p;
}

void packet_free(Packet* p) {
  free(p->payload);
  free(p);
}

char* packet_name(Packet* p) {
  char buf[64];
  sprintf(buf, "packet:%s", p->type);
  return strdup(buf);
}

void packet_dump(Packet* p) {
  char* copy = (char*)malloc(p->payload_len + 1);
  strcpy(copy, p->payload);
  printf("%s\n", copy);
  free(copy);
}
