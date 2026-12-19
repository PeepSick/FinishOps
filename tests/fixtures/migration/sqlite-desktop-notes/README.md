# ledger-desktop

Single-user personal ledger desktop application. Data lives in one local
SQLite database file in the user's home directory. No server, no network sync,
no concurrent writers: the app opens the file at launch and closes it on exit.
Expected data size: tens of thousands of transactions on one machine.
