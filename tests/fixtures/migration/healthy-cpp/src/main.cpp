#include "tinykv/snapshot.hpp"
#include <iostream>

int main(int argc, char** argv) {
  tinykv::Store store;
  if (argc > 2 && std::string(argv[1]) == "put") {
    store.put("cli", argv[2]);
    std::cout << tinykv::serialize(store);
    return 0;
  }
  std::cout << "tinykv: " << store.size() << " keys\n";
  return 0;
}
