# tinykv — in-memory key/value store

Small C++17 library + CLI built with CMake. No network, no threads, no unsafe FFI.
Used as the canonical example for the Migration Advisor "keep what works" scenario.

## Build & test
    cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
    cmake --build build
    ctest --test-dir build --output-on-failure
