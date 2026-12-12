# Atomic live test output capacity

The existing live sidecar contract-test command accepts an optional `--min-free-bytes N` before it starts a sidecar. Omit it for unchanged test behavior. The check queries the output directory's filesystem (or the nearest existing parent) without creating directories, writing files, claiming space or starting a sidecar. It uses Python's `shutil.disk_usage` free byte count. Exit 3 means the threshold was not met; exit 4 means available space could not be read; invalid arguments fail as usage errors. Available space is a one-time observation, not a reservation or guarantee.

Example: `python scripts/test-local-sidecars.py --min-free-bytes 10485760`

Source: https://docs.python.org/3/library/shutil.html#shutil.disk_usage
