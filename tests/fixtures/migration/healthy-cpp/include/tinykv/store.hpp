#pragma once
#include <cstdint>
#include <optional>
#include <string>
#include <unordered_map>
#include <vector>

namespace tinykv {

class Store {
 public:
  void put(const std::string& key, const std::string& value);
  std::optional<std::string> get(const std::string& key) const;
  bool erase(const std::string& key);
  std::size_t size() const noexcept;
  std::vector<std::string> keys() const;

 private:
  std::unordered_map<std::string, std::string> data_;
};

}  // namespace tinykv
