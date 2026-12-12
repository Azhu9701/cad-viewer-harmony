# GNU LibreDWG 0.15

The [GNU 0.15 release](https://ftp.gnu.org/gnu/libredwg/libredwg-0.15.tar.xz) has SHA-256 `0be320387464f1ef272cd0fdfe89ef3cebe2f9e01de53371a98e4baf6e7784ac`.
The local [library build input](libredwg-0.15-build.tar.xz) has SHA-256 `dd43a53b42f6bd3f62aaaec61705004ab898430026bfaa7be8be8ebe843f442f`.

Kantu repacked the release on 2026-12-12. All library sources, GNU Autotools inputs for the library, authors and license notices are retained. The `examples`, `doc` and `test` trees are limited to configure inputs. This excludes third-party drawings, illustrations and sample data. One home directory in the log is abbreviated as `~/`. File timestamps and ownership are normalized. The library code is unchanged.

To reproduce the archive, pass an unmodified 0.15 release and a new destination to [pack-source.py](pack-source.py).

```sh
python3 -B pack-source.py libredwg-0.15.tar.xz /tmp/libredwg-0.15-build.tar.xz
```

The application verifies the local archive with CMake before building the static library. No network is needed by LibreDWG. The build requires GNU Make, a POSIX shell, CMake and the target compiler. The application uses the DevEco OHOS SDK. See [build and smoke test](../../docs/native-dependencies.md).

LibreDWG is GPL-3.0-or-later. See [COPYING](COPYING). The archive includes the jsmn MIT notice. Provide the complete corresponding sources and build scripts when distributing the combined application under the GPL.
