#pragma once

#include <string>

// Both paths refer to app-private storage. The destination must already exist and be empty.
void ImportProjectArchive(const std::string& archivePath, const std::string& destination);
