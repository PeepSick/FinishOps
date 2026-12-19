#include "tinykv/store.hpp"
#include <algorithm>

namespace tinykv {

void Store::put(const std::string& key, const std::string& value) { data_[key] = value; }

std::optional<std::string> Store::get(const std::string& key) const {
  auto it = data_.find(key);
  if (it == data_.end()) return std::nullopt;
  return it->second;
}

bool Store::erase(const std::string& key) { return data_.erase(key) > 0; }

std::size_t Store::size() const noexcept { return data_.size(); }

std::vector<std::string> Store::keys() const {
  std::vector<std::string> out;
  out.reserve(data_.size());
  for (const auto& entry : data_) out.push_back(entry.first);
  std::sort(out.begin(), out.end());
  return out;
}

}  // namespace tinykv
