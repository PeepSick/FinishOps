#pragma once
#include "tinykv/store.hpp"
#include <string>

namespace tinykv {
std::string serialize(const Store& store);
void restore(Store& store, const std::string& blob);
}  // namespace tinykv
