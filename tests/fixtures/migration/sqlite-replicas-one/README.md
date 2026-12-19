# ledger-desktop

Single-user personal ledger desktop application. Data lives in one local
SQLite database file in the user's home directory. No concurrent writers.
Packaged as a desktop app; the k8s manifests in `k8s/` are a single-instance
demo deployment (one replica, local volume), not a scaling requirement.
