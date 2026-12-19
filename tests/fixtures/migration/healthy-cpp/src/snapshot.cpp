#include "tinykv/snapshot.hpp"
#include <sstream>

namespace tinykv {

std::string serialize(const Store& store) {
  std::ostringstream out;
  for (const auto& key : store.keys()) {
    out << key << '=' << *store.get(key) << '\n';
  }
  return out.str();
}

void restore(Store& store, const std::string& blob) {
  std::istringstream in(blob);
  std::string line;
  while (std::getline(in, line)) {
    auto eq = line.find('=');
    if (eq == std::string::npos) continue;
    store.put(line.substr(0, eq), line.substr(eq + 1));
  }
}

}  // namespace tinykv
