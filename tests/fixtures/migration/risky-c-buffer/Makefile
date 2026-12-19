CC ?= cc
CFLAGS ?= -std=c99 -Wall -Wextra -O2
SRC = $(wildcard src/codec/*.c) $(wildcard src/parser/*.c) $(wildcard src/io/*.c)
OBJ = $(SRC:.c=.o)

all: serialframe
serialframe: $(OBJ) src/main.o
	$(CC) $(CFLAGS) -o $@ $(OBJ) src/main.o
test: all
	./tests/run.sh
clean:
	rm -f $(OBJ) src/main.o serialframe
