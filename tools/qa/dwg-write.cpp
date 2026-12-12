// SPDX-License-Identifier: GPL-3.0-or-later
#include "drawing_dwg.h"

#include <atomic>
#include <csignal>
#include <iostream>
#include <string>
#include <thread>
#include <vector>

#include <sys/resource.h>
#include <dwg.h>

// Only the second QA build redirects the encoder here. It emits a valid DWG
// with one deliberately altered endpoint to exercise the read-back guard.
extern "C" int TestWrongGeometry(const char* path, const Dwg_Data* data) {
  for (unsigned i = 0; i < data->num_objects; ++i) {
    if (data->object[i].fixedtype != DWG_TYPE_LINE) continue;
    data->object[i].tio.entity->tio.LINE->end.x += 1;
    return dwg_write_file(path, data);
  }
  return DWG_ERR_INVALIDTYPE;
}

int main(int argc, char** argv) {
  if (argc != 4 && argc != 5) return 64;
  const std::string version = argc == 5 ? argv[4] : "2000";
  const auto write = version == "R13" ? drawing::DxfToDwgR13 :
      version == "R14" ? drawing::DxfToDwgR14 : version == "2000" ? drawing::DxfToDwg : nullptr;
  if (!write) return 64;
  const std::string mode = argv[1], input = argv[2], output = argv[3];
  std::string error;
  if (mode == "race") {
    std::atomic<unsigned> successes{0};
    std::vector<std::thread> jobs;
    for (int i = 0; i < 6; ++i) {
      jobs.emplace_back([&] {
        std::string localError;
        if (write(input, output, localError)) ++successes;
      });
    }
    for (auto& job : jobs) job.join();
    std::cout << "writers=" << successes.load() << "\n";
    return successes == 1 ? 0 : 2;
  }
  if (mode == "short-write") {
    // Limit only this child process. Its partial staging file must not be published.
    std::signal(SIGXFSZ, SIG_IGN);
    struct rlimit limit{256, 256};
    if (setrlimit(RLIMIT_FSIZE, &limit) != 0) return 65;
  }
  const bool ok = mode == "read" ? drawing::DwgToDxf(input, output, error) :
                                   write(input, output, error);
  if (!ok) std::cerr << error << "\n";
  return ok ? 0 : 1;
}
