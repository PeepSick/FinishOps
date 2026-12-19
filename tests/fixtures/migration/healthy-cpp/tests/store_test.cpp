#include "tinykv/snapshot.hpp"
#include <cassert>
#include <iostream>

int main() {
  tinykv::Store store;
  store.put("a", "1");
  store.put("b", "2");
  assert(store.size() == 2);
  assert(store.get("a") == std::optional<std::string>("1"));
  assert(store.erase("a"));
  assert(!store.get("a").has_value());
  tinykv::Store copy;
  tinykv::restore(copy, tinykv::serialize(store));
  assert(copy.get("b") == std::optional<std::string>("2"));
  std::cout << "ok\n";
  return 0;
}
